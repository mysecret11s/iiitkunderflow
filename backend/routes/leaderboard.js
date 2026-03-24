const express = require('express');
const router = express.Router();
const { getLeaderboard, calculateLeaderboard } = require('../controllers/leaderboardController');
const auth = require('../middleware/auth');

router.get('/', getLeaderboard);
router.post('/calculate', auth, calculateLeaderboard);

module.exports = router;
