const express = require('express');
const router = express.Router();
const {
  getDoctors,
  getDoctorById,
  createDoctor,
  updateDoctor,
  deleteDoctor,
  getDepartments,
  createDepartment,
  updateSchedule,
  addBlockedDate,
  removeBlockedDate,
} = require('../controllers/doctorController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.get('/departments/all', checkPermission('department_view'), getDepartments);
router.post('/departments', checkPermission('department_add'), createDepartment);

router.route('/')
  .get(checkPermission('doctor_view'), getDoctors)
  .post(checkPermission('doctor_add'), createDoctor);

router.put('/:id/schedule', checkPermission('doctor_schedule'), updateSchedule);
router.post('/:id/blocks', checkPermission('doctor_schedule'), addBlockedDate);
router.delete('/:id/blocks/:blockId', checkPermission('doctor_schedule'), removeBlockedDate);

router.route('/:id')
  .get(checkPermission('doctor_view'), getDoctorById)
  .put(checkPermission('doctor_update'), updateDoctor)
  .delete(checkPermission('doctor_delete'), deleteDoctor);

module.exports = router;

