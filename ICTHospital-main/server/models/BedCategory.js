const mongoose = require('mongoose');

const bedCategorySchema = new mongoose.Schema(
  {
    category: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: '' },
    price_per_day: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('BedCategory', bedCategorySchema);

