const Leaderboard = require('../models/Leaderboard');
const Post = require('../models/Post');
const Doubt = require('../models/Doubt');
const User = require('../models/User');

exports.getLeaderboard = async (req, res) => {
  try {
    const { role } = req.query;
    const leaderboard = await Leaderboard.find()
      .populate('user', ['name', 'year', 'branch', 'role', 'department'])
      .sort({ points: -1 });

    let filtered = leaderboard.filter(e => e.user); // exclude deleted users
    if (role) {
      const roles = role === 'teacher' ? ['teacher', 'faculty'] : [role];
      filtered = filtered.filter(e => roles.includes(e.user.role));
    }

    res.json(filtered);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.calculateLeaderboard = async (req, res) => {
  try {
    const users = await User.find().select('_id name');

    for (const user of users) {
      let answerUpvotes = 0;

      // Upvotes received on comments (answers to posts)
      const postsWithComments = await Post.find({ 'comments.user': user._id });
      postsWithComments.forEach(post => {
        post.comments.forEach(comment => {
          if (comment.user.toString() === user._id.toString()) {
            answerUpvotes += comment.upvotes ? comment.upvotes.length : 0;
          }
        });
      });

      // Upvotes received on doubt answers
      const doubtsWithAnswers = await Doubt.find({ 'answers.user': user._id });
      doubtsWithAnswers.forEach(doubt => {
        doubt.answers.forEach(answer => {
          if (answer.user.toString() === user._id.toString()) {
            answerUpvotes += answer.upvotes ? answer.upvotes.length : 0;
          }
        });
      });

      let userLeaderboard = await Leaderboard.findOne({ user: user._id });
      if (!userLeaderboard) {
        userLeaderboard = new Leaderboard({ user: user._id, points: answerUpvotes });
      } else {
        userLeaderboard.points = answerUpvotes;
      }
      await userLeaderboard.save();
    }

    const updatedLeaderboard = await Leaderboard.find()
      .populate('user', ['name', 'year', 'branch', 'role', 'department'])
      .sort({ points: -1 });
    res.json(updatedLeaderboard);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};
