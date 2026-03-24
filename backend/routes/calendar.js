const express = require('express');
const router = express.Router();
const { createEvent, getEvents, updateEvent, deleteEvent } = require('../controllers/calendarController');
const auth = require('../middleware/auth');

router.post('/', auth, createEvent);
router.get('/', auth, getEvents);
router.put('/:id', auth, updateEvent);
router.delete('/:id', auth, deleteEvent);

module.exports = router;
