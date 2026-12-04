const express = require('express');
const router = express.Router();
const {
  getConsultations,
  saveConsultation,
} = require('../controllers/consultationController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.route('/')
  .get(checkPermission('consultation_view'), getConsultations)
  .post(checkPermission('consultation_add'), saveConsultation);

module.exports = router;

