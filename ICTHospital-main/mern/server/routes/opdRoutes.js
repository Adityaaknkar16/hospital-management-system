const express = require('express');
const router = express.Router();
const {
  getQueue,
  walkIn,
  checkIn,
  callIn,
  done,
} = require('../controllers/opdController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.get('/queue', checkPermission('appointment_view'), getQueue);
router.post('/walk-in', checkPermission('appointment_add'), walkIn);
router.post('/:id/check-in', checkPermission('appointment_update'), checkIn);
router.post('/:id/call-in', checkPermission('appointment_update'), callIn);
router.post('/:id/done', checkPermission('appointment_update'), done);

module.exports = router;

