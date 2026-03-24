const multer = require('multer');
const upload = multer({ dest: 'uploads/' });
const express = require('express');
const router = express.Router();
const { createBlog, getBlogs, getBlogById, deleteBlog } = require('../controllers/blogController');
const auth = require('../middleware/auth');

router.post('/', auth, upload.single('image'), createBlog);
router.get('/', getBlogs);
router.get('/:id', getBlogById);
router.delete('/:id', auth, deleteBlog);

module.exports = router;
