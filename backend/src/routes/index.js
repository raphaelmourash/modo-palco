const { Router } = require("express");
const songs = require("../controllers/songController");
const masses = require("../controllers/massController");
const imports = require("../controllers/importController");
const { requireWriteKey, requireKeyAlways } = require("../middleware/auth");
const repertorioLiturgiaRoutes = require("./repertorioLiturgia.routes");

const router = Router();
router.use(requireWriteKey);

// Importação / busca de letras
const searchHandler =
  imports.search ||
  imports.searchLyrics ||
  imports.importSearch ||
  ((req, res) =>
    res.status(501).json({ error: "Handler de busca de letras não implementado" }));

router.get("/import/search", searchHandler);

// Cantos
router.get("/songs", songs.list);
router.get("/songs/:id", songs.getById);
router.post("/songs", songs.create);
router.put("/songs/:id", songs.update);
router.delete("/songs/:id", songs.remove);

// Roteiros e itens
router.get("/masses", masses.list);
router.get("/masses/:id", masses.getById);
router.post("/masses", masses.create);
router.put("/masses/:id", masses.update);
router.delete("/masses/:id", masses.remove);
router.post("/masses/:id/duplicate", masses.duplicate);
router.post("/masses/:id/items", masses.addSong);
router.put("/masses/:id/order", masses.reorder);
router.patch("/mass-items/:itemId", masses.updateItem);
router.patch("/mass-items/:itemId/durations", masses.updateSlideDurations);
router.delete("/mass-items/:itemId", masses.removeItem);

router.use(repertorioLiturgiaRoutes);

router.use("/liturgy", require("./liturgyRoutes"));

module.exports = router;