const MessageTemplate = require('../models/MessageTemplate');
const SmsLog = require('../models/SmsLog');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const { notifyRole } = require('../config/socket');

exports.getTemplates = async (req, res) => {
  try {
    const templates = await MessageTemplate.find().sort({ name: 1 }).lean();
    res.json({ success: true, data: templates });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createTemplate = async (req, res) => {
  try {
    const { name, description, channel = 'sms' } = req.body;
    const exists = await MessageTemplate.findOne({ name: String(name).trim() });
    if (exists) return res.status(409).json({ success: false, message: 'Template title already exists' });

    const template = await MessageTemplate.create({ name: String(name).trim(), description, channel });
    res.status(201).json({ success: true, message: 'Message template created', data: template });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateTemplate = async (req, res) => {
  try {
    const template = await MessageTemplate.findByIdAndUpdate(
      req.params.id,
      { name: req.body.name, description: req.body.description, channel: req.body.channel },
      { new: true }
    );
    if (!template) return res.status(404).json({ success: false, message: 'Template not found' });
    res.json({ success: true, message: 'Template updated', data: template });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteTemplate = async (req, res) => {
  try {
    const deleted = await MessageTemplate.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Template not found' });
    res.json({ success: true, message: 'Template deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.sendMessage = async (req, res) => {
  try {
    const { role = 'patient', channel = 'sms', template_name = '', message, recipient_ids = [] } = req.body;
    if (!message || !String(message).trim()) {
      return res.status(400).json({ success: false, message: 'Message content is required' });
    }

    let targets = [];
    if (role === 'patient') {
      const q = Array.isArray(recipient_ids) && recipient_ids.length > 0 ? { _id: { $in: recipient_ids } } : {};
      targets = await Patient.find(q).select('name phone').limit(200).lean();
    } else if (role === 'doctor') {
      const q = Array.isArray(recipient_ids) && recipient_ids.length > 0 ? { _id: { $in: recipient_ids } } : {};
      targets = await Doctor.find(q).select('name phone').limit(200).lean();
    } else {
      targets = [{ name: `${role} group`, phone: 'in-app' }];
    }

    const logs = targets.map((t) => ({
      recipient_role: role,
      recipient_name: t.name,
      recipient_phone: t.phone || 'N/A',
      channel,
      template_name,
      message,
      status: 'sent',
      sent_by: req.user?._id || null,
    }));

    if (logs.length > 0) {
      await SmsLog.insertMany(logs);
    }

    await notifyRole({
      role,
      title: template_name || 'Hospital Broadcast',
      message,
      type: 'info',
    });

    res.status(201).json({
      success: true,
      message: `Dispatched ${logs.length} ${channel.toUpperCase()} message(s) to ${role}s`,
      count: logs.length,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getLogs = async (req, res) => {
  try {
    const { from, to } = req.query;
    const filter = {};
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(`${from}T00:00:00`);
      if (to) filter.createdAt.$lte = new Date(`${to}T23:59:59`);
    }

    const logs = await SmsLog.find(filter).sort({ createdAt: -1 }).limit(200).lean();
    res.json({ success: true, count: logs.length, data: logs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteLog = async (req, res) => {
  try {
    const deleted = await SmsLog.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: 'SMS log not found' });
    res.json({ success: true, message: 'Log entry deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

