const express = require('express');
const router = express.Router();
const { createBooking, getBookings, updateBookingStatus, getBookingStats } = require('../controllers/bookingController');
const auth = require('../middleware/auth');

router.post('/', auth, createBooking);
router.get('/', auth, getBookings);
router.get('/stats', auth, getBookingStats);
router.put('/:id', auth, updateBookingStatus);

module.exports = router;
