const express = require('express');
const router = express.Router();
const {
  getOccupancyReport,
  getDebtorsReport,
  getDrugUsageReport,
  getLabReport,
} = require('../controllers/reportController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.get('/occupancy', checkPermission('bed_view'), getOccupancyReport);
router.get('/debtors', checkPermission('view_payment_reports'), getDebtorsReport);
router.get('/drug-usage', checkPermission('view_pharmacy_reports'), getDrugUsageReport);
router.get('/lab', checkPermission('lab_test_view'), getLabReport);

module.exports = router;

