const PaymentGateway = require('../models/PaymentGateway');

const SECRETS = ['merchant_key', 'salt', 'APIUsername', 'APIPassword', 'APISignature'];

exports.getGateways = async (req, res) => {
  try {
    const gateways = await PaymentGateway.find().sort({ name: 1 });
    res.json({
      success: true,
      data: gateways.map((g) => g.toSafeJSON()),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createGateway = async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ success: false, message: 'Gateway name is required' });

    const exists = await PaymentGateway.findOne({ name });
    if (exists) return res.status(409).json({ success: false, message: 'A gateway with that name is already configured' });

    const payload = { name, status: 'disabled' };
    for (const key of SECRETS) {
      payload[key] = req.body[key] ? String(req.body[key]) : '';
    }

    const gw = await PaymentGateway.create(payload);
    res.status(201).json({ success: true, message: `${gw.name} added`, data: gw.toSafeJSON() });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateGateway = async (req, res) => {
  try {
    const gw = await PaymentGateway.findById(req.params.id);
    if (!gw) return res.status(404).json({ success: false, message: 'Gateway not found' });

    const name = String(req.body.name || gw.name).trim();
    const clash = await PaymentGateway.findOne({ name, _id: { $ne: gw._id } });
    if (clash) return res.status(409).json({ success: false, message: 'A gateway with that name is already configured' });

    gw.name = name;
    // Leave stored secrets untouched if left blank in edit form
    for (const key of SECRETS) {
      if (req.body[key] && String(req.body[key]).trim() !== '') {
        gw[key] = String(req.body[key]);
      }
    }
    await gw.save();

    res.json({ success: true, message: `${gw.name} updated`, data: gw.toSafeJSON() });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.enableGateway = async (req, res) => {
  try {
    const gw = await PaymentGateway.findById(req.params.id);
    if (!gw) return res.status(404).json({ success: false, message: 'Gateway not found' });

    await PaymentGateway.updateMany({}, { $set: { status: 'disabled' } });
    gw.status = 'enabled';
    await gw.save();

    res.json({ success: true, message: `${gw.name} is now the active gateway`, data: gw.toSafeJSON() });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.disableGateway = async (req, res) => {
  try {
    const gw = await PaymentGateway.findById(req.params.id);
    if (!gw) return res.status(404).json({ success: false, message: 'Gateway not found' });

    gw.status = 'disabled';
    await gw.save();

    res.json({ success: true, message: `${gw.name} disabled`, data: gw.toSafeJSON() });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteGateway = async (req, res) => {
  try {
    const gw = await PaymentGateway.findByIdAndDelete(req.params.id);
    if (!gw) return res.status(404).json({ success: false, message: 'Gateway not found' });
    res.json({ success: true, message: `Removed ${gw.name}` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

