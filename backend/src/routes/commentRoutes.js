const express = require('express');
const requireAuth = require('../middleware/auth');
const { listComments, createComment } = require('../controllers/commentController');

const router = express.Router({ mergeParams: true });
router.use(requireAuth);
router.get('/', listComments);
router.post('/', createComment);

module.exports = router;
