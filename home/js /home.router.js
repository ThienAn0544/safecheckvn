const router = require("express").Router();
const controller = require("../controllers/home.controller");
router.get("/stats", controller.stats);
router.get("/warnings", controller.featured);
router.post("/lookups", controller.lookup);
module.exports = router;
