const express = require('express');
const router = express.Router();
const {
  getStaffMeta,
  getDepartmentAssignableStaff,
  getStaffList,
  createStaff,
  updateStaff,
  deleteStaff,
} = require('../controllers/staffController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/meta', getStaffMeta);
router.get('/department-assignable', getDepartmentAssignableStaff);
router.route('/:type')
  .get(getStaffList)
  .post(createStaff);

router.route('/:type/:id')
  .put(updateStaff)
  .delete(deleteStaff);

module.exports = router;

