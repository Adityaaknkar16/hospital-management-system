const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true },
    category_id: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicineCategory', default: null },
    price: { type: Number, default: 0 },    // Purchase/Cost price
    s_price: { type: Number, required: true, default: 0 }, // Selling price
    quantity: { type: Number, required: true, default: 0 }, // Current stock quantity
    box: { type: String, default: '' },     // Packaging info
    generic: { type: String, default: '' }, // Generic chemical name
    company: { type: String, default: '' }, // Pharmaceutical manufacturer
    effects: { type: String, default: '' }, // Side effects / notes
    e_date: { type: String, default: '' },  // Expiry date (YYYY-MM-DD)
  },
  { timestamps: true }
);

module.exports = mongoose.model('Medicine', medicineSchema);

