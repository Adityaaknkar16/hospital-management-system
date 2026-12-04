const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  getPatientProfile,
  searchDoctors,
  getDoctorWaitEstimate,
  bookAppointmentOnline,
  getMyBookings,
  cancelMyBooking,
  getMyPrescriptions,
  getMyLabReports,
  payLabOrder,
} = require('../controllers/patientPortalController');

// Public doctor search & queue preview
router.get('/doctors', searchDoctors);
router.get('/wait-estimate/:doctorId', getDoctorWaitEstimate);

// Protected patient self-service routes
router.use(protect);

router.get('/profile', getPatientProfile);
router.post('/book', bookAppointmentOnline);
router.get('/my-bookings', getMyBookings);
router.put('/my-bookings/:id/cancel', cancelMyBooking);

// Prescriptions & Lab Reports
router.get('/my-prescriptions', getMyPrescriptions);
router.get('/my-lab-reports', getMyLabReports);
router.post('/my-lab-reports/:id/pay', payLabOrder);

module.exports = router;
