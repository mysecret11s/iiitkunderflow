const express = require('express');
const router = express.Router();
const {
  createClub,
  getClubs,
  getClubById,
  joinClub,
  applyToClub,
  acceptMember,
  rejectMember,
  postClubNews,
  addClubEvent,
  getClubStats,
  addClubTask,
  updateClubTask,
  deleteClubTask
} = require('../controllers/clubController');
const auth = require('../middleware/auth');

router.post('/', auth, createClub);
router.get('/', getClubs);
router.get('/stats', auth, getClubStats);
router.get('/:id', getClubById);
router.post('/join/:id', auth, joinClub);
router.post('/apply/:id', auth, applyToClub);
router.post('/accept/:id/:userId', auth, acceptMember);
router.post('/reject/:id/:userId', auth, rejectMember);
router.post('/news/:id', auth, postClubNews);
router.post('/events/:id', auth, addClubEvent);
router.post('/tasks/:id', auth, addClubTask);
router.put('/tasks/:id/:taskId', auth, updateClubTask);
router.delete('/tasks/:id/:taskId', auth, deleteClubTask);

module.exports = router;
