const express = require('express');
const router = express.Router();
const multer = require('multer');
const { uploadLecture, getLectures } = require('../controllers/lectureController');
const auth = require('../middleware/auth');

const upload = multer({ dest: 'uploads/' });

router.post('/', auth, upload.single('video'), uploadLecture);
router.get('/', getLectures);

module.exports = router;
