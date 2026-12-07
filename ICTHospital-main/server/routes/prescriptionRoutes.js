const express = require('express');
const router = express.Router();
const {
  getPrescriptions,
  lookupPrescriptionsEndpoint,
  getPrescriptionById,
  createPrescription,
  updatePrescription,
  deletePrescription,
} = require('../controllers/prescriptionController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.get('/lookup', checkPermission('prescription_view'), lookupPrescriptionsEndpoint);

router.route('/')
  .get(checkPermission('prescription_view'), getPrescriptions)
  .post(checkPermission('prescription_add'), createPrescription);

router.route('/:id')
  .get(checkPermission('prescription_view'), getPrescriptionById)
  .put(checkPermission('prescription_update'), updatePrescription)
  .delete(checkPermission('prescription_delete'), deletePrescription);

module.exports = router;

