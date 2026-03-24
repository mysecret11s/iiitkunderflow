const Lecture = require('../models/Lecture');
const cloudinary = require('../utils/cloudinary');

exports.uploadLecture = async (req, res) => {
  try {
    const { title, concept, tags } = req.body;
    let videoUrl = '';

    if (req.file) {
      // resource_type: 'video' is crucial for uploading MP4 files to Cloudinary
      const result = await cloudinary.uploader.upload(req.file.path, {
        resource_type: 'video',
        folder: 'iiitk_lectures',
      });
      videoUrl = result.secure_url;
    }

    if (!videoUrl) {
      return res.status(400).json({ msg: 'Video upload failed or no file provided' });
    }

    const newLecture = new Lecture({
      title,
      concept,
      videoUrl,
      tags: tags ? tags.split(',').map(t => t.trim()) : [],
      user: req.user.id
    });

    const savedLecture = await newLecture.save();
    
    // Populate user details before returning
    await savedLecture.populate('user', 'name role');

    res.json(savedLecture);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server Error' });
  }
};

exports.getLectures = async (req, res) => {
  try {
    const { concept } = req.query;
    let query = {};
    if (concept && concept !== 'all') {
      query.concept = concept;
    }

    const lectures = await Lecture.find(query)
      .populate('user', 'name role')
      .sort({ date: -1 });
    res.json(lectures);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server Error' });
  }
};
