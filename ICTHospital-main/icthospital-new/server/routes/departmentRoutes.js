const express = require('express');
const router = express.Router();
const {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  adoptDepartments,
} = require('../controllers/departmentController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.post('/adopt', checkPermission('department_add'), adoptDepartments);

router.route('/')
  .get(checkPermission('department_view'), getDepartments)
  .post(checkPermission('department_add'), createDepartment);

router.route('/:id')
  .put(checkPermission('department_update'), updateDepartment)
  .delete(checkPermission('department_delete'), deleteDepartment);

module.exports = router;

