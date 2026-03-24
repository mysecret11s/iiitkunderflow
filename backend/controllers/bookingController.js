const Booking = require('../models/Booking');
const Notification = require('../models/Notification');

exports.createBooking = async (req, res) => {
  const { teacher, slot, date } = req.body; // Expecting 'date' as YYYY-MM-DD

  try {
    // Check if slot is already taken for this teacher on this date
    const query = { 
      teacher, 
      slot, 
      status: { $in: ['pending', 'confirmed'] } 
    };
    
    // If date is provided, add it to query
    if (date) query.bookingDate = date;

    const existing = await Booking.findOne(query);
    if (existing) {
      return res.status(400).json({ msg: 'This slot is already booked or pending' });
    }

    const newBooking = new Booking({
      teacher,
      slot,
      student: req.user.id,
      bookingDate: date || new Date().toISOString().split('T')[0],
      status: 'pending'
    });

    const booking = await newBooking.save();

    // Notify teacher
    const notification = new Notification({
      user: teacher,
      message: `New booking request from ${req.user.name} for slot ${slot} on ${newBooking.bookingDate}`,
    });
    await notification.save();

    res.json(booking);
  } catch (err) {
    console.error("Booking Error:", err.message);
    res.status(500).json({ msg: 'Server error' });
  }
};

exports.getBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ $or: [{ teacher: req.user.id }, { student: req.user.id }] }).populate('teacher', ['name']).populate('student', ['name']);
    res.json(bookings);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getBookingStats = async (req, res) => {
  try {
    const count = await Booking.countDocuments({ student: req.user.id });
    res.json({ count });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.updateBookingStatus = async (req, res) => {
  const { status } = req.body;

  try {
    const booking = await Booking.findById(req.params.id).populate('student', ['name']).populate('teacher', ['name']);

    if (!booking) {
      return res.status(404).json({ msg: 'Booking not found' });
    }

    // Check user is the teacher
    const teacherId = booking.teacher?._id?.toString() || booking.teacher?.toString();
    if (teacherId !== req.user.id) {
      return res.status(401).json({ msg: 'User not authorized' });
    }

    booking.status = status;
    await booking.save();

    // Notify student
    const notification = new Notification({
      user: booking.student?._id || booking.student,
      message: `Your booking for ${booking.slot} on ${booking.bookingDate} has been ${status}`,
    });
    await notification.save();

    // Auto-create calendar events when booking is confirmed
    if (status === 'confirmed') {
      const CalendarEvent = require('../models/CalendarEvent');
      const [year, month, day] = booking.bookingDate.split('-').map(Number);
      const [hours, minutes] = booking.slot.split(':').map(Number);
      const startDate = new Date(year, month - 1, day, hours, minutes);
      const endDate = new Date(startDate.getTime() + 60 * 60 * 1000); // 1 hour

      const studentId = booking.student?._id || booking.student;
      const teacherIdVal = booking.teacher?._id || booking.teacher;
      const teacherName = booking.teacher?.name || 'Faculty';
      const studentName = booking.student?.name || 'Student';

      // Create event for student
      await CalendarEvent.create({
        title: `Consultation with ${teacherName}`,
        start: startDate,
        end: endDate,
        type: 'booking',
        description: `Confirmed booking - ${booking.slot} slot`,
        user: studentId,
        relatedBooking: booking._id,
      });

      // Create event for teacher
      await CalendarEvent.create({
        title: `Meeting with ${studentName}`,
        start: startDate,
        end: endDate,
        type: 'booking',
        description: `Confirmed booking - ${booking.slot} slot`,
        user: teacherIdVal,
        relatedBooking: booking._id,
      });
    }

    res.json(booking);
  } catch (err) {
    console.error(err.message);
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ msg: 'Booking not found' });
    }
    res.status(500).send('Server error');
  }
};
