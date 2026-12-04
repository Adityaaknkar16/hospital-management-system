const express = require('express');
const router = express.Router();
const {
  getUsers,
  createUser,
  getUserById,
  updateUser,
  deleteUser,
  getPermissionsMatrix,
  updateRolePermissions,
} = require('../controllers/userController');
const { protect, adminOnly } = require('../middleware/auth');

router.use(protect);

router.get('/permissions/matrix', adminOnly, getPermissionsMatrix);
router.post('/permissions/update', adminOnly, updateRolePermissions);

router.route('/')
  .get(adminOnly, getUsers)
  .post(adminOnly, createUser);

router.route('/:id')
  .get(adminOnly, getUserById)
  .put(adminOnly, updateUser)
  .delete(adminOnly, deleteUser);

module.exports = router;

