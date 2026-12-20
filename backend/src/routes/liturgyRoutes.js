const { Router } = require("express");
const liturgyController = require("../controllers/liturgyController");

const router = Router();
router.get("/context", liturgyController.getContext);
router.post("/suggestions", liturgyController.suggestForSlot);

module.exports = router;