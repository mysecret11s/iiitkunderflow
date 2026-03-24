const Resource = require('../models/Resource');
const multer = require('multer');
const path = require('path');
const User = require('../models/User');
const Notification = require('../models/Notification');

// Multer config
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(__dirname, '../uploads/'));
  },
  filename: function (req, file, cb) {
    cb(null, `${Date.now()}_${file.originalname}`);
  },
});

const upload = multer({ storage: storage });

exports.upload = upload.single('file');

exports.createResource = async (req, res) => {
  const { title, description, category, subject, teacherId } = req.body;
  const fileLink = req.file ? `/uploads/${req.file.filename}` : null;

  if (!fileLink) {
    return res.status(400).json({ msg: 'Please upload a file' });
  }

  try {
    const newResource = new Resource({
      title,
      description,
      category,
      subject,
      fileLink,
      user: req.user.id,
      teacher: teacherId,
      verified: false, // All resources start as unverified
    });

    const resource = await newResource.save();

    // Notify the selected teacher
    if (teacherId) {
      const uploader = await User.findById(req.user.id);
      const notification = new Notification({
        user: teacherId,
        message: `New resource "${title}" uploaded by ${uploader.name} requires your approval.`,
      });
      await notification.save();
    }

    res.json(resource);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getResources = async (req, res) => {
  const { category, subject, search } = req.query;
  const query = { verified: true };

  if (category && category !== 'all') query.category = category;
  if (subject && subject !== 'all') query.subject = subject;
  if (search) {
    query.$or = [
      { title: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } }
    ];
  }

  try {
    const resources = await Resource.find(query).sort({ date: -1 }).populate('user', ['name', 'role']);
    res.json(resources);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getPendingResources = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (user.role !== 'teacher' && user.role !== 'faculty') {
      return res.status(401).json({ msg: 'Not authorized' });
    }

    const resources = await Resource.find({ verified: false, teacher: req.user.id }).sort({ date: -1 }).populate('user', ['name', 'role']);
    res.json(resources);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.verifyResource = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (user.role !== 'teacher' && user.role !== 'faculty') {
      return res.status(401).json({ msg: 'Not authorized' });
    }

    const { approve } = req.body;
    let resource = await Resource.findById(req.params.id);

    if (!resource) {
      return res.status(404).json({ msg: 'Resource not found' });
    }

    if (approve) {
      resource.verified = true;
      await resource.save();
      
      // Notify uploader
      const notification = new Notification({
        user: resource.user,
        message: `Your resource "${resource.title}" has been verified and is now public.`,
      });
      await notification.save();

      res.json(resource);
    } else {
      const uploaderId = resource.user;
      const resourceTitle = resource.title;
      await Resource.findByIdAndDelete(req.params.id);

      // Notify uploader
      const notification = new Notification({
        user: uploaderId,
        message: `Your resource "${resourceTitle}" was rejected and removed.`,
      });
      await notification.save();

      res.json({ msg: 'Resource rejected and deleted' });
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};
