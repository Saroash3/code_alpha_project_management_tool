const Task = require('../models/Task');
const Project = require('../models/Project');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const { isMember } = require('./projectController');
const { emitToProject, emitToUser } = require('../utils/socket');

async function getProjectOrFail(projectId, userId) {
  const project = await Project.findById(projectId);
  if (!project) return { error: { status: 404, message: 'Project not found' } };
  if (!(await isMember(project, userId))) {
    return { error: { status: 403, message: 'You are not a member of this project' } };
  }
  return { project };
}

async function listTasks(req, res) {
  const { project, error } = await getProjectOrFail(req.params.projectId, req.user._id);
  if (error) return res.status(error.status).json({ message: error.message });

  const tasks = await Task.find({ project: project._id })
    .populate('assignee', 'name email avatarColor')
    .populate('createdBy', 'name email avatarColor')
    .sort({ position: 1, createdAt: 1 });

  res.json({ tasks });
}

async function createTask(req, res) {
  const { project, error } = await getProjectOrFail(req.params.projectId, req.user._id);
  if (error) return res.status(error.status).json({ message: error.message });

  const { title, description, assignee, dueDate, priority } = req.body;
  if (!title) return res.status(400).json({ message: 'Task title is required' });

  if (assignee) {
    if (!(await isMember(project, assignee)) && project.owner.toString() !== assignee) {
      return res.status(400).json({ message: 'Assignee must be a project member' });
    }
  }

  const count = await Task.countDocuments({ project: project._id, status: 'todo' });
  const task = await Task.create({
    project: project._id,
    title,
    description: description || '',
    assignee: assignee || null,
    createdBy: req.user._id,
    dueDate: dueDate || null,
    priority: priority || 'medium',
    position: count,
  });

  const populated = await Task.findById(task._id)
    .populate('assignee', 'name email avatarColor')
    .populate('createdBy', 'name email avatarColor');

  emitToProject(project._id, 'task:created', { task: populated });

  if (assignee && assignee !== req.user._id.toString()) {
    const notification = await Notification.create({
      user: assignee,
      type: 'task-assigned',
      message: `${req.user.name} assigned you to "${task.title}"`,
      project: project._id,
      task: task._id,
    });
    emitToUser(assignee, 'notification:new', notification);
  }

  res.status(201).json({ task: populated });
}

async function updateTask(req, res) {
  const task = await Task.findById(req.params.id);
  if (!task) return res.status(404).json({ message: 'Task not found' });

  const { project, error } = await getProjectOrFail(task.project, req.user._id);
  if (error) return res.status(error.status).json({ message: error.message });

  const { title, description, status, priority, assignee, dueDate, position } = req.body;
  const previousAssignee = task.assignee ? task.assignee.toString() : null;
  const statusChanged = status !== undefined && status !== task.status;

  if (title !== undefined) task.title = title;
  if (description !== undefined) task.description = description;
  if (status !== undefined) task.status = status;
  if (priority !== undefined) task.priority = priority;
  if (dueDate !== undefined) task.dueDate = dueDate;
  if (position !== undefined) task.position = position;
  if (assignee !== undefined) task.assignee = assignee || null;

  await task.save();

  const populated = await Task.findById(task._id)
    .populate('assignee', 'name email avatarColor')
    .populate('createdBy', 'name email avatarColor');

  emitToProject(project._id, 'task:updated', { task: populated, statusChanged });

  if (assignee && assignee !== previousAssignee && assignee !== req.user._id.toString()) {
    const notification = await Notification.create({
      user: assignee,
      type: 'task-assigned',
      message: `${req.user.name} assigned you to "${task.title}"`,
      project: project._id,
      task: task._id,
    });
    emitToUser(assignee, 'notification:new', notification);
  }

  res.json({ task: populated });
}

async function deleteTask(req, res) {
  const task = await Task.findById(req.params.id);
  if (!task) return res.status(404).json({ message: 'Task not found' });

  const { project, error } = await getProjectOrFail(task.project, req.user._id);
  if (error) return res.status(error.status).json({ message: error.message });

  await Comment.deleteMany({ task: task._id });
  await task.deleteOne();

  emitToProject(project._id, 'task:deleted', { taskId: task._id, projectId: project._id });
  res.json({ message: 'Task deleted' });
}

module.exports = { listTasks, createTask, updateTask, deleteTask, getProjectOrFail };
