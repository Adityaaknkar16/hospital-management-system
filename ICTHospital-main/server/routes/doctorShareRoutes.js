const express = require('express');
const router = express.Router();
const {
  getPolicies,
  createPolicy,
  updatePolicy,
  deletePolicy,
  storeRule,
  updateRule,
  deleteRule,
  assignDoctors,
  getReport,
  approveShares,
  payShares,
} = require('../controllers/doctorShareController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.get('/policies', checkPermission('doctor_share_view'), getPolicies);
router.post('/policies', checkPermission('doctor_share_approve'), createPolicy);
router.put('/policies/:id', checkPermission('doctor_share_approve'), updatePolicy);
router.delete('/policies/:id', checkPermission('doctor_share_approve'), deletePolicy);
router.post('/policies/:id/rules', checkPermission('doctor_share_approve'), storeRule);
router.post('/policies/:id/assign', checkPermission('doctor_share_approve'), assignDoctors);

router.put('/rules/:id', checkPermission('doctor_share_approve'), updateRule);
router.delete('/rules/:id', checkPermission('doctor_share_approve'), deleteRule);

router.get('/report', checkPermission('doctor_share_view'), getReport);
router.post('/approve', checkPermission('doctor_share_approve'), approveShares);
router.post('/pay', checkPermission('doctor_share_approve'), payShares);

module.exports = router;

