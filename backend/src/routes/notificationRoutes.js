const express = require('express');
const requireAuth = require('../middleware/auth');
const { listNotifications, markRead, markAllRead } = require('../controllers/notificationController');

const router = express.Router();
router.use(requireAuth);
router.get('/', listNotifications);
router.put('/:id/read', markRead);
router.put('/read-all', markAllRead);

module.exports = router;
