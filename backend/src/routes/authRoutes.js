const express = require('express');
const requireAuth = require('../middleware/auth');
const { avatarUpload } = require('../middleware/upload');
const { register, login, me, updateProfile, changePassword, uploadAvatar } = require('../controllers/authController');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', requireAuth, me);
router.put('/profile', requireAuth, updateProfile);
router.put('/password', requireAuth, changePassword);
router.post('/avatar', requireAuth, avatarUpload.single('avatar'), uploadAvatar);

module.exports = router;
