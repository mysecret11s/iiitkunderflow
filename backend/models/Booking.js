const mongoose = require('mongoose');

const BookingSchema = new mongoose.Schema({
  teacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  slot: {
    type: String,
    required: true,
  },
  bookingDate: {
    type: String, // format YYYY-MM-DD
    required: true,
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled'],
    default: 'pending',
  },
  date: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Booking', BookingSchema);
