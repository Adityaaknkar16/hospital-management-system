const Payment = require('../models/Payment');
const { notifyUser, notifyRole } = require('../config/socket');
const { logAuditAction } = require('../middleware/audit');

/**
 * Pluggable Payment Service - Mock Gateway Provider
 * Can easily be swapped with Stripe / Razorpay / PayPal SDK while keeping
 * the exact same application interface.
 */
class PaymentService {
  /**
   * Process payment transaction
   */
  async processPayment({
    amount,
    purpose,
    reference_id,
    patient_id,
    patient_name = '',
    user_id = null,
    payment_method = 'Mock Gateway',
    metadata = {},
    req = null,
  }) {
    if (amount < 0) {
      throw new Error('Payment amount cannot be negative');
    }

    const txId = `TXN-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    // Simulate instant gateway authorization
    const payment = await Payment.create({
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
      gateway_provider: 'mock_hospital_gateway',
      gateway_response: {
        authorized: true,
        gateway_ref: txId,
        auth_code: Math.floor(100000 + Math.random() * 900000).toString(),
        processed_at: new Date().toISOString(),
      },
      metadata,
      paid_at: new Date(),
    });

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

