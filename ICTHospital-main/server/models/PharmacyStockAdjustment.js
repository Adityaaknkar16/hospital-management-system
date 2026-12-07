const mongoose = require('mongoose');

const pharmacyStockAdjustmentSchema = new mongoose.Schema(
  {
    medicine: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true, index: true },
    medicine_name: { type: String, required: true },
    type: {
      type: String,
      enum: ['return', 'correction', 'restock'],
      required: true,
    },
    quantity_delta: { type: Number, required: true },
    previous_quantity: { type: Number, required: true },
    new_quantity: { type: Number, required: true },
    reason: { type: String, required: true, trim: true },
    reference_sale: { type: mongoose.Schema.Types.ObjectId, ref: 'PharmacySale', default: null },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', default: null },
    adjusted_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    adjusted_by_name: { type: String, default: '' },
    branch_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PharmacyStockAdjustment', pharmacyStockAdjustmentSchema);
