const mongoose = require('mongoose');

const serviceCategorySchema = new mongoose.Schema(
  {
    category: { type: String, required: true, unique: true, trim: true }, // Service Name e.g. "General OPD", "X-Ray Chest"
    description: { type: String, default: '' },
    c_price: { type: Number, required: true, default: 0 }, // Charge price
    type: { type: String, default: 'service' },
    d_commission: { type: Number, default: 0 }, // Doctor commission %
    h_commission: { type: Number, default: 100 }, // Hospital commission %
    department: { type: String, default: '' },
    service_kind: { type: String, default: 'Procedure' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ServiceCategory', serviceCategorySchema);

