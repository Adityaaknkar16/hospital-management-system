const express = require('express');
const router = express.Router();
const {
  getHistoryEntries,
  createHistoryEntry,
  updateHistoryEntry,
  deleteHistoryEntry,
} = require('../controllers/historyController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.route('/')
  .get(checkPermission('patient_medical_history'), getHistoryEntries)
  .post(checkPermission('patient_medical_history'), createHistoryEntry);

router.route('/:id')
  .put(checkPermission('patient_medical_history'), updateHistoryEntry)
  .delete(checkPermission('patient_medical_history'), deleteHistoryEntry);

module.exports = router;

