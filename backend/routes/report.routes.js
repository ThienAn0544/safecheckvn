const router = require('express').Router();
const controller = require('../controllers/report.controller');
const requireAuth = require('../middleware/require-auth');
router.post('/', (req, res, next) => {
  if (req.headers.authorization) return requireAuth(req, res, next);
  next();
}, controller.create);
module.exports = router;
