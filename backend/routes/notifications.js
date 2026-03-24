const express = require('express');
const router = express.Router();
const { getNotifications, markAsRead, markAllRead, clearAllNotifications } = require('../controllers/notificationController');
const auth = require('../middleware/auth');

router.get('/', auth, getNotifications);
router.post('/mark-read', auth, markAllRead);
router.delete('/clear', auth, clearAllNotifications);
router.put('/:id', auth, markAsRead);

module.exports = router;
