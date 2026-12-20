// src/services/lyricsProviders.js
const UA = { "User-Agent": "ModoPalco/1.0 (app de cifras para grupos de música)" };

function normalizeLyrics(text = "") {
  return String(text)
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function getJson(url) {
  const res = await fetch(url, {
    headers: UA,
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    const err = new Error(`Provedor respondeu ${res.status}`);
    err.status = res.status;
    throw err;
  }

  return res.json();
}

// LRCLIB — https://lrclib.net (aberto, sem chave)
async function searchLrclib(q) {
  const query = String(q || "").trim();
  if (!query) return [];

  const data = await getJson(
    `https://lrclib.net/api/search?q=${encodeURIComponent(query)}`
  );

  if (!Array.isArray(data)) return [];

  return data
    .filter((r) => r && typeof r.plainLyrics === "string" && r.plainLyrics.trim())
    .slice(0, 10)
    .map((r) => ({
      provider: "lrclib",
      id: String(r.id),
      title: r.trackName || query,
      artist: r.artistName || "Desconhecido",
      album: r.albumName || null,
      lyrics: normalizeLyrics(r.plainLyrics),
    }));
}

// lyrics.ovh — precisa de artista e título exatos
async function getLyricsOvh(artist, title) {
  const cleanArtist = String(artist || "").trim();
  const cleanTitle = String(title || "").trim();
  if (!cleanArtist || !cleanTitle) return [];

  try {
    const data = await getJson(
      `https://api.lyrics.ovh/v1/${encodeURIComponent(cleanArtist)}/${encodeURIComponent(cleanTitle)}`
    );

    if (!data || !data.lyrics || !String(data.lyrics).trim()) return [];

    return [
      {
        provider: "lyricsovh",
        id: `${cleanArtist}/${cleanTitle}`,
        title: cleanTitle,
        artist: cleanArtist,
        album: null,
        lyrics: normalizeLyrics(data.lyrics),
      },
    ];
  } catch (err) {
    if (err.status === 404) return [];
    throw err;
  }
}

module.exports = { searchLrclib, getLyricsOvh };