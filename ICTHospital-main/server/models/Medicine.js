const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true },
    category_id: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicineCategory', default: null },
    price: { type: Number, default: 0 },
    s_price: { type: Number, required: true, default: 0 },
    quantity: { type: Number, required: true, default: 0 },
    reorder_level: { type: Number, default: 10, min: 0 },
    batch_number: { type: String, default: '' },
    box: { type: String, default: '' },
    generic: { type: String, default: '' },
    company: { type: String, default: '' },
    effects: { type: String, default: '' },
    e_date: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Medicine', medicineSchema);

