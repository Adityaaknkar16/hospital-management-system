const mongoose = require('mongoose');

const medicineCategorySchema = new mongoose.Schema(
  {
    category: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('MedicineCategory', medicineCategorySchema);

