const express = require('express');
const router = express.Router();
const { createResource, getResources, upload, getPendingResources, verifyResource } = require('../controllers/resourceController');
const auth = require('../middleware/auth');

router.post('/', [auth, upload], createResource);
router.get('/', getResources);
router.get('/pending', auth, getPendingResources);
router.post('/verify/:id', auth, verifyResource);

module.exports = router;
