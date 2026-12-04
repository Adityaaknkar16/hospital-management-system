const Medicine = require('../models/Medicine');
const MedicineCategory = require('../models/MedicineCategory');

// @desc    Get medicines list (with low stock alert & search)
// @route   GET /api/medicines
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

// @desc    Get single medicine
// @route   GET /api/medicines/:id
exports.getMedicineById = async (req, res) => {
  try {
    const medicine = await Medicine.findById(req.params.id);
    if (!medicine) return res.status(404).json({ success: false, message: 'Medicine not found' });
    res.json({ success: true, data: medicine });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create medicine
// @route   POST /api/medicines
exports.createMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.create(req.body);
    res.status(201).json({ success: true, message: 'Medicine added to inventory', data: medicine });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update medicine
// @route   PUT /api/medicines/:id
exports.updateMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!medicine) return res.status(404).json({ success: false, message: 'Medicine not found' });
    res.json({ success: true, message: 'Medicine updated', data: medicine });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete medicine
// @route   DELETE /api/medicines/:id
exports.deleteMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.findByIdAndDelete(req.params.id);
    if (!medicine) return res.status(404).json({ success: false, message: 'Medicine not found' });
    res.json({ success: true, message: 'Medicine deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    List medicine categories
// @route   GET /api/medicines/categories/all
exports.getCategories = async (req, res) => {
  try {
    const categories = await MedicineCategory.find().sort({ category: 1 });
    res.json({ success: true, data: categories });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create medicine category
// @route   POST /api/medicines/categories
exports.createCategory = async (req, res) => {
  try {
    const category = await MedicineCategory.create(req.body);
    res.status(201).json({ success: true, message: 'Medicine category created', data: category });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

