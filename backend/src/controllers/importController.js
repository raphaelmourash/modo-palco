const { z } = require("zod");
const { searchLrclib, getLyricsOvh } = require("../services/lyricsProviders");

const querySchema = z.object({
  q: z.string().trim().min(2).max(120),
  provider: z.enum(["lrclib", "lyricsovh"]).default("lrclib"),
  artist: z.string().trim().max(120).optional()
});

const TTL_MS = 30 * 60 * 1000;
const MAX_CACHE = 300;
const cache = new Map();

function getCached(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.ts > TTL_MS) {
    cache.delete(key);
    return null;
  }
  return hit.data;
}

function setCached(key, data) {
  if (cache.size >= MAX_CACHE) {
    const oldestKey = cache.keys().next().value;
    cache.delete(oldestKey);
  }
  cache.set(key, { ts: Date.now(), data });
}

async function search(req, res) {
  try {
    const { q, provider, artist } = querySchema.parse(req.query);
    const cacheKey = `${provider}:${(artist || "").toLowerCase()}:${q.toLowerCase()}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const results =
      provider === "lyricsovh" && artist
        ? await getLyricsOvh(artist, q)
        : await searchLrclib(artist ? `${artist} ${q}` : q);

    setCached(cacheKey, results);
    return res.json(results);
  } catch (err) {
    if (err?.name === "ZodError") {
      return res.status(400).json({ error: "Parâmetros de busca inválidos", details: err.issues });
    }
    return res.status(502).json({
      error: "Não foi possível consultar o provedor de letras agora",
      detail: err.message
    });
  }
}

module.exports = { search };