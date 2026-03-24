const multer = require('multer');
const upload = multer({ dest: 'uploads/' });
const express = require('express');
const router = express.Router();
const { createDoubt, getDoubts, getDoubtById, addAnswer, upvoteAnswer, downvoteAnswer, getDoubtsByUserId } = require('../controllers/doubtController');
const auth = require('../middleware/auth');

router.post('/', auth, upload.single('image'), createDoubt);
router.get('/', getDoubts);
router.get('/user/:userId', auth, getDoubtsByUserId);
router.get('/:id', getDoubtById);
router.post('/answer/:id', auth, upload.single('image'), addAnswer);
router.post('/answer/:doubtId/:answerId/upvote', auth, upvoteAnswer);
router.post('/answer/:doubtId/:answerId/downvote', auth, downvoteAnswer);

module.exports = router;
