const mongoose = require('mongoose');

const ClubSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
  },
  description: {
    type: String,
    required: true,
  },
  motive: {
    type: String,
    default: '',
  },
  category: {
    type: String,
    enum: ['tech', 'academic', 'cultural', 'sport', 'social', 'other'],
    default: 'other',
  },
  imageUrl: {
    type: String,
    default: '',
  },
  faculty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  leader: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  members: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  ],
  pendingMembers: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  ],
  events: [
    {
      title: { type: String, required: true },
      description: { type: String },
      date: { type: Date },
      createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      createdAt: { type: Date, default: Date.now },
    },
  ],
  news: [
    {
      title: { type: String, required: true },
      content: { type: String },
      imageUrl: { type: String },
      postedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      date: { type: Date, default: Date.now },
    },
  ],
  tasks: [
    {
      title: { type: String, required: true },
      status: { type: String, enum: ['todo', 'doing', 'done'], default: 'todo' },
      assignee: { type: String },
      createdAt: { type: Date, default: Date.now }
    }
  ],
  date: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Club', ClubSchema);
