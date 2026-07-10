const express = require('express');
const requireAuth = require('../middleware/auth');
const { getStats, getActivity } = require('../controllers/dashboardController');

const router = express.Router();

router.use(requireAuth);

router.get('/stats', getStats);
router.get('/activity', getActivity);

module.exports = router;
