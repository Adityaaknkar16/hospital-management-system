const PatientType = require('../models/PatientType');
const Patient = require('../models/Patient');
const Invoice = require('../models/Invoice');
const ServiceCategory = require('../models/ServiceCategory');
const ServicePrice = require('../models/ServicePrice');
const ServicePackageItem = require('../models/ServicePackageItem');
const { getPriceMatrix } = require('../services/priceListService');

const PATIENT_TYPE_KINDS = {
  general: 'General / Walk-in',
  panel: 'Panel / Corporate',
  charity: 'Charity / Welfare',
  online: 'Online Portal',
  staff: 'Hospital Staff',
};

const SERVICE_KINDS = {
  consultation: 'Consultation',
  procedure: 'Procedure',
  lab: 'Laboratory',
  radiology: 'Radiology',
  dialysis: 'Dialysis',
  ot: 'Operation theatre',
  room: 'Room and ward',
  package: 'Package',
  pharmacy: 'Pharmacy',
  donation: 'Donation',
  misc: 'Miscellaneous',
};

exports.getTypes = async (req, res) => {
  try {
    const [types, patients] = await Promise.all([
      PatientType.find().sort({ name: 1 }).lean(),
      Patient.find().select('patient_type patient_type_id').lean(),
    ]);

    const counts = {};
    for (const p of patients) {
      const k = p.patient_type_id ? String(p.patient_type_id) : p.patient_type || '';
      counts[k] = (counts[k] || 0) + 1;
    }

    res.json({ success: true, kinds: PATIENT_TYPE_KINDS, counts, data: types });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createType = async (req, res) => {
  try {
    const { name, kind = 'general', company = '', active = true } = req.body;
    const type = await PatientType.create({ name, kind, company, active: Boolean(active) });
    res.status(201).json({ success: true, message: `Patient type ${type.name} added`, data: type });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateType = async (req, res) => {
  try {
    const type = await PatientType.findByIdAndUpdate(
      req.params.id,
      {
        name: req.body.name,
        kind: req.body.kind,
        company: req.body.company ?? '',
        active: req.body.active !== undefined ? Boolean(req.body.active) : true,
      },
      { new: true, runValidators: true }
    );
    if (!type) return res.status(404).json({ success: false, message: 'Patient type not found' });
    res.json({ success: true, message: `Saved ${type.name}`, data: type });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteType = async (req, res) => {
  try {
    const type = await PatientType.findById(req.params.id);
    if (!type) return res.status(404).json({ success: false, message: 'Patient type not found' });

    const [usedByPatient, usedByInvoice] = await Promise.all([
      Patient.exists({ $or: [{ patient_type_id: type._id }, { patient_type: type.name }] }),
      Invoice.exists({ patient_type_id: type._id }),
    ]);

    if (usedByPatient || usedByInvoice) {
      type.active = false;
      await type.save();
      return res.json({
        success: true,
        message: `${type.name} is in use, so it was switched off instead of deleted.`,
        data: type,
      });
    }

    await ServicePrice.deleteMany({ patient_type: type._id });
    await PatientType.findByIdAndDelete(type._id);
    res.json({ success: true, message: `Deleted ${type.name}` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getPriceList = async (req, res) => {
  try {
    const { type, q = '', department = '' } = req.query;
    const types = await PatientType.find().sort({ name: 1 }).lean();
    const selectedTypeId = type || (types.find((t) => t.is_default)?._id || types[0]?._id || null);

    const svcFilter = {};
    if (q.trim()) svcFilter.category = new RegExp(q.trim(), 'i');
    if (department) svcFilter.department = department;

    const [services, allServices, prices, matrix] = await Promise.all([
      ServiceCategory.find(svcFilter).sort({ category: 1 }).lean(),
      ServiceCategory.find().select('department').lean(),
      selectedTypeId ? ServicePrice.find({ patient_type: selectedTypeId }).lean() : Promise.resolve([]),
      getPriceMatrix(),
    ]);

    const priceMap = {};
    for (const p of prices) {
      priceMap[String(p.service)] = { opd_price: p.opd_price, ipd_price: p.ipd_price };
    }

    const departments = [...new Set(allServices.map((s) => s.department).filter(Boolean))].sort();

    res.json({
      success: true,
      data: {
        types,
        typeId: selectedTypeId ? String(selectedTypeId) : '',
        services,
        prices: priceMap,
        matrix,
        departments,
        serviceKinds: SERVICE_KINDS,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.savePrices = async (req, res) => {
  try {
    const { type, rows } = req.body;
    if (!type || !Array.isArray(rows)) {
      return res.status(400).json({ success: false, message: 'Patient type and price rows are required' });
    }

    for (const row of rows) {
      const opd = row.opd_price === '' || row.opd_price === null || row.opd_price === undefined ? null : Math.round(Number(row.opd_price) * 100) / 100;
      const ipd = row.ipd_price === '' || row.ipd_price === null || row.ipd_price === undefined ? null : Math.round(Number(row.ipd_price) * 100) / 100;

      if (opd === null && ipd === null) {
        await ServicePrice.deleteOne({ service: row.service, patient_type: type });
      } else {
        await ServicePrice.findOneAndUpdate(
          { service: row.service, patient_type: type },
          { opd_price: opd, ipd_price: ipd },
          { upsert: true, new: true }
        );
      }
    }

    res.json({ success: true, message: 'Price list saved' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.copyPrices = async (req, res) => {
  try {
    const { from, to } = req.body;
    if (!from || !to || from === to) {
      return res.status(400).json({ success: false, message: 'Choose two distinct patient types' });
    }

    await ServicePrice.deleteMany({ patient_type: to });
    const rows = await ServicePrice.find({ patient_type: from }).lean();
    if (rows.length > 0) {
      await ServicePrice.insertMany(
        rows.map((r) => ({
          service: r.service,
          patient_type: to,
          opd_price: r.opd_price,
          ipd_price: r.ipd_price,
        }))
      );
    }

    res.json({ success: true, message: `Copied ${rows.length} price(s)` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.adjustPrices = async (req, res) => {
  try {
    const { type, percent, setting = 'both' } = req.body;
    const pct = Number(percent);
    if (!type || Number.isNaN(pct) || pct < -90 || pct > 500) {
      return res.status(400).json({ success: false, message: 'Provide a valid percentage (-90 to 500)' });
    }

    const factor = 1 + pct / 100;
    const settings = setting === 'both' ? ['opd', 'ipd'] : [setting];
    const services = await ServiceCategory.find().lean();

    for (const svc of services) {
      let row = await ServicePrice.findOne({ service: svc._id, patient_type: type });
      if (!row) {
        row = new ServicePrice({ service: svc._id, patient_type: type });
      }
      for (const s of settings) {
        const key = `${s}_price`;
        const base = row[key] !== null && row[key] !== undefined ? Number(row[key]) : Number(svc.c_price);
        row[key] = Math.max(0, Math.round(base * factor * 100) / 100);
      }
      await row.save();
    }

    res.json({ success: true, message: `Prices adjusted by ${pct}%` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.resetPrices = async (req, res) => {
  try {
    const { type, setting = 'both' } = req.body;
    if (!type) return res.status(400).json({ success: false, message: 'Patient type is required' });

    if (setting === 'both') {
      await ServicePrice.deleteMany({ patient_type: type });
    } else {
      const field = `${setting}_price`;
      await ServicePrice.updateMany({ patient_type: type }, { $set: { [field]: null } });
      await ServicePrice.deleteMany({ patient_type: type, opd_price: null, ipd_price: null });
    }

    res.json({ success: true, message: `Reset ${setting.toUpperCase()} prices back to list price` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getPackage = async (req, res) => {
  try {
    const pkg = await ServiceCategory.findById(req.params.serviceId).lean();
    if (!pkg) return res.status(404).json({ success: false, message: 'Service package not found' });

    const [items, otherServices] = await Promise.all([
      ServicePackageItem.find({ package_service: pkg._id })
        .populate('component_service', 'category c_price department')
        .lean(),
      ServiceCategory.find({ _id: { $ne: pkg._id } }).select('category c_price department').sort({ category: 1 }).lean(),
    ]);

    const componentValue = items.reduce(
      (sum, it) => sum + (Number(it.component_service?.c_price) || 0) * (Number(it.quantity) || 1),
      0
    );

    res.json({
      success: true,
      data: {
        package: pkg,
        items,
        services: otherServices,
        componentValue: Math.round(componentValue * 100) / 100,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.addPackageItem = async (req, res) => {
  try {
    const pkg = await ServiceCategory.findById(req.params.serviceId);
    if (!pkg) return res.status(404).json({ success: false, message: 'Package service not found' });

    const { component_service, quantity = 1 } = req.body;
    if (!component_service || String(component_service) === String(pkg._id)) {
      return res.status(400).json({ success: false, message: 'Choose a valid component service (cannot contain itself)' });
    }

    if (pkg.service_kind !== 'package') {
      pkg.service_kind = 'package';
      await pkg.save();
    }

    const item = await ServicePackageItem.create({
      package_service: pkg._id,
      component_service,
      quantity: Math.max(1, Number(quantity) || 1),
    });

    res.status(201).json({ success: true, message: 'Added component to package', data: item });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.removePackageItem = async (req, res) => {
  try {
    const item = await ServicePackageItem.findByIdAndDelete(req.params.itemId);
    if (!item) return res.status(404).json({ success: false, message: 'Package item not found' });
    res.json({ success: true, message: 'Removed from package' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

