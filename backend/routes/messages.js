const express = require('express');
const router = express.Router();
const { getMessages, getConversations } = require('../controllers/messageController');
const auth = require('../middleware/auth');

router.get('/conversations', auth, getConversations);
router.get('/:partnerId', auth, getMessages);

module.exports = router;