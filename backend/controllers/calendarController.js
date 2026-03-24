const CalendarEvent = require('../models/CalendarEvent');

exports.createEvent = async (req, res) => {
  const { title, start, end, type, description } = req.body;

  try {
    const newEvent = new CalendarEvent({
      title,
      start,
      end: end || start,
      type: type || 'other',
      description: description || '',
      user: req.user.id,
    });

    const event = await newEvent.save();
    res.json(event);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getEvents = async (req, res) => {
  try {
    const events = await CalendarEvent.find({ user: req.user.id }).populate('user', ['name']);
    res.json(events);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.updateEvent = async (req, res) => {
  const { title, start, end, type, description } = req.body;

  try {
    let event = await CalendarEvent.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ msg: 'Event not found' });
    }

    if (event.user.toString() !== req.user.id) {
      return res.status(401).json({ msg: 'User not authorized' });
    }

    const updateFields = {};
    if (title !== undefined) updateFields.title = title;
    if (start !== undefined) updateFields.start = start;
    if (end !== undefined) updateFields.end = end;
    if (type !== undefined) updateFields.type = type;
    if (description !== undefined) updateFields.description = description;

    event = await CalendarEvent.findByIdAndUpdate(
      req.params.id,
      { $set: updateFields },
      { new: true }
    );

    res.json(event);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.deleteEvent = async (req, res) => {
  try {
    let event = await CalendarEvent.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ msg: 'Event not found' });
    }

    if (event.user.toString() !== req.user.id) {
      return res.status(401).json({ msg: 'User not authorized' });
    }

    await CalendarEvent.findByIdAndDelete(req.params.id);

    res.json({ msg: 'Event removed' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};
