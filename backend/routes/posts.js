const multer = require('multer');
const upload = multer({ dest: 'uploads/' });
const express = require('express');
const router = express.Router();
const {
  createPost,
  getPosts,
  getPostById,
  updatePost,
  deletePost,
  commentOnPost,
  updateComment,
  deleteComment,
  getPendingPosts,
  verifyPost,
  upvotePost,
  downvotePost,
  getPostsByUserId,
  upvoteComment,
} = require('../controllers/postController');
const auth = require('../middleware/auth');

router.post('/', auth, upload.single('image'), createPost);
router.get('/', getPosts);
router.get('/user/:userId', auth, getPostsByUserId);
router.get('/pending', auth, getPendingPosts);
router.post('/verify/:id', auth, verifyPost);
router.get('/:id', getPostById);
router.put('/:id', auth, updatePost);
router.delete('/:id', auth, deletePost);
router.post('/comment/:id', auth, upload.single('image'), commentOnPost);
router.put('/comment/:postId/:commentId', auth, updateComment);
router.delete('/comment/:postId/:commentId', auth, deleteComment);
router.post('/upvote/:id', auth, upvotePost);
router.post('/downvote/:id', auth, downvotePost);
router.post('/comment/:postId/:commentId/upvote', auth, upvoteComment);

module.exports = router;
