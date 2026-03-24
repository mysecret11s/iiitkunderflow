const fs = require('fs');
const Post = require('../models/Post');
const User = require('../models/User');
const Notification = require('../models/Notification');
const cloudinary = require('../utils/cloudinary');
const { getIO } = require('../utils/socket');

exports.createPost = async (req, res) => {
  try {
    if (!req.body || Object.keys(req.body).length === 0) {
      return res.status(400).json({ msg: 'Request body is missing' });
    }

    const { title, content, tags } = req.body;
    let imageUrl = '';

    if (req.file) {
      try {
        const result = await cloudinary.uploader.upload(req.file.path, {
          folder: 'posts',
        });
        imageUrl = result.secure_url;
        fs.unlinkSync(req.file.path);
      } catch (uploadErr) {
        console.error('Cloudinary upload error:', uploadErr);
      }
    }

    const newPost = new Post({
      title,
      content,
      tags: tags ? tags.split(',').map(tag => tag.trim()) : [],
      imageUrl,
      user: req.user.id,
      status: 'public',
    });

    await newPost.save();
    const io = getIO();
    if (io) io.emit('new_post', newPost);
    res.json(newPost);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getPosts = async (req, res) => {
  try {
    const { sort, search, tag } = req.query;
    let query = { status: 'public' };

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { content: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } }
      ];
    }

    if (tag) {
      query.tags = tag;
    }

    let sortQuery = { date: -1 };
    if (sort === 'trending') {
      sortQuery = { upvotes: -1 };
    } else if (sort === 'unanswered') {
      query.comments = { $size: 0 };
    }

    const posts = await Post.find(query)
      .populate('user', 'name username profilePicture')
      .sort(sortQuery);
    
    res.json(posts);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getPostById = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id)
      .populate('user', 'name username profilePicture')
      .populate('comments.user', 'name username profilePicture');
    if (!post) {
      return res.status(404).json({ msg: 'Post not found' });
    }
    res.json(post);
  } catch (err) {
    console.error(err.message);
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ msg: 'Post not found' });
    }
    res.status(500).send('Server error');
  }
};

exports.deletePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ msg: 'Post not found' });
    }
    if (post.user.toString() !== req.user.id) {
      return res.status(401).json({ msg: 'User not authorized' });
    }
    await post.deleteOne();
    const io = getIO();
    if (io) io.emit('delete_post', { id: req.params.id });
    res.json({ msg: 'Post removed' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.updatePost = async (req, res) => {
  try {
    const { title, content, tags } = req.body;
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ msg: 'Post not found' });
    }
    if (post.user.toString() !== req.user.id) {
      return res.status(401).json({ msg: 'User not authorized' });
    }
    if (!title || !content) {
      return res.status(400).json({ msg: 'Title and content are required' });
    }

    post.title = title;
    post.content = content;
    post.tags = typeof tags === 'string'
      ? tags.split(',').map(tag => tag.trim()).filter(Boolean)
      : post.tags;

    await post.save();
    res.json(post);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.commentOnPost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ msg: 'Post not found' });
    }

    let imageUrl = '';
    if (req.file) {
      try {
        const result = await cloudinary.uploader.upload(req.file.path, {
          folder: 'comments',
        });
        imageUrl = result.secure_url;
        fs.unlinkSync(req.file.path);
      } catch (uploadErr) {
        console.error('Cloudinary upload error:', uploadErr);
      }
    }

    const newComment = {
      user: req.user.id,
      text: req.body.text,
      imageUrl,
      date: new Date(),
    };

    post.comments.unshift(newComment);
    await post.save();
    
    const updatedPost = await Post.findById(req.params.id)
      .populate('comments.user', 'name username profilePicture');
    
    res.json(updatedPost.comments);

    // Notify post author (only if the answerer is a different user)
    const io = getIO();
    const postAuthorId = post.user.toString();
    if (postAuthorId !== req.user.id) {
      const commenter = await User.findById(req.user.id).select('name');
      const shortTitle = post.title.length > 50 ? post.title.substring(0, 50) + '...' : post.title;
      const notification = new Notification({
        user: post.user,
        message: `${commenter.name} answered your question: "${shortTitle}"`,
      });
      await notification.save();
      if (io) io.to(postAuthorId).emit('notification', { message: notification.message });
    }

    if (io) io.emit('new_comment', { postId: req.params.id });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.updateComment = async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId)
      .populate('comments.user', 'name username profilePicture');
    if (!post) {
      return res.status(404).json({ msg: 'Post not found' });
    }

    const comment = post.comments.id(req.params.commentId);
    if (!comment) {
      return res.status(404).json({ msg: 'Comment not found' });
    }

    if (comment.user._id.toString() !== req.user.id) {
      return res.status(401).json({ msg: 'User not authorized' });
    }

    const nextText = req.body?.text?.trim();
    if (!nextText) {
      return res.status(400).json({ msg: 'Comment text is required' });
    }

    comment.text = nextText;
    await post.save();

    const io = getIO();
    if (io) io.emit('new_comment', { postId: req.params.postId });

    res.json(comment);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.deleteComment = async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId);
    if (!post) {
      return res.status(404).json({ msg: 'Post not found' });
    }

    const comment = post.comments.id(req.params.commentId);
    if (!comment) {
      return res.status(404).json({ msg: 'Comment not found' });
    }

    if (comment.user.toString() !== req.user.id) {
      return res.status(401).json({ msg: 'User not authorized' });
    }

    comment.deleteOne();
    await post.save();

    const io = getIO();
    if (io) io.emit('new_comment', { postId: req.params.postId });

    res.json({ msg: 'Comment removed' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.upvotePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (post.upvotes.filter(upvote => upvote.user.toString() === req.user.id).length > 0) {
      return res.status(400).json({ msg: 'Post already upvoted' });
    }
    post.downvotes = post.downvotes.filter(downvote => downvote.user.toString() !== req.user.id);
    post.upvotes.unshift({ user: req.user.id });
    await post.save();
    const io = getIO();
    if (io) io.emit('vote_update', { postId: req.params.id });
    res.json(post.upvotes);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.downvotePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (post.downvotes.filter(downvote => downvote.user.toString() === req.user.id).length > 0) {
      return res.status(400).json({ msg: 'Post already downvoted' });
    }
    post.upvotes = post.upvotes.filter(upvote => upvote.user.toString() !== req.user.id);
    post.downvotes.unshift({ user: req.user.id });
    await post.save();
    const io = getIO();
    if (io) io.emit('vote_update', { postId: req.params.id });
    res.json(post.downvotes);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getPostsByUserId = async (req, res) => {
  try {
    const posts = await Post.find({ user: req.params.userId }).sort({ date: -1 });
    res.json(posts);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getPendingPosts = async (req, res) => {
  try {
    const posts = await Post.find({ status: 'pending' }).populate('user', 'name username profilePicture');
    res.json(posts);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.upvoteComment = async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId);
    if (!post) return res.status(404).json({ msg: 'Post not found' });

    const comment = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ msg: 'Comment not found' });

    const alreadyUpvoted = comment.upvotes.some(u => u.user.toString() === req.user.id);
    if (alreadyUpvoted) {
      // Toggle off
      comment.upvotes = comment.upvotes.filter(u => u.user.toString() !== req.user.id);
    } else {
      comment.upvotes.push({ user: req.user.id });
    }
    await post.save();

    const io = getIO();
    if (io) io.emit('vote_update', { postId: req.params.postId });

    res.json(comment.upvotes);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.verifyPost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ msg: 'Post not found' });
    post.status = 'public';
    await post.save();
    res.json(post);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};
