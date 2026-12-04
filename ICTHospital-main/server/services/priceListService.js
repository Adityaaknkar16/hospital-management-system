const ServicePrice = require('../models/ServicePrice');
const ServiceCategory = require('../models/ServiceCategory');

/**
 * Resolves the price of a service for a given patient type and care setting (opd/ipd),
 * falling back to ServiceCategory.c_price.
 */
const priceFor = async (serviceId, patientTypeId = null, setting = 'opd') => {
  const service = typeof serviceId === 'object' && serviceId !== null && serviceId.c_price !== undefined
    ? serviceId
    : await ServiceCategory.findById(serviceId);

  if (!service) return 0;

  const key = setting === 'ipd' ? 'ipd_price' : 'opd_price';
  if (patientTypeId) {
    const row = await ServicePrice.findOne({
      service: service._id,
      patient_type: patientTypeId,
    }).lean();
    if (row && row[key] !== null && row[key] !== undefined) {
      return Math.round(Number(row[key]) * 100) / 100;
    }
  }

  return Math.round((Number(service.c_price) || 0) * 100) / 100;
};

/**
 * Builds price matrix [patientTypeId][opd|ipd][serviceId] => price
 */
const getPriceMatrix = async () => {
  const rows = await ServicePrice.find().lean();
  const matrix = {};

  for (const row of rows) {
    const tId = String(row.patient_type);
    const sId = String(row.service);
    if (!matrix[tId]) matrix[tId] = { opd: {}, ipd: {} };
    if (row.opd_price !== null && row.opd_price !== undefined) {
      matrix[tId].opd[sId] = Number(row.opd_price);
    }
    if (row.ipd_price !== null && row.ipd_price !== undefined) {
      matrix[tId].ipd[sId] = Number(row.ipd_price);
    }
  }

  return matrix;
};

module.exports = {
  priceFor,
  getPriceMatrix,
};

