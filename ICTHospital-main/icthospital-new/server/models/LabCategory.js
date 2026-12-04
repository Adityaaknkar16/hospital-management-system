const mongoose = require('mongoose');

const labCategorySchema = new mongoose.Schema(
  {
    category: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: '' },
    price: { type: Number, default: 0 },
    reference_range: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('LabCategory', labCategorySchema);

