const User = require('../models/User');
const { signToken } = require('../utils/token');

async function register(req, res) {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email and password are required' });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) return res.status(409).json({ message: 'Email is already registered' });

  const user = await User.create({ name, email, password });
  const token = signToken(user._id);
  res.status(201).json({ token, user: user.toPublicJSON() });
}

async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) return res.status(401).json({ message: 'Invalid email or password' });

  const match = await user.comparePassword(password);
  if (!match) return res.status(401).json({ message: 'Invalid email or password' });

  const token = signToken(user._id);
  res.json({ token, user: user.toPublicJSON() });
}

async function me(req, res) {
  res.json({ user: req.user.toPublicJSON() });
}

async function updateProfile(req, res) {
  const { name, email } = req.body;
  if (!name || !email) {
    return res.status(400).json({ message: 'Name and email are required' });
  }

  const existing = await User.findOne({ email: email.toLowerCase(), _id: { $ne: req.user._id } });
  if (existing) return res.status(409).json({ message: 'Email is already registered' });

  req.user.name = name;
  req.user.email = email.toLowerCase();
  await req.user.save();

  res.json({ user: req.user.toPublicJSON() });
}

async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ message: 'Current and new password are required' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ message: 'New password must be at least 6 characters' });
  }

  const match = await req.user.comparePassword(currentPassword);
  if (!match) return res.status(401).json({ message: 'Current password is incorrect' });

  req.user.password = newPassword;
  await req.user.save();

  res.json({ message: 'Password updated' });
}

async function uploadAvatar(req, res) {
  if (!req.file) return res.status(400).json({ message: 'No image uploaded' });

  req.user.avatar = `/uploads/avatars/${req.file.filename}`;
  await req.user.save();

  res.json({ user: req.user.toPublicJSON() });
}

module.exports = { register, login, me, updateProfile, changePassword, uploadAvatar };
