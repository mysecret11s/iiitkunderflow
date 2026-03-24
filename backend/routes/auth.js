const express = require('express');
const router = express.Router();
const { registerUser, loginUser, getUsers, getUserById, forgotPassword, resetPassword, updateXP } = require('../controllers/authController');
const auth = require('../middleware/auth');

router.post('/register', registerUser);
router.post('/login', loginUser);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.get('/users', getUsers);
router.get('/users/:id', getUserById);
router.post('/xp', auth, updateXP);

module.exports = router;
