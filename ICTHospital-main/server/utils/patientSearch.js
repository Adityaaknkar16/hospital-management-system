const { blindIndex, escapeRegex } = require('./encryption');

/**
 * Builds an $or filter matching Patient records across encrypted fields via HMAC blind indexes
 * and non-sensitive searchable columns (name, patient_id) with escaped regexes.
 */
const buildPatientSearchFilter = (term, extraPlainFields = []) => {
  const clean = String(term || '').trim();
  if (!clean) return {};

  const safeRegex = new RegExp(escapeRegex(clean), 'i');
  const or = [
    { name: safeRegex },
    { patient_id: safeRegex },
  ];

  for (const f of extraPlainFields) {
    or.push({ [f]: safeRegex });
  }

  const cnicHash = blindIndex(clean, 'patient.cnic', 'cnic');
  if (cnicHash) or.push({ cnic_hash: cnicHash });

  const phoneDigits = clean.replace(/\D/g, '');
  if (phoneDigits.length >= 4) {
    const phoneHash = blindIndex(clean, 'patient.phone', 'phone');
    if (phoneHash) {
      or.push({ phone_hash: phoneHash }, { alt_phone_hash: phoneHash });
    }
  }

  if (clean.includes('@')) {
    const emailHash = blindIndex(clean, 'patient.email', 'email');
    if (emailHash) or.push({ email_hash: emailHash });
  }

  const oldMrnHash = blindIndex(clean, 'patient.old_mrn', 'default');
  if (oldMrnHash) or.push({ old_mrn_hash: oldMrnHash });

  // Transitional fallback for any pre-encryption legacy plaintext rows
  or.push({ phone: safeRegex }, { cnic: safeRegex }, { email: safeRegex }, { old_mrn: safeRegex });

  return { $or: or };
};

const buildPatientEmailFilter = (email) => {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return null;
  const emailHash = blindIndex(clean, 'patient.email', 'email');
  return { $or: [{ email_hash: emailHash }, { email: clean }] };
};

const buildPatientCnicFilter = (normalizedCnic, excludeId = null) => {
  const cnicHash = blindIndex(normalizedCnic, 'patient.cnic', 'cnic');
  const q = { $or: [{ cnic_hash: cnicHash }, { cnic: normalizedCnic }] };
  if (excludeId) q._id = { $ne: excludeId };
  return q;
};

const buildPatientPhoneFilter = (phone, excludeId = null) => {
  const trimmed = String(phone || '').trim();
  const phoneHash = blindIndex(trimmed, 'patient.phone', 'phone');
  const q = { $or: [{ phone_hash: phoneHash }, { phone: trimmed }] };
  if (excludeId) q._id = { $ne: excludeId };
  return q;
};

const stripBlindIndexHashes = (data) => {
  if (!data || typeof data !== 'object') return data;
  delete data.phone_hash;
  delete data.alt_phone_hash;
  delete data.email_hash;
  delete data.cnic_hash;
  delete data.old_mrn_hash;
  return data;
};

module.exports = {
  buildPatientSearchFilter,
  buildPatientEmailFilter,
  buildPatientCnicFilter,
  buildPatientPhoneFilter,
  stripBlindIndexHashes,
};
