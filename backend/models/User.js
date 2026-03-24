const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
  },
  password: {
    type: String,
    required: true,
  },
  role: {
    type: String,
    enum: ['student', 'teacher', 'faculty'],
    default: 'student',
  },
  year: Number,
  branch: String,
  department: String,
  bio: String,
  avatar: String,
  educationalQualification: String,
  googleScholarId: String,
  expertise: [String],
  officeHours: String,
  courses: [String],
  xp: {
    type: Number,
    default: 0,
  },
  quests: [{
    id: String,
    progress: { type: Number, default: 0 },
    completedDate: String
  }],
});

module.exports = mongoose.model('User', UserSchema);
