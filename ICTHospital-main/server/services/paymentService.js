const Payment = require('../models/Payment');
const PaymentGateway = require('../models/PaymentGateway');
const { notifyUser, notifyRole } = require('../config/socket');
const { logAuditAction } = require('../middleware/audit');

/**
 * Pluggable Payment Service
 * Reads enabled gateways from PaymentGateway settings and creates Payment records.
 */
class PaymentService {
  /**
   * Process payment transaction (returns created Payment inside optional Mongoose session)
   */
  async processPayment({
    amount,
    purpose,
    reference_id,
    patient_id,
    patient_name = '',
    user_id = null,
    payment_method = 'Mock Gateway',
    gateway_provider = 'mock_hospital_gateway',
    gateway_id = null,
    simulate_failure = false,
    metadata = {},
    req = null,
    session = null,
  }) {
    if (amount < 0) {
      const err = new Error('Payment amount cannot be negative');
      err.statusCode = 400;
      throw err;
    }

    let resolvedProvider = gateway_provider || 'mock_hospital_gateway';
    if (gateway_id) {
      const gw = await PaymentGateway.findById(gateway_id).session(session || null);
      if (!gw) {
        const err = new Error('Selected payment gateway does not exist');
        err.statusCode = 404;
        throw err;
      }
      if (gw.status !== 'enabled') {
        const err = new Error(`Payment gateway "${gw.name}" is currently disabled`);
        err.statusCode = 400;
        throw err;
      }
      resolvedProvider = gw.name;
    } else if (
      gateway_provider &&
      !['mock_hospital_gateway', 'counter', 'Mock Gateway'].includes(gateway_provider)
    ) {
      const gw = await PaymentGateway.findOne({ name: gateway_provider }).session(session || null);
      if (gw && gw.status !== 'enabled') {
        const err = new Error(`Payment gateway "${gw.name}" is currently disabled`);
        err.statusCode = 400;
        throw err;
      }
      if (gw) resolvedProvider = gw.name;
    }

    if (simulate_failure) {
      const err = new Error('Payment authorization failed at gateway. Booking was not confirmed.');
      err.statusCode = 402;
      throw err;
    }

    const txId = `TXN-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    const [payment] = await Payment.create(
      [
        {
          patient: patient_id,
          patient_name,
          user: user_id,
          purpose,
          reference_id: reference_id ? String(reference_id) : null,
          amount,
          currency: 'USD',
          payment_method,
          transaction_id: txId,
          status: 'success',
          gateway_provider: resolvedProvider,
          gateway_response: {
            authorized: true,
            gateway_ref: txId,
            auth_code: Math.floor(100000 + Math.random() * 900000).toString(),
            processed_at: new Date().toISOString(),
          },
          metadata,
          paid_at: new Date(),
        },
      ],
      session ? { session } : undefined
    );

    if (user_id) {
      await notifyUser({
        userId: user_id,
        title: 'Payment Successful',
        message: `Payment of $${amount} for ${purpose.replace('_', ' ')} received. Receipt: ${payment.receipt_number}`,
        type: 'billing',
        link: `/portal/bills`,
      });
    }

    // Alert billing / accounts desk
    await notifyRole({
      role: 'accountant',
      title: 'Online Payment Received',
      message: `$${amount} collected for ${purpose.replace('_', ' ')} (Tx: ${txId})`,
      type: 'billing',
      link: '/invoices',
    });

    if (req) {
      await logAuditAction({
        req,
        action: 'ONLINE_PAYMENT_PROCESSED',
        entity_type: 'Payment',
        entity_id: payment._id,
        details: { amount, purpose, reference_id, txId },
      });
    }

    return payment;
  }

  /**
   * Fetch receipt details
   */
  async getReceipt(receiptNumber) {
    const payment = await Payment.findOne({ receipt_number: receiptNumber })
      .populate('patient', 'name patient_id phone')
      .populate('user', 'firstname lastname email');

    if (!payment) {
      throw new Error('Receipt not found');
    }
    return payment;
  }
}

module.exports = new PaymentService();

