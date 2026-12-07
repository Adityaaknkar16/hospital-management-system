const express = require('express');
const router = express.Router();
const {
  getMedicines,
  getMedicineAlerts,
  adjustMedicineStock,
  getAdjustments,
  getMedicineById,
  createMedicine,
  updateMedicine,
  deleteMedicine,
  getCategories,
  createCategory,
} = require('../controllers/medicineController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.get('/categories/all', checkPermission('medicine_view'), getCategories);
router.post('/categories', checkPermission('medicine_add'), createCategory);
router.get('/alerts', checkPermission('medicine_view'), getMedicineAlerts);
router.get('/adjustments', checkPermission('pharmacy_stock_view'), getAdjustments);

router.route('/')
  .get(checkPermission('medicine_view'), getMedicines)
  .post(checkPermission('medicine_add'), createMedicine);

router.post('/:id/adjust', checkPermission('pharmacy_stock_adjust'), adjustMedicineStock);

router.route('/:id')
  .get(checkPermission('medicine_view'), getMedicineById)
  .put(checkPermission('medicine_update'), updateMedicine)
  .delete(checkPermission('medicine_delete'), deleteMedicine);

module.exports = router;

