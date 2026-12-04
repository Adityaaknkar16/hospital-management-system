const Medicine = require('../models/Medicine');
const MedicineCategory = require('../models/MedicineCategory');

exports.getMedicines = async (req, res) => {
  try {
    const { q, category, low_stock } = req.query;
    const filter = {};

    if (q) {
      filter.$or = [
        { name: new RegExp(q, 'i') },
        { generic: new RegExp(q, 'i') },
        { company: new RegExp(q, 'i') },
      ];
    }
    if (category) filter.category = category;
    if (low_stock === 'true') filter.quantity = { $lte: 10 };

    const medicines = await Medicine.find(filter).sort({ name: 1 });
    res.json({ success: true, count: medicines.length, data: medicines });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMedicineById = async (req, res) => {
  try {
    const medicine = await Medicine.findById(req.params.id);
    if (!medicine) return res.status(404).json({ success: false, message: 'Medicine not found' });
    res.json({ success: true, data: medicine });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.create(req.body);
    res.status(201).json({ success: true, message: 'Medicine added to inventory', data: medicine });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!medicine) return res.status(404).json({ success: false, message: 'Medicine not found' });
    res.json({ success: true, message: 'Medicine updated', data: medicine });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.findByIdAndDelete(req.params.id);
    if (!medicine) return res.status(404).json({ success: false, message: 'Medicine not found' });
    res.json({ success: true, message: 'Medicine deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCategories = async (req, res) => {
  try {
    const categories = await MedicineCategory.find().sort({ category: 1 });
    res.json({ success: true, data: categories });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createCategory = async (req, res) => {
  try {
    const category = await MedicineCategory.create(req.body);
    res.status(201).json({ success: true, message: 'Medicine category created', data: category });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

