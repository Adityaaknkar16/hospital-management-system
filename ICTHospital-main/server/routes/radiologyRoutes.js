const express = require('express');
const router = express.Router();
const {
  getRadiologyList,
  getRadiologyOrderById,
  createRadiologyOrder,
  updateFindings,
  billOrder,
  getCatalogue,
  createExam,
  updateExam,
} = require('../controllers/radiologyController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.get('/catalogue', checkPermission('diagnostic_report_view'), getCatalogue);
router.post('/catalogue', checkPermission('diagnostic_report_add'), createExam);
router.put('/catalogue/:id', checkPermission('diagnostic_report_add'), updateExam);

router.route('/')
  .get(checkPermission('diagnostic_report_view'), getRadiologyList)
  .post(checkPermission('diagnostic_report_add'), createRadiologyOrder);

router.get('/:id', checkPermission('diagnostic_report_view'), getRadiologyOrderById);
router.put('/:id', checkPermission('diagnostic_report_add'), updateFindings);
router.post('/:id/bill', checkPermission('payment_add'), billOrder);

module.exports = router;
