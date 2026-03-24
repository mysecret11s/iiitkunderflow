const fs = require('fs');
const Doubt = require('../models/Doubt');
const cloudinary = require('../utils/cloudinary');
const { getIO } = require('../utils/socket');

exports.createDoubt = async (req, res) => {
  try {
    if (!req.body || Object.keys(req.body).length === 0) {
      return res.status(400).json({ msg: 'Request body is missing' });
    }
    const { title, content, tags } = req.body;
    let imageUrl = '';

    if (req.file) {
      try {
        const result = await cloudinary.uploader.upload(req.file.path, {
          folder: 'doubts',
        });
        imageUrl = result.secure_url;
        fs.unlinkSync(req.file.path);
      } catch (uploadErr) {
        console.error('Cloudinary upload error:', uploadErr);
      }
    }

    const newDoubt = new Doubt({
      title,
      content,
      imageUrl,
      tags: tags ? tags.split(',').map(t => t.trim()) : [],
      user: req.user.id,
    });

    await newDoubt.save();
    const io = getIO();
    if (io) io.emit('new_doubt', newDoubt);
    res.json(newDoubt);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getDoubts = async (req, res) => {
  try {
    const doubts = await Doubt.find()
      .populate('user', 'name username profilePicture')
      .sort({ date: -1 });
    res.json(doubts);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getDoubtById = async (req, res) => {
  try {
    const doubt = await Doubt.findById(req.params.id)
      .populate('user', 'name username profilePicture')
      .populate('answers.user', 'name username profilePicture');
    if (!doubt) return res.status(404).json({ msg: 'Doubt not found' });
    res.json(doubt);
  } catch (err) {
    console.error(err.message);
    if (err.kind === 'ObjectId') return res.status(404).json({ msg: 'Doubt not found' });
    res.status(500).send('Server error');
  }
};

exports.addAnswer = async (req, res) => {
  try {
    const doubt = await Doubt.findById(req.params.id);
    if (!doubt) return res.status(404).json({ msg: 'Doubt not found' });

    let imageUrl = '';
    if (req.file) {
      try {
        const result = await cloudinary.uploader.upload(req.file.path, {
          folder: 'answers',
        });
        imageUrl = result.secure_url;
        fs.unlinkSync(req.file.path);
      } catch (uploadErr) {
        console.error('Cloudinary upload error:', uploadErr);
      }
    }

    const newAnswer = {
      user: req.user.id,
      text: req.body.text,
      imageUrl,
    };

    doubt.answers.unshift(newAnswer);
    await doubt.save();

    const updatedDoubt = await Doubt.findById(req.params.id)
      .populate('answers.user', 'name username profilePicture');
    
    res.json(updatedDoubt.answers);
    const io = getIO();
    if (io) io.emit('new_answer', { doubtId: req.params.id });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getDoubtsByUserId = async (req, res) => {
  try {
    const doubts = await Doubt.find({ user: req.params.userId }).sort({ date: -1 });
    res.json(doubts);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.upvoteAnswer = async (req, res) => {
  try {
    const doubt = await Doubt.findById(req.params.doubtId);
    if (!doubt) return res.status(404).json({ msg: 'Doubt not found' });

    const answer = doubt.answers.id(req.params.answerId);
    if (!answer) return res.status(404).json({ msg: 'Answer not found' });

    const alreadyUpvoted = answer.upvotes.some(u => u.user.toString() === req.user.id);
    if (alreadyUpvoted) {
      // Toggle off
      answer.upvotes = answer.upvotes.filter(u => u.user.toString() !== req.user.id);
    } else {
      // Remove downvote if present, then add upvote
      if (answer.downvotes) {
        answer.downvotes = answer.downvotes.filter(u => u.user.toString() !== req.user.id);
      }
      answer.upvotes.push({ user: req.user.id });
    }
    await doubt.save();

    const io = getIO();
    if (io) io.emit('vote_update', { doubtId: req.params.doubtId });

    res.json({ upvotes: answer.upvotes, downvotes: answer.downvotes || [] });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.downvoteAnswer = async (req, res) => {
  try {
    const doubt = await Doubt.findById(req.params.doubtId);
    if (!doubt) return res.status(404).json({ msg: 'Doubt not found' });

    const answer = doubt.answers.id(req.params.answerId);
    if (!answer) return res.status(404).json({ msg: 'Answer not found' });

    if (!answer.downvotes) answer.downvotes = [];
    const alreadyDownvoted = answer.downvotes.some(u => u.user.toString() === req.user.id);
    if (alreadyDownvoted) {
      // Toggle off
      answer.downvotes = answer.downvotes.filter(u => u.user.toString() !== req.user.id);
    } else {
      // Remove upvote if present, then add downvote
      answer.upvotes = answer.upvotes.filter(u => u.user.toString() !== req.user.id);
      answer.downvotes.push({ user: req.user.id });
    }
    await doubt.save();

    const io = getIO();
    if (io) io.emit('vote_update', { doubtId: req.params.doubtId });

    res.json({ upvotes: answer.upvotes, downvotes: answer.downvotes });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};
