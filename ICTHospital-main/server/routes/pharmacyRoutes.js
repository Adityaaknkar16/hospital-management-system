const express = require('express');
const router = express.Router();
const {
  getSales,
  getSaleById,
  dispense,
  lookupRxForDispensing,
  getInpatientIssues,
  createInpatientIssue,
} = require('../controllers/pharmacyController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.get('/prescription-lookup', checkPermission('pharmacy_dispense_rx'), lookupRxForDispensing);

router.route('/issues')
  .get(checkPermission('pharmacy_issue_view'), getInpatientIssues)
  .post(checkPermission('pharmacy_inpatient_issue'), createInpatientIssue);

router.route('/')
  .get(checkPermission('pharmacy_stock_view'), getSales)
  .post(checkPermission('pharmacy_sale'), dispense);

router.get('/:id', checkPermission('pharmacy_stock_view'), getSaleById);

module.exports = router;

