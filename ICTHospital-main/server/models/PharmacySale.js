const mongoose = require('mongoose');

const pharmacySaleItemSchema = new mongoose.Schema({
  medicine: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
  medicine_name: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1 },
  unit_price: { type: Number, required: true },
  total_price: { type: Number, required: true },
});

const pharmacySaleSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', default: null },
    patient_name: { type: String, default: 'Walk-in Customer' },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', default: null },
    doctor_name: { type: String, default: '' },
    prescription_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Prescription', default: null, index: true },
    rx_number: { type: String, default: '' },
    admission_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission', default: null, index: true },
    branch_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
    date: { type: String, default: () => new Date().toISOString().split('T')[0] },
    items: [pharmacySaleItemSchema],
    subtotal: { type: Number, required: true, default: 0 },
    discount: { type: Number, default: 0 },
    vat: { type: Number, default: 0 },
    gross_total: { type: Number, required: true, default: 0 },
    amount_received: { type: Number, required: true, default: 0 },
    change_amount: { type: Number, default: 0 },
    payment_mode: { type: String, enum: ['Cash', 'Card', 'Online', 'Insurance'], default: 'Cash' },
    status: { type: String, enum: ['paid', 'part-paid', 'unpaid'], default: 'paid' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PharmacySale', pharmacySaleSchema);

