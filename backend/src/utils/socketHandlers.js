const { verifyToken } = require('./token');
const User = require('../models/User');
const Project = require('../models/Project');

function registerSocketHandlers(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required'));
      const payload = verifyToken(token);
      const user = await User.findById(payload.id);
      if (!user) return next(new Error('User no longer exists'));
      socket.userId = user._id.toString();
      next();
    } catch (err) {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);

    socket.on('project:join', async (projectId) => {
      try {
        const project = await Project.findById(projectId);
        if (!project) return;
        const isMember =
          project.owner.toString() === socket.userId ||
          project.members.some((m) => m.toString() === socket.userId);
        if (isMember) socket.join(`project:${projectId}`);
      } catch (err) {
        // ignore invalid project id
      }
    });

    socket.on('project:leave', (projectId) => {
      socket.leave(`project:${projectId}`);
    });
  });
}

module.exports = registerSocketHandlers;
