const Club = require('../models/Club');
const User = require('../models/User');

exports.createClub = async (req, res) => {
  const { name, description, motive, category } = req.body;

  try {
    const newClub = new Club({
      name,
      description,
      motive: motive || '',
      category: category || 'other',
      faculty: req.user.id,
    });

    const club = await newClub.save();
    const populated = await Club.findById(club._id)
      .populate('faculty', 'name role department')
      .populate('leader', 'name role')
      .populate('members', 'name role year branch')
      .populate('pendingMembers', 'name role year branch');
    res.json(populated);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getClubs = async (req, res) => {
  try {
    const clubs = await Club.find()
      .populate('faculty', 'name role department')
      .populate('leader', 'name role')
      .populate('members', 'name role year branch')
      .sort({ date: -1 });
    res.json(clubs);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getClubById = async (req, res) => {
  try {
    const club = await Club.findById(req.params.id)
      .populate('faculty', 'name role department')
      .populate('leader', 'name role year branch')
      .populate('members', 'name role year branch')
      .populate('pendingMembers', 'name role year branch')
      .populate('news.postedBy', 'name role')
      .populate('events.createdBy', 'name role');
    if (!club) return res.status(404).json({ msg: 'Club not found' });
    res.json(club);
  } catch (err) {
    console.error(err.message);
    if (err.kind === 'ObjectId') return res.status(404).json({ msg: 'Club not found' });
    res.status(500).send('Server error');
  }
};

exports.getClubStats = async (req, res) => {
  try {
    const count = await Club.countDocuments({ members: req.user.id });
    res.json({ count });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.applyToClub = async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) return res.status(404).json({ msg: 'Club not found' });

    const alreadyMember = club.members.some(m => m.toString() === req.user.id);
    if (alreadyMember) return res.status(400).json({ msg: 'Already a member' });

    const alreadyPending = club.pendingMembers.some(m => m.toString() === req.user.id);
    if (alreadyPending) return res.status(400).json({ msg: 'Application already pending' });

    club.pendingMembers.unshift(req.user.id);
    await club.save();
    res.json({ msg: 'Application submitted. Awaiting approval.' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.acceptMember = async (req, res) => {
  try {
    const club = await Club.findById(req.params.id)
      .populate('members', 'name role year branch')
      .populate('pendingMembers', 'name role year branch');
    if (!club) return res.status(404).json({ msg: 'Club not found' });

    const isFaculty = club.faculty?.toString() === req.user.id;
    const isLeader = club.leader?.toString() === req.user.id;
    if (!isFaculty && !isLeader) {
      return res.status(403).json({ msg: 'Only faculty or club leader can accept members' });
    }

    const userId = req.params.userId;
    const isPending = club.pendingMembers.some(m => m._id.toString() === userId);
    if (!isPending) return res.status(400).json({ msg: 'User is not in pending list' });

    club.pendingMembers = club.pendingMembers.filter(m => m._id.toString() !== userId);
    club.members.push(userId);

    // If no leader yet, first accepted student becomes leader
    if (!club.leader) {
      club.leader = userId;
    }

    await club.save();
    const updated = await Club.findById(req.params.id)
      .populate('faculty', 'name role department')
      .populate('leader', 'name role year branch')
      .populate('members', 'name role year branch')
      .populate('pendingMembers', 'name role year branch');
    res.json(updated);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.rejectMember = async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) return res.status(404).json({ msg: 'Club not found' });

    const isFaculty = club.faculty?.toString() === req.user.id;
    const isLeader = club.leader?.toString() === req.user.id;
    if (!isFaculty && !isLeader) {
      return res.status(403).json({ msg: 'Only faculty or club leader can reject members' });
    }

    club.pendingMembers = club.pendingMembers.filter(m => m.toString() !== req.params.userId);
    await club.save();
    res.json({ msg: 'Member rejected' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.postClubNews = async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) return res.status(404).json({ msg: 'Club not found' });

    const isFaculty = club.faculty?.toString() === req.user.id;
    const isLeader = club.leader?.toString() === req.user.id;
    const isMember = club.members.some(m => m.toString() === req.user.id);
    if (!isFaculty && !isLeader && !isMember) {
      return res.status(403).json({ msg: 'Only club members can post news' });
    }

    const { title, content } = req.body;
    club.news.unshift({ title, content, postedBy: req.user.id });
    await club.save();

    const updated = await Club.findById(req.params.id).populate('news.postedBy', 'name role');
    res.json(updated.news);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.addClubEvent = async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) return res.status(404).json({ msg: 'Club not found' });

    const isFaculty = club.faculty?.toString() === req.user.id;
    const isLeader = club.leader?.toString() === req.user.id;
    if (!isFaculty && !isLeader) {
      return res.status(403).json({ msg: 'Only faculty or club leader can add events' });
    }

    const { title, description, date } = req.body;
    club.events.unshift({ title, description, date, createdBy: req.user.id });
    await club.save();
    res.json(club.events);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.joinClub = async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);

    // Check if the user is already a member
    if (club.members.filter(member => member.toString() === req.user.id).length > 0) {
      return res.status(400).json({ msg: 'User already in this club' });
    }

    club.members.unshift(req.user.id);

    await club.save();

    res.json(club.members);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.addClubTask = async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) return res.status(404).json({ msg: 'Club not found' });

    const isFaculty = club.faculty?.toString() === req.user.id;
    const isLeader = club.leader?.toString() === req.user.id;
    if (!isFaculty && !isLeader) {
      return res.status(403).json({ msg: 'Only faculty or club leader can add tasks' });
    }

    const { title, assignee } = req.body;
    club.tasks.unshift({ title, assignee, status: 'todo' });
    await club.save();
    
    res.json(club.tasks);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.updateClubTask = async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) return res.status(404).json({ msg: 'Club not found' });

    const isFaculty = club.faculty?.toString() === req.user.id;
    const isLeader = club.leader?.toString() === req.user.id;
    if (!isFaculty && !isLeader) {
      return res.status(403).json({ msg: 'Only faculty or club leader can update tasks' });
    }

    const { status } = req.body;
    const task = club.tasks.id(req.params.taskId);
    if (!task) return res.status(404).json({ msg: 'Task not found' });

    task.status = status;
    await club.save();
    
    res.json(club.tasks);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.deleteClubTask = async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) return res.status(404).json({ msg: 'Club not found' });

    const isFaculty = club.faculty?.toString() === req.user.id;
    const isLeader = club.leader?.toString() === req.user.id;
    if (!isFaculty && !isLeader) {
      return res.status(403).json({ msg: 'Only faculty or club leader can delete tasks' });
    }

    club.tasks = club.tasks.filter(t => t._id.toString() !== req.params.taskId);
    await club.save();
    
    res.json(club.tasks);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};
