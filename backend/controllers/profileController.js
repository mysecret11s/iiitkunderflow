const Profile = require('../models/Profile');
const Post = require('../models/Post');
const Resource = require('../models/Resource');
const Leaderboard = require('../models/Leaderboard');
const User = require('../models/User');
const Doubt = require('../models/Doubt');
const Blog = require('../models/Blog');

exports.getPublicProfile = async (req, res) => {
  try {
    const user = await User.findById(req.params.userId).select('-password');
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }

    // Get doubts posted by user
    const doubtsAsked = await Doubt.countDocuments({ user: req.params.userId });

    // Get doubts answered by user
    // We look for doubts that have at least one answer where user matches
    const doubtsAnsweredDocs = await Doubt.find({ "answers.user": req.params.userId });
    let answersGiven = 0;
    doubtsAnsweredDocs.forEach(d => {
      answersGiven += d.answers.filter(a => a.user.toString() === req.params.userId).length;
    });

    // Get blogs posted
    const blogsPosted = await Blog.countDocuments({ user: req.params.userId });

    res.json({
      user,
      stats: {
        doubtsAsked,
        answersGiven,
        blogsPosted
      }
    });
  } catch (err) {
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ msg: 'User not found' });
    }
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.updateUserDetails = async (req, res) => {
  try {
    const { 
      name, department, year, 
      educationalQualification, googleScholarId 
    } = req.body;

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ msg: 'User not found' });

    if (name) user.name = name;
    if (department) user.department = department;

    if (user.role === 'student' && year) {
      user.year = year;
    }

    if ((user.role === 'teacher' || user.role === 'faculty')) {
      if (educationalQualification) user.educationalQualification = educationalQualification;
      if (googleScholarId) user.googleScholarId = googleScholarId;
    }

    await user.save();
    
    // Return updated user without password
    const updatedUser = await User.findById(req.user.id).select('-password');
    res.json(updatedUser);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getProfileStats = async (req, res) => {
  try {
    const posts = await Post.countDocuments({ user: req.user.id });
    const resources = await Resource.countDocuments({ user: req.user.id });
    const leaderboard = await Leaderboard.findOne({ user: req.user.id });
    
    res.json({
      contributions: posts + resources,
      points: leaderboard ? leaderboard.points : 0
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getProfile = async (req, res) => {
  try {
    const profile = await Profile.findOne({ user: req.user.id }).populate('user', ['name', 'role']);

    if (!profile) {
      return res.status(400).json({ msg: 'There is no profile for this user' });
    }

    res.json(profile);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.createOrUpdateProfile = async (req, res) => {
  const { bio, skills, youtube, twitter, facebook, linkedin, instagram } = req.body;

  // Build profile object
  const profileFields = {};
  profileFields.user = req.user.id;
  if (bio) profileFields.bio = bio;
  if (skills) {
    profileFields.skills = skills.split(',').map(skill => skill.trim());
  }

  // Build social object
  profileFields.social = {};
  if (youtube) profileFields.social.youtube = youtube;
  if (twitter) profileFields.social.twitter = twitter;
  if (facebook) profileFields.social.facebook = facebook;
  if (linkedin) profileFields.social.linkedin = linkedin;
  if (instagram) profileFields.social.instagram = instagram;

  try {
    let profile = await Profile.findOne({ user: req.user.id });

    if (profile) {
      // Update
      profile = await Profile.findOneAndUpdate(
        { user: req.user.id },
        { $set: profileFields },
        { new: true }
      );

      return res.json(profile);
    }

    // Create
    profile = new Profile(profileFields);

    await profile.save();
    res.json(profile);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};
