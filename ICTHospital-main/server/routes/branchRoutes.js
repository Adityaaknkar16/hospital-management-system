const express = require('express');
const router = express.Router();
const {
  getBranches,
  createBranch,
  updateBranch,
  assignUsers,
  switchBranch,
} = require('../controllers/branchController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.post('/switch', switchBranch);

router.route('/')
  .get(checkPermission('branch_view'), getBranches)
  .post(checkPermission('branch_add'), createBranch);

router.put('/:id', checkPermission('branch_update'), updateBranch);
router.post('/:id/users', checkPermission('branch_update'), assignUsers);

module.exports = router;

