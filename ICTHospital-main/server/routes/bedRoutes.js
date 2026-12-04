const express = require('express');
const router = express.Router();
const {
  getBeds,
  createBed,
  updateBed,
  deleteBed,
  getCategories,
  createCategory,
  deleteCategory,
  getAdmissions,
  admitPatient,
  dischargePatient,
} = require('../controllers/bedController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.get('/categories', checkPermission('ward_view'), getCategories);
router.post('/categories', checkPermission('ward_add'), createCategory);
router.delete('/categories/:id', checkPermission('ward_delete'), deleteCategory);

router.route('/')
  .get(checkPermission('bed_view'), getBeds)
  .post(checkPermission('ward_add'), createBed);

router.route('/admissions')
  .get(checkPermission('admission_view'), getAdmissions)
  .post(checkPermission('admission_add'), admitPatient);

router.post('/admissions/:id/discharge', checkPermission('admission_discharge'), dischargePatient);

router.route('/:id')
  .put(checkPermission('ward_update'), updateBed)
  .delete(checkPermission('ward_delete'), deleteBed);

module.exports = router;

