const express = require('express');
const router = express.Router();
const {
  getRadiologyList,
  createRadiologyOrder,
  updateFindings,
} = require('../controllers/radiologyController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.route('/')
  .get(checkPermission('diagnostic_report_view'), getRadiologyList)
  .post(checkPermission('diagnostic_report_add'), createRadiologyOrder);

router.put('/:id', checkPermission('diagnostic_report_add'), updateFindings);

module.exports = router;

