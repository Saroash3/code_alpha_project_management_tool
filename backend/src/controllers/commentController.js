const Task = require('../models/Task');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const { getProjectOrFail } = require('./taskController');
const { emitToProject, emitToUser } = require('../utils/socket');

async function listComments(req, res) {
  const task = await Task.findById(req.params.taskId);
  if (!task) return res.status(404).json({ message: 'Task not found' });

  const { error } = await getProjectOrFail(task.project, req.user._id);
  if (error) return res.status(error.status).json({ message: error.message });

  const comments = await Comment.find({ task: task._id })
    .populate('author', 'name email avatarColor')
    .sort({ createdAt: 1 });

  res.json({ comments });
}

async function createComment(req, res) {
  const task = await Task.findById(req.params.taskId);
  if (!task) return res.status(404).json({ message: 'Task not found' });

  const { project, error } = await getProjectOrFail(task.project, req.user._id);
  if (error) return res.status(error.status).json({ message: error.message });

  const { text } = req.body;
  if (!text || !text.trim()) return res.status(400).json({ message: 'Comment text is required' });

  const comment = await Comment.create({ task: task._id, author: req.user._id, text: text.trim() });
  const populated = await comment.populate('author', 'name email avatarColor');

  emitToProject(project._id, 'comment:created', { comment: populated, taskId: task._id });

  const notifyTargets = new Set();
  if (task.assignee && task.assignee.toString() !== req.user._id.toString()) {
    notifyTargets.add(task.assignee.toString());
  }
  if (task.createdBy.toString() !== req.user._id.toString()) {
    notifyTargets.add(task.createdBy.toString());
  }

  for (const userId of notifyTargets) {
    const notification = await Notification.create({
      user: userId,
      type: 'new-comment',
      message: `${req.user.name} commented on "${task.title}"`,
      project: project._id,
      task: task._id,
    });
    emitToUser(userId, 'notification:new', notification);
  }

  res.status(201).json({ comment: populated });
}

module.exports = { listComments, createComment };
