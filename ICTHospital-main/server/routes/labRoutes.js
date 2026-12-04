const express = require('express');
const router = express.Router();
const {
  getLabOrders,
  getLabOrderById,
  createLabOrder,
  saveResults,
  updateSampleStatus,
  emergencyOverride,
  getReportAccess,
  deleteLabOrder,
  getCatalogue,
  createCatalogueItem,
  updateCatalogueItem,
  deleteCatalogueItem,
} = require('../controllers/labController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.get('/catalogue', checkPermission('lab_test_view'), getCatalogue);
router.post('/catalogue', checkPermission('lab_test_add'), createCatalogueItem);
router.route('/catalogue/:id')
  .put(checkPermission('lab_test_update'), updateCatalogueItem)
  .delete(checkPermission('lab_test_delete'), deleteCatalogueItem);

router.route('/')
  .get(checkPermission('lab_test_view'), getLabOrders)
  .post(checkPermission('lab_test_add'), createLabOrder);

router.post('/:id/results', checkPermission('lab_test_update'), saveResults);
router.post('/:id/sample-status', checkPermission('lab_test_update'), updateSampleStatus);
router.post('/:id/emergency-override', checkPermission('lab_test_update'), emergencyOverride);
router.get('/:id/access', checkPermission('lab_test_view'), getReportAccess);

router.route('/:id')
  .get(checkPermission('lab_test_view'), getLabOrderById)
  .delete(checkPermission('lab_test_delete'), deleteLabOrder);

module.exports = router;
