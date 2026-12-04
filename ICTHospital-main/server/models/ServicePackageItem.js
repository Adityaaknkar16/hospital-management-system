const mongoose = require('mongoose');

const servicePackageItemSchema = new mongoose.Schema(
  {
    package_service: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCategory', required: true },
    component_service: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCategory', required: true },
    quantity: { type: Number, default: 1, min: 1 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ServicePackageItem', servicePackageItemSchema);

