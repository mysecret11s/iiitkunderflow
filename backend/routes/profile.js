const express = require('express');
const router = express.Router();
const { getProfile, createOrUpdateProfile, getProfileStats, getPublicProfile, updateUserDetails } = require('../controllers/profileController');
const auth = require('../middleware/auth');

router.get('/user/:userId', getPublicProfile);
router.put('/user', auth, updateUserDetails);
router.get('/me', auth, getProfile);
router.get('/stats', auth, getProfileStats);
router.post('/', auth, createOrUpdateProfile);

module.exports = router;
