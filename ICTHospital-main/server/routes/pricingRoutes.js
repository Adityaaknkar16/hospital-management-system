const express = require('express');
const router = express.Router();
const {
  getTypes,
  createType,
  updateType,
  deleteType,
  getPriceList,
  savePrices,
  copyPrices,
  adjustPrices,
  resetPrices,
  getPackage,
  addPackageItem,
  removePackageItem,
} = require('../controllers/pricingController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.get('/types', checkPermission('service_view'), getTypes);
router.post('/types', checkPermission('service_update'), createType);
router.put('/types/:id', checkPermission('service_update'), updateType);
router.delete('/types/:id', checkPermission('service_delete'), deleteType);

router.get('/', checkPermission('service_view'), getPriceList);
router.post('/', checkPermission('service_update'), savePrices);
router.post('/copy', checkPermission('service_update'), copyPrices);
router.post('/adjust', checkPermission('service_update'), adjustPrices);
router.post('/reset', checkPermission('service_update'), resetPrices);

router.get('/packages/:serviceId', checkPermission('service_view'), getPackage);
router.post('/packages/:serviceId', checkPermission('service_update'), addPackageItem);
router.delete('/packages/items/:itemId', checkPermission('service_update'), removePackageItem);

module.exports = router;

