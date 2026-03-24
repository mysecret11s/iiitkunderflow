const mongoose = require('mongoose');

const lectureSchema = new mongoose.Schema({
  title: { type: String, required: true },
  concept: { type: String, required: true },
  videoUrl: { type: String, required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: Date, default: Date.now },
  tags: [String]
});

module.exports = mongoose.model('Lecture', lectureSchema);
