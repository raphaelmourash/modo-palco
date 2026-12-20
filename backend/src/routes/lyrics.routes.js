// src/routes/lyrics.routes.js
const { Router } = require("express");
const { searchLyrics } = require("../services/lyricsSearchService");

const router = Router();

router.get("/search", async (req, res, next) => {
  try {
    const { q, artist, title } = req.query;

    if (!String(q || "").trim() && (!String(artist || "").trim() || !String(title || "").trim()) && !String(artist || "").trim() && !String(title || "").trim()) {
      return res.status(400).json({
        error: "Informe 'q' ou 'artist' e 'title' para buscar letras.",
      });
    }

    const payload = await searchLyrics({ q, artist, title });
    return res.json(payload);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;