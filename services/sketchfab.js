/**
 * Sketchfab API service
 * Docs: https://docs.sketchfab.com/data-api/v3/
 */

const SKETCHFAB_API = "https://api.sketchfab.com/v3";
const API_KEY = process.env.SKETCHFAB_API_KEY;

function authHeaders() {
  return { Authorization: `Token ${API_KEY}` };
}

async function _search(query) {
  const params = new URLSearchParams({
    tags: query,
    downloadable: "true",
    count: "50",
    archives_flavours: "false"
  });

  const res = await fetch(`${SKETCHFAB_API}/models?${params}`, {
    headers: authHeaders()
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Sketchfab search failed (${res.status}): ${body}`);
  }

  const results = (await res.json()).results;
  if (!results?.length) return null;

  const queryWords = query.toLowerCase().split(/\s+/).filter(w => w.length > 2);

  const scored = results.map(m => {
    const name = (m.name || "").toLowerCase();
    const tags = (m.tags || []).map(t => (t.name || t.slug || "").toLowerCase());
    const description = (m.description || "").toLowerCase();

    let score = 0;
    
    queryWords.forEach(w => {
      const root = w.endsWith('es') ? w.slice(0, -2) : w.endsWith('s') ? w.slice(0, -1) : w;
      
      if (name.includes(w) || name.includes(root)) score += 10;
      if (tags.some(t => t.includes(w) || t.includes(root))) score += 5;
      if (description.includes(w) || description.includes(root)) score += 1;
    });

    return { model: m, score };
  }).sort((a, b) => b.score - a.score);

  if (scored[0].score === 0) return null;

  const best = scored[0].model;
  return {
    uid: best.uid,
    name: best.name,
    thumbnailUrl: best.thumbnails?.images?.find(i => i.width >= 200)?.url || null
  };
}

async function searchModel(query) {
  if (!API_KEY) throw new Error("SKETCHFAB_API_KEY is not set.");

  const full = await _search(query);
  if (full) return full;

  const stopwords = new Set(["the", "and", "for", "with", "from", "this", "that"]);
  const words = query.toLowerCase()
    .replace(/[^a-z\s]/g, "")
    .split(/\s+/)
    .filter(w => w.length > 2 && !stopwords.has(w))
    .sort((a, b) => b.length - a.length);

  for (const word of words) {
    const result = await _search(word);
    if (result) return result;
  }

  return null;
}

async function getDownloadUrl(uid) {
  if (!API_KEY) throw new Error("SKETCHFAB_API_KEY is not set.");

  const res = await fetch(`${SKETCHFAB_API}/models/${uid}/download`, {
    headers: authHeaders()
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Sketchfab download fetch failed (${res.status}): ${body}`);
  }

  const json = await res.json();
  const url = json.glb?.url || json.gltf?.url;
  if (!url) throw new Error("No GLB/GLTF download URL in Sketchfab response.");

  return url;
}

module.exports = { searchModel, getDownloadUrl };