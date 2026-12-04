const express = require('express');
const router = express.Router();
const {
  getQueue,
  walkIn,
  checkIn,
  callIn,
  callNext,
  skipPatient,
  markNoShow,
  setPriority,
  done,
  awaitingReports,
  getHistory,
  getVisitFees,
  storeVisitFee,
  destroyVisitFee,
  billVisit,
  getFreeSlots,
  createVideoRoom,
} = require('../controllers/opdController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.get('/queue', checkPermission('appointment_view'), getQueue);
router.get('/history', checkPermission('appointment_view'), getHistory);
router.get('/free-slots', checkPermission('appointment_view'), getFreeSlots);
router.get('/visit-fees', checkPermission('service_view'), getVisitFees);
router.post('/visit-fees', checkPermission('service_update'), storeVisitFee);
router.delete('/visit-fees/:id', checkPermission('service_update'), destroyVisitFee);

router.post('/walk-in', checkPermission('appointment_add'), walkIn);
router.post('/call-next', checkPermission('appointment_update'), callNext);
router.post('/:id/check-in', checkPermission('appointment_update'), checkIn);
router.post('/:id/call-in', checkPermission('appointment_update'), callIn);
router.post('/:id/skip', checkPermission('appointment_update'), skipPatient);
router.post('/:id/no-show', checkPermission('appointment_update'), markNoShow);
router.post('/:id/priority', checkPermission('appointment_update'), setPriority);
router.post('/:id/awaiting-reports', checkPermission('opd_awaiting_reports'), awaitingReports);
router.post('/:id/done', checkPermission('appointment_update'), done);
router.post('/:id/bill', checkPermission('payment_add'), billVisit);
router.post('/:id/video', checkPermission('appointment_update'), createVideoRoom);

module.exports = router;
