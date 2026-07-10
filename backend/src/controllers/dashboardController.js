const Project = require('../models/Project');
const Task = require('../models/Task');
const Comment = require('../models/Comment');

function myProjectsQuery(userId) {
  return { $or: [{ owner: userId }, { members: userId }] };
}

async function getStats(req, res) {
  const projects = await Project.find(myProjectsQuery(req.user._id)).select('_id');
  const projectIds = projects.map((p) => p._id);

  const tasks = await Task.find({ project: { $in: projectIds } }).select('status dueDate updatedAt');

  const tasksByStatus = { todo: 0, 'in-progress': 0, done: 0 };
  let overdueTasks = 0;
  let completedThisWeek = 0;
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  for (const task of tasks) {
    tasksByStatus[task.status] = (tasksByStatus[task.status] || 0) + 1;
    if (task.status !== 'done' && task.dueDate && task.dueDate < now) overdueTasks += 1;
    if (task.status === 'done' && task.updatedAt >= weekAgo) completedThisWeek += 1;
  }

  res.json({
    totalProjects: projects.length,
    totalTasks: tasks.length,
    tasksByStatus,
    overdueTasks,
    completedThisWeek,
  });
}

async function getActivity(req, res) {
  const projects = await Project.find(myProjectsQuery(req.user._id))
    .select('_id name updatedAt owner')
    .populate('owner', 'name')
    .sort({ updatedAt: -1 })
    .limit(5);
  const projectIds = projects.map((p) => p._id);

  const tasks = await Task.find({ project: { $in: projectIds } })
    .select('title status updatedAt project createdBy')
    .populate('createdBy', 'name')
    .sort({ updatedAt: -1 })
    .limit(5);

  const allTaskIds = await Task.find({ project: { $in: projectIds } }).select('_id');
  const comments = await Comment.find({ task: { $in: allTaskIds.map((t) => t._id) } })
    .select('text task author updatedAt')
    .populate('author', 'name')
    .populate('task', 'title project')
    .sort({ updatedAt: -1 })
    .limit(5);

  const activity = [
    ...projects.map((p) => ({
      type: 'project',
      message: `${p.owner ? p.owner.name : 'Someone'} updated project "${p.name}"`,
      at: p.updatedAt,
      projectId: p._id,
    })),
    ...tasks.map((t) => ({
      type: 'task',
      message: `${t.createdBy ? t.createdBy.name : 'Someone'} ${t.status === 'done' ? 'completed' : 'updated'} task "${t.title}"`,
      at: t.updatedAt,
      projectId: t.project,
    })),
    ...comments.map((c) => ({
      type: 'comment',
      message: `${c.author ? c.author.name : 'Someone'} commented on "${c.task ? c.task.title : 'a task'}"`,
      at: c.updatedAt,
      projectId: c.task ? c.task.project : null,
    })),
  ]
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 15);

  res.json({ activity });
}

module.exports = { getStats, getActivity };
