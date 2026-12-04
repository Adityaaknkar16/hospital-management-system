const mongoose = require('mongoose');

const serviceCategorySchema = new mongoose.Schema(
  {
    category: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: '' },
    c_price: { type: Number, required: true, default: 0 },
    type: { type: String, default: 'service' },
    d_commission: { type: Number, default: 0 },
    h_commission: { type: Number, default: 100 },
    department: { type: String, default: '' },
    service_kind: {
      type: String,
      enum: [
        'consultation', 'procedure', 'lab', 'radiology', 'dialysis', 'ot',
        'room', 'package', 'pharmacy', 'donation', 'misc',
        'Procedure', 'Consultation', 'Laboratory', 'Radiology', 'Package',
      ],
      default: 'procedure',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ServiceCategory', serviceCategorySchema);
