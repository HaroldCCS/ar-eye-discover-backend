const express = require("express");
const cors = require("cors");
const Anthropic = require("@anthropic-ai/sdk");
const { findModel } = require("./models-map");

const app = express();
const PORT = process.env.PORT || 3001;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: "20mb" })); // frames arrive as base64

// ── Anthropic client ──────────────────────────────────────────────────────────
function getClient() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY environment variable is not set.");
  return new Anthropic({ apiKey });
}

// ── POST /identify ────────────────────────────────────────────────────────────
// Body: { image: "<base64 string>", mediaType: "image/jpeg" | "image/png" }
// Returns: { object, description, model }
app.post("/identify", async (req, res) => {
  const { image, mediaType = "image/jpeg" } = req.body;

  if (!image) {
    return res.status(400).json({ error: "No image provided." });
  }

  let client;
  try {
    client = getClient();
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }

  try {
    // ── Step 1: identify the main object ─────────────────────────────────────
    const identifyResponse = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 100,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: mediaType,
                data: image
              }
            },
            {
              type: "text",
              text: `Look at this image and identify the single most prominent or interesting object visible.
Reply with ONLY the object name — 1 to 3 words, no punctuation, no explanation.
Examples: "coffee mug", "laptop", "potted plant", "wristwatch".`
            }
          ]
        }
      ]
    });

    const objectName = identifyResponse.content[0].text.trim().toLowerCase();

    // ── Step 2: generate a 2-line description ─────────────────────────────────
    const descResponse = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 80,
      messages: [
        {
          role: "user",
          content: `Write exactly 2 short sentences (max 20 words each) describing a "${objectName}" for an AR information card. Be factual and concise. No headers, no bullet points.`
        }
      ]
    });

    const description = descResponse.content[0].text.trim();

    // ── Step 3: find 3D model ─────────────────────────────────────────────────
    const modelData = findModel(objectName);

    return res.json({
      object: objectName,
      description,
      model: modelData
    });
  } catch (err) {
    console.error("Claude API error:", err.message);
    return res.status(502).json({ error: "Failed to identify object.", detail: err.message });
  }
});

// ── GET /health ───────────────────────────────────────────────────────────────
app.get("/health", (_req, res) => {
  res.json({ status: "ok", apiKeySet: !!process.env.ANTHROPIC_API_KEY });
});

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`AR-Eye backend running on http://localhost:${PORT}`);
  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn("⚠️  ANTHROPIC_API_KEY is not set — /identify will return 500.");
  }
});
