// src/services/lyricsSearchService.js
const { searchLrclib, getLyricsOvh } = require("./lyricsProviders");

function normalizeKey(str = "") {
  return String(str)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

async function searchLyrics({ q = "", artist = "", title = "" }) {
  const combinedQuery =
    String(q || "").trim() || [artist, title].filter(Boolean).join(" ").trim();

  if (!combinedQuery) {
    return {
      query: "",
      results: [],
      providers: {
        lrclib: { ok: false, count: 0, error: "Consulta vazia" },
        lyricsovh: { ok: false, count: 0, error: "Artista e título não informados" },
      },
    };
  }

  const tasks = [
    { name: "lrclib", promise: searchLrclib(combinedQuery) },
  ];

  const hasExactPair = Boolean(String(artist || "").trim() && String(title || "").trim());
  if (hasExactPair) {
    tasks.push({ name: "lyricsovh", promise: getLyricsOvh(artist, title) });
  }

  const settled = await Promise.allSettled(tasks.map((t) => t.promise));

  const providersStatus = {
    lrclib: { ok: true, count: 0, error: null },
    lyricsovh: {
      ok: hasExactPair,
      count: 0,
      error: hasExactPair ? null : "Requer artista e título",
    },
  };

  const merged = [];

  settled.forEach((outcome, index) => {
    const providerName = tasks[index].name;
    if (outcome.status === "fulfilled") {
      const items = Array.isArray(outcome.value) ? outcome.value : [];
      providersStatus[providerName].ok = true;
      providersStatus[providerName].count = items.length;
      merged.push(...items);
    } else {
      providersStatus[providerName].ok = false;
      providersStatus[providerName].error =
        outcome.reason?.message || "Falha ao consultar provedor";
    }
  });

  const seen = new Set();
  const deduped = [];

  for (const item of merged) {
    const dedupKey = `${normalizeKey(item.artist)}::${normalizeKey(item.title)}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    deduped.push(item);
  }

  return {
    query: combinedQuery,
    results: deduped,
    providers: providersStatus,
  };
}

module.exports = { searchLyrics };