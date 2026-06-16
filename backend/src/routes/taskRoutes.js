const express = require('express');
const requireAuth = require('../middleware/auth');
const { listTasks, createTask, updateTask, deleteTask } = require('../controllers/taskController');

const projectTasksRouter = express.Router({ mergeParams: true });
projectTasksRouter.use(requireAuth);
projectTasksRouter.get('/', listTasks);
projectTasksRouter.post('/', createTask);

const taskRouter = express.Router();
taskRouter.use(requireAuth);
taskRouter.put('/:id', updateTask);
taskRouter.delete('/:id', deleteTask);

module.exports = { projectTasksRouter, taskRouter };
