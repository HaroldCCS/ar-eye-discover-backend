const express = require("express");
const cors = require("cors");
const Anthropic = require("@anthropic-ai/sdk");
const InMemoryCache = require("./cache/InMemoryCache");
const sketchfab = require("./services/sketchfab");

const app = express();
const PORT = process.env.PORT || 3001;

// ── Cache ─────────────────────────────────────────────────────────────────────
// Swap InMemoryCache for RedisCache / DynamoDBCache here without touching
// any other code — all consumers depend on the CacheStrategy interface.
const cache = new InMemoryCache();
const CACHE_TTL = 60 * 60 * 24; // 24 hours

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: "20mb" }));

// ── Anthropic client ──────────────────────────────────────────────────────────
function getAnthropicClient() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set.");
  return new Anthropic({ apiKey });
}

// ── POST /identify ────────────────────────────────────────────────────────────
// Body: { image: "<base64>", mediaType: "image/jpeg" | "image/png" }
// Returns: { object, description, model: { uid, name, proxyUrl } }
app.post("/identify", async (req, res) => {
  const { image, mediaType = "image/jpeg" } = req.body;
  if (!image) return res.status(400).json({ error: "No image provided." });

  let client;
  try {
    client = getAnthropicClient();
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }

  try {
    // ── Step 1: identify object via Claude Vision ─────────────────────────
    const identifyResp = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 60,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: { type: "base64", media_type: mediaType, data: image }
            },
            {
              type: "text",
              text: `Identify the single most prominent OBJECT in this image.
Rules:
- Reply with ONLY the object name, 1-2 words max, no punctuation, lowercase.
- Use the most generic/common noun, not a description (e.g. "glasses" not "man wearing glasses", "phone" not "phone camera mockup", "face" not "man's face").
- Prefer nouns that would work as a 3D model search query on a model library.
Examples: "glasses", "laptop", "coffee mug", "plant", "chair", "bottle", "watch".`
            }
          ]
        }
      ]
    });

    const objectName = identifyResp.content[0].text.trim().toLowerCase();
    const cacheKey = `obj:${objectName}`;

    // ── Step 2: check cache ───────────────────────────────────────────────
    const cached = await cache.get(cacheKey);
    if (cached) {
      console.log(`[cache HIT] ${objectName}`);
      return res.json({ ...cached, fromCache: true });
    }

    console.log(`[cache MISS] ${objectName} — querying Claude + Sketchfab`);

    // ── Step 3: generate description (Claude Haiku) ───────────────────────
    const descResp = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 80,
      messages: [
        {
          role: "user",
          content: `Write exactly 2 short sentences (max 20 words each) describing a "${objectName}" for an AR info card. Be factual and concise. No headers or bullets.`
        }
      ]
    });

    const description = descResp.content[0].text.trim();

    // ── Step 4: find 3D model on Sketchfab ───────────────────────────────
    let model = null;
    try {
      const found = await sketchfab.searchModel(objectName);
      console.log({ found, objectName })
      if (found) {
        model = {
          uid: found.uid,
          name: found.name,
          thumbnailUrl: found.thumbnailUrl,
          proxyUrl: `/model-proxy/${found.uid}`
        };
      }
    } catch (sfErr) {
      console.warn("[sketchfab] search failed:", sfErr.message);
    }

    // ── Step 5: build response & cache ────────────────────────────────────
    const result = { object: objectName, description, model };
    await cache.set(cacheKey, result, CACHE_TTL);

    return res.json({ ...result, fromCache: false });

  } catch (err) {
    console.error("Error in /identify:", err.message);
    return res.status(502).json({ error: "Identification failed.", detail: err.message });
  }
});

// ── GET /model-proxy/:uid ─────────────────────────────────────────────────────
// Streams the GLB file from Sketchfab to the browser, adding CORS headers.
// Cache layer: download URLs are cached for 6 hours (they expire in ~24h).
app.get("/model-proxy/:uid", async (req, res) => {
  const { uid } = req.params;
  if (!uid || !/^[a-f0-9]{32}$/.test(uid)) {
    return res.status(400).json({ error: "Invalid model UID." });
  }

  const urlCacheKey = `glb-url:${uid}`;

  try {
    let downloadUrl = await cache.get(urlCacheKey);

    if (!downloadUrl) {
      downloadUrl = await sketchfab.getDownloadUrl(uid);
      await cache.set(urlCacheKey, downloadUrl, 60 * 60 * 6); // 6 h
    }

    // Stream the GLB through the backend
    const glbRes = await fetch(downloadUrl);
    if (!glbRes.ok) {
      // Cached URL might have expired — retry once with a fresh URL
      downloadUrl = await sketchfab.getDownloadUrl(uid);
      await cache.set(urlCacheKey, downloadUrl, 60 * 60 * 6);
      const retry = await fetch(downloadUrl);
      if (!retry.ok) throw new Error(`GLB fetch failed: ${retry.status}`);
      return pipeGlb(retry, res);
    }

    return pipeGlb(glbRes, res);

  } catch (err) {
    console.error(`[model-proxy] ${uid}:`, err.message);
    return res.status(502).json({ error: "Could not fetch 3D model.", detail: err.message });
  }
});

function pipeGlb(fetchResponse, res) {
  res.set({
    "Content-Type": "model/gltf-binary",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "public, max-age=21600" // browser caches 6 h
  });
  // Node 18+ supports ReadableStream — pipe via web streams
  if (fetchResponse.body) {
    const { Readable } = require("stream");
    Readable.fromWeb(fetchResponse.body).pipe(res);
  } else {
    res.status(502).json({ error: "Empty GLB response from Sketchfab." });
  }
}

// ── GET /health ───────────────────────────────────────────────────────────────
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    anthropicKey: !!process.env.ANTHROPIC_API_KEY,
    sketchfabKey: !!process.env.SKETCHFAB_API_KEY,
    cacheEntries: cache.size()
  });
});

// ── DELETE /cache ─────────────────────────────────────────────────────────────
app.delete("/cache", async (_req, res) => {
  await cache.clear();
  res.json({ status: "cache cleared" });
});

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`AR-Eye backend → http://localhost:${PORT}`);
  if (!process.env.ANTHROPIC_API_KEY) console.warn("⚠  ANTHROPIC_API_KEY not set");
  if (!process.env.SKETCHFAB_API_KEY) console.warn("⚠  SKETCHFAB_API_KEY not set");
});
