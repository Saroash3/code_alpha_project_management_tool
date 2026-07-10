const express = require('express');
const requireAuth = require('../middleware/auth');
const { projectImageUpload } = require('../middleware/upload');
const {
  listProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
  addMember,
  removeMember,
  uploadImage,
} = require('../controllers/projectController');

const router = express.Router();

router.use(requireAuth);

router.get('/', listProjects);
router.post('/', createProject);
router.get('/:id', getProject);
router.put('/:id', updateProject);
router.delete('/:id', deleteProject);
router.post('/:id/members', addMember);
router.delete('/:id/members/:userId', removeMember);
router.post('/:id/image', projectImageUpload.single('image'), uploadImage);

module.exports = router;
