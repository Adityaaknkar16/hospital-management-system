const express = require('express');
const router = express.Router();
const { login, registerPatient, getMe, updateProfile } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.post('/login', login);
router.post('/register-patient', registerPatient);
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);

module.exports = router;
