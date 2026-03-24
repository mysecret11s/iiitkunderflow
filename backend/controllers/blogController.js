const fs = require('fs');
const Blog = require('../models/Blog');
const cloudinary = require('../utils/cloudinary');
const { getIO } = require('../utils/socket');

exports.createBlog = async (req, res) => {
  try {
    if (!req.body || Object.keys(req.body).length === 0) {
      return res.status(400).json({ msg: 'Request body is missing' });
    }
    const { title, content, category } = req.body;
    let imageUrl = '';

    if (req.file) {
      try {
        const result = await cloudinary.uploader.upload(req.file.path, {
          folder: 'blogs',
        });
        imageUrl = result.secure_url;
        fs.unlinkSync(req.file.path);
      } catch (uploadErr) {
        console.error('Cloudinary upload error:', uploadErr);
      }
    }

    const newBlog = new Blog({
      title,
      content,
      imageUrl,
      category: category || 'student',
      user: req.user.id,
    });

    await newBlog.save();
    const io = getIO();
    if (io) io.emit('new_blog', newBlog);
    res.json(newBlog);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getBlogs = async (req, res) => {
  try {
    const { category, search } = req.query;
    const query = {};

    if (category && category !== 'all') query.category = category;
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { content: { $regex: search, $options: 'i' } }
      ];
    }

    const blogs = await Blog.find(query)
      .populate('user', 'name username profilePicture')
      .sort({ date: -1 });
    res.json(blogs);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getBlogById = async (req, res) => {
  try {
    const blog = await Blog.findById(req.params.id).populate('user', 'name username profilePicture');
    if (!blog) return res.status(404).json({ msg: 'Blog not found' });
    res.json(blog);
  } catch (err) {
    console.error(err.message);
    if (err.kind === 'ObjectId') return res.status(404).json({ msg: 'Blog not found' });
    res.status(500).send('Server error');
  }
};

exports.deleteBlog = async (req, res) => {
  try {
    const blog = await Blog.findById(req.params.id);
    if (!blog) return res.status(404).json({ msg: 'Blog not found' });
    if (blog.user.toString() !== req.user.id) return res.status(401).json({ msg: 'User not authorized' });
    await blog.deleteOne();
    const io = getIO();
    if (io) io.emit('delete_blog', { id: req.params.id });
    res.json({ msg: 'Blog removed' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getBlogsByUserId = async (req, res) => {
  try {
    const blogs = await Blog.find({ user: req.params.userId }).sort({ date: -1 });
    res.json(blogs);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};
