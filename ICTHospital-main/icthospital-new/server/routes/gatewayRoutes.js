const express = require('express');
const router = express.Router();
const {
  getGateways,
  createGateway,
  updateGateway,
  enableGateway,
  disableGateway,
  deleteGateway,
} = require('../controllers/gatewayController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.route('/')
  .get(checkPermission('payment_view'), getGateways)
  .post(checkPermission('payment_add'), createGateway);

router.route('/:id')
  .put(checkPermission('payment_update'), updateGateway)
  .delete(checkPermission('payment_delete'), deleteGateway);

router.post('/:id/enable', checkPermission('payment_update'), enableGateway);
router.post('/:id/disable', checkPermission('payment_update'), disableGateway);

module.exports = router;

