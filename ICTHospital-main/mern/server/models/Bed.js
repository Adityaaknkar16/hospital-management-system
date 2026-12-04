const mongoose = require('mongoose');

const bedSchema = new mongoose.Schema(
  {
    bed_id: { type: String, required: true, unique: true, trim: true }, // e.g. "BED-101"
    number: { type: String, required: true },
    category: { type: String, required: true }, // Category name
    category_id: { type: mongoose.Schema.Types.ObjectId, ref: 'BedCategory', default: null },
    description: { type: String, default: '' },
    status: { type: String, enum: ['available', 'occupied', 'maintenance'], default: 'available' },
    last_a_time: { type: Date, default: null },
    last_d_time: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Bed', bedSchema);

