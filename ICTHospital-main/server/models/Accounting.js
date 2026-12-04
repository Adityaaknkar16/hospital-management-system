const mongoose = require('mongoose');

const sectorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    type: { type: String, enum: ['Income', 'Expense'], required: true },
    description: { type: String, default: '' },
  },
  { timestamps: true }
);

const incomeSchema = new mongoose.Schema(
  {
    sector: { type: String, required: true },
    sector_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Sector', default: null },
    amount: { type: Number, required: true },
    date: { type: String, default: () => new Date().toISOString().split('T')[0] },
    description: { type: String, default: '' },
    received_by: { type: String, default: 'Accountant' },
  },
  { timestamps: true }
);

const expenseSchema = new mongoose.Schema(
  {
    sector: { type: String, required: true },
    sector_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Sector', default: null },
    amount: { type: Number, required: true },
    date: { type: String, default: () => new Date().toISOString().split('T')[0] },
    description: { type: String, default: '' },
    paid_to: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = {
  Sector: mongoose.model('Sector', sectorSchema),
  Income: mongoose.model('Income', incomeSchema),
  Expense: mongoose.model('Expense', expenseSchema),
};

