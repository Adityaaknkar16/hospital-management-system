const express = require('express');
const router = express.Router();
const {
  getAppointments,
  getAppointmentById,
  createAppointment,
  updateAppointment,
  cancelAppointment,
} = require('../controllers/appointmentController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.route('/')
  .get(checkPermission('appointment_view'), getAppointments)
  .post(checkPermission('appointment_add'), createAppointment);

router.route('/:id')
  .get(checkPermission('appointment_view'), getAppointmentById)
  .put(checkPermission('appointment_update'), updateAppointment)
  .delete(checkPermission('appointment_cancel'), cancelAppointment);

module.exports = router;

