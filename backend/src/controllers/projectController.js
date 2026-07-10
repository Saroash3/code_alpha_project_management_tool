const Project = require('../models/Project');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { emitToProject, emitToUser } = require('../utils/socket');

function idOf(value) {
  return (value && value._id ? value._id : value).toString();
}

async function isMember(project, userId) {
  const target = userId.toString();
  return idOf(project.owner) === target || project.members.some((m) => idOf(m) === target);
}

async function listProjects(req, res) {
  const projects = await Project.find({
    $or: [{ owner: req.user._id }, { members: req.user._id }],
  })
    .populate('owner', 'name email avatarColor')
    .populate('members', 'name email avatarColor')
    .sort({ updatedAt: -1 });

  res.json({ projects });
}

async function createProject(req, res) {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ message: 'Project name is required' });

  const project = await Project.create({
    name,
    description: description || '',
    owner: req.user._id,
    members: [],
  });

  const populated = await project.populate('owner', 'name email avatarColor');
  res.status(201).json({ project: populated });
}

async function getProject(req, res) {
  const project = await Project.findById(req.params.id)
    .populate('owner', 'name email avatarColor')
    .populate('members', 'name email avatarColor');

  if (!project) return res.status(404).json({ message: 'Project not found' });
  if (!(await isMember(project, req.user._id))) {
    return res.status(403).json({ message: 'You are not a member of this project' });
  }

  res.json({ project });
}

async function updateProject(req, res) {
  const project = await Project.findById(req.params.id);
  if (!project) return res.status(404).json({ message: 'Project not found' });
  if (project.owner.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Only the owner can update this project' });
  }

  const { name, description } = req.body;
  if (name !== undefined) project.name = name;
  if (description !== undefined) project.description = description;
  await project.save();

  emitToProject(project._id, 'project:updated', { projectId: project._id, name: project.name, description: project.description });
  res.json({ project });
}

async function uploadImage(req, res) {
  const project = await Project.findById(req.params.id);
  if (!project) return res.status(404).json({ message: 'Project not found' });
  if (project.owner.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Only the owner can update this project' });
  }
  if (!req.file) return res.status(400).json({ message: 'No image uploaded' });

  project.image = `/uploads/projects/${req.file.filename}`;
  await project.save();

  emitToProject(project._id, 'project:updated', { projectId: project._id, name: project.name, description: project.description, image: project.image });
  res.json({ project });
}

async function deleteProject(req, res) {
  const project = await Project.findById(req.params.id);
  if (!project) return res.status(404).json({ message: 'Project not found' });
  if (project.owner.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Only the owner can delete this project' });
  }

  const tasks = await Task.find({ project: project._id }).select('_id');
  const taskIds = tasks.map((t) => t._id);
  await Comment.deleteMany({ task: { $in: taskIds } });
  await Task.deleteMany({ project: project._id });
  await Notification.deleteMany({ project: project._id });
  await project.deleteOne();

  emitToProject(project._id, 'project:deleted', { projectId: project._id });
  res.json({ message: 'Project deleted' });
}

async function addMember(req, res) {
  const project = await Project.findById(req.params.id);
  if (!project) return res.status(404).json({ message: 'Project not found' });
  if (project.owner.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Only the owner can add members' });
  }

  const { email } = req.body;
  if (!email) return res.status(400).json({ message: 'Email is required' });

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) return res.status(404).json({ message: 'No user found with that email' });

  if (
    project.owner.toString() === user._id.toString() ||
    project.members.some((m) => m.toString() === user._id.toString())
  ) {
    return res.status(409).json({ message: 'User is already a member of this project' });
  }

  project.members.push(user._id);
  await project.save();

  const notification = await Notification.create({
    user: user._id,
    type: 'project-invite',
    message: `${req.user.name} added you to project "${project.name}"`,
    project: project._id,
  });
  emitToUser(user._id, 'notification:new', notification);
  emitToProject(project._id, 'project:memberAdded', { projectId: project._id, member: user.toPublicJSON() });

  const populated = await project.populate('members', 'name email avatarColor');
  res.json({ project: populated });
}

async function removeMember(req, res) {
  const project = await Project.findById(req.params.id);
  if (!project) return res.status(404).json({ message: 'Project not found' });
  if (project.owner.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Only the owner can remove members' });
  }

  project.members = project.members.filter((m) => m.toString() !== req.params.userId);
  await project.save();

  emitToProject(project._id, 'project:memberRemoved', { projectId: project._id, userId: req.params.userId });
  res.json({ project });
}

module.exports = {
  isMember,
  listProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
  addMember,
  removeMember,
  uploadImage,
};
