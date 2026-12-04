const express = require('express');
const router = express.Router();
const {
  getPatients,
  getPatientById,
  createPatient,
  updatePatient,
  deletePatient,
  getPatientCard,
  getMedicalHistory,
  addMedicalHistory,
} = require('../controllers/patientController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.route('/')
  .get(checkPermission('patient_view'), getPatients)
  .post(checkPermission('patient_add'), createPatient);

router.get('/:id/card', checkPermission('patient_view'), getPatientCard);
router.route('/:id/history')
  .get(checkPermission('patient_medical_history'), getMedicalHistory)
  .post(checkPermission('patient_medical_history'), addMedicalHistory);

router.route('/:id')
  .get(checkPermission('patient_view'), getPatientById)
  .put(checkPermission('patient_update'), updatePatient)
  .delete(checkPermission('patient_delete'), deletePatient);

module.exports = router;

