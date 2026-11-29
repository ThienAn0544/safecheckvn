const controller = require("./home.controller");
module.exports = router => {
  router.get("/stats", controller.stats);
  router.get("/warnings", controller.featured);
  router.post("/lookups", controller.lookup);
  return router;
};
