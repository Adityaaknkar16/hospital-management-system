const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');
const {
  getPatientProfile,
  getPortalDepartments,
  getPaymentOptions,
  searchDoctors,
  getDoctorWaitEstimate,
  getPortalFreeSlots,
  bookAppointmentOnline,
  getMyBookings,
  cancelMyBooking,
  getMyPrescriptions,
  getMyLabReports,
  downloadMyLabReportFile,
  payLabOrder,
} = require('../controllers/patientPortalController');

// Public doctor search, departments & queue preview
router.get('/departments', getPortalDepartments);
router.get('/doctors', searchDoctors);
router.get('/wait-estimate/:doctorId', getDoctorWaitEstimate);
router.get('/free-slots/:doctorId', getPortalFreeSlots);

// Protected patient self-service routes
router.use(protect);

router.get('/payment-options', getPaymentOptions);
router.get('/profile', getPatientProfile);
router.post('/book', checkPermission('my_appointments_book'), bookAppointmentOnline);
router.get('/my-bookings', checkPermission('my_appointments_view'), getMyBookings);
router.put('/my-bookings/:id/cancel', checkPermission('my_appointments_book'), cancelMyBooking);

// Prescriptions & Lab Reports
router.get('/my-prescriptions', checkPermission('my_prescriptions_view'), getMyPrescriptions);
router.get('/my-lab-reports', checkPermission('my_lab_reports_view'), getMyLabReports);
router.get('/my-lab-reports/:id/file', checkPermission('my_lab_reports_view'), downloadMyLabReportFile);
router.post('/my-lab-reports/:id/pay', checkPermission('my_bills_view'), payLabOrder);

module.exports = router;
