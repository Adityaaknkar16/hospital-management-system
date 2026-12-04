const express = require('express');
const router = express.Router();
const {
  getLabOrders,
  getLabOrderById,
  createLabOrder,
  saveResults,
  deleteLabOrder,
  getCatalogue,
  createCatalogueItem,
} = require('../controllers/labController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.get('/catalogue', checkPermission('lab_test_view'), getCatalogue);
router.post('/catalogue', checkPermission('lab_test_add'), createCatalogueItem);

router.route('/')
  .get(checkPermission('lab_test_view'), getLabOrders)
  .post(checkPermission('lab_test_add'), createLabOrder);

router.post('/:id/results', checkPermission('lab_test_update'), saveResults);

router.route('/:id')
  .get(checkPermission('lab_test_view'), getLabOrderById)
  .delete(checkPermission('lab_test_delete'), deleteLabOrder);

module.exports = router;

