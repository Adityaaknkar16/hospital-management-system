process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-for-unit-suite-only-1234567890';
process.env.ENCRYPTION_KEY =
  process.env.ENCRYPTION_KEY || '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

const {
  isEncrypted,
  encryptString,
  decryptString,
  encryptJson,
  decryptJson,
  blindIndex,
  escapeRegex,
} = require('../utils/encryption');
const {
  buildPatientSearchFilter,
  buildPatientCnicFilter,
  buildPatientPhoneFilter,
  buildPatientEmailFilter,
} = require('../utils/patientSearch');

describe('AES-256-GCM Field Encryption & Blind Indexing', () => {
  test('encryptString produces authenticated enc:v1 ciphertext with unique random IV per call', () => {
    const c1 = encryptString('42101-1234567-1');
    const c2 = encryptString('42101-1234567-1');

    expect(isEncrypted(c1)).toBe(true);
    expect(isEncrypted(c2)).toBe(true);
    expect(c1).not.toBe(c2); // Semantic security: fresh 96-bit IV on every encryption
    expect(decryptString(c1)).toBe('42101-1234567-1');
    expect(decryptString(c2)).toBe('42101-1234567-1');
  });

  test('encryptString is idempotent and decryptString handles legacy plaintext cleanly', () => {
    const encrypted = encryptString('secret-merchant-key');
    expect(encryptString(encrypted)).toBe(encrypted);
    expect(decryptString('legacy-plaintext-value')).toBe('legacy-plaintext-value');
    expect(encryptString('')).toBe('');
  });

  test('decryptString rejects tampered ciphertext or wrong authentication tag', () => {
    const encrypted = encryptString('Sensitive Diagnosis: Stage II');
    const parts = encrypted.split('.');
    // Flip first character in tag/ciphertext
    const flipped = parts[2][0] === 'A' ? `B${parts[2].slice(1)}` : `A${parts[2].slice(1)}`;
    const tampered = `${parts[0]}.${parts[1]}.${flipped}`;

    expect(() => decryptString(tampered)).toThrow('Failed to decrypt protected field');
  });

  test('encryptJson and decryptJson roundtrip complex Mixed clinical objects cleanly', () => {
    const exam = { cvs: { normal: false, note: 'Mild murmur' }, chest: { normal: true } };
    const enc = encryptJson(exam);
    expect(isEncrypted(enc)).toBe(true);
    expect(decryptJson(enc)).toEqual(exam);
  });

  test('blindIndex normalizes CNIC, phone, and email deterministically across formats', () => {
    const hCnic1 = blindIndex('42101-1234567-1', 'patient.cnic', 'cnic');
    const hCnic2 = blindIndex('4210112345671', 'patient.cnic', 'cnic');
    expect(hCnic1).toMatch(/^[0-9a-f]{64}$/);
    expect(hCnic1).toBe(hCnic2);

    const hPhone1 = blindIndex('+1 (555) 882-1000', 'patient.phone', 'phone');
    const hPhone2 = blindIndex('15558821000', 'patient.phone', 'phone');
    expect(hPhone1).toBe(hPhone2);

    const hEmail1 = blindIndex('  Patient@Example.COM ', 'patient.email', 'email');
    const hEmail2 = blindIndex('patient@example.com', 'patient.email', 'email');
    expect(hEmail1).toBe(hEmail2);

    // Different contexts yield distinct HMAC digests
    expect(blindIndex('test', 'patient.phone')).not.toBe(blindIndex('test', 'history.title'));
  });

  test('patientSearch helpers emit blind-index filters and escape regex metacharacters', () => {
    const escaped = escapeRegex('a+b(c)?[d]');
    expect(escaped).toBe('a\\+b\\(c\\)\\?\\[d\\]');

    const filter = buildPatientSearchFilter('42101-1234567-1');
    expect(filter.$or.some((c) => c.cnic_hash === blindIndex('42101-1234567-1', 'patient.cnic', 'cnic'))).toBe(true);

    const emailF = buildPatientEmailFilter('Alice@Hospital.com');
    expect(emailF.$or.some((c) => c.email_hash === blindIndex('alice@hospital.com', 'patient.email', 'email'))).toBe(true);

    const cnicF = buildPatientCnicFilter('42101-1234567-1', 'pat_1');
    expect(cnicF._id).toEqual({ $ne: 'pat_1' });

    const phoneF = buildPatientPhoneFilter('0300-1234567');
    expect(phoneF.$or.some((c) => c.phone_hash === blindIndex('03001234567', 'patient.phone', 'phone'))).toBe(true);
  });

  test('User model never serializes password hashes via toJSON/toObject', () => {
    const User = require('../models/User');
    const u = new User({
      firstname: 'Sec',
      lastname: 'Audit',
      login: 'secaudit',
      email: 'sec@hospital.local',
      password: '$2a$10$hashedpasswordvalue',
      group: 'nurse',
    });
    const json = u.toJSON();
    expect(json.password).toBeUndefined();
    expect(json.login).toBe('secaudit');
  });

  test('Global search blocks patient role from enumerating other patients', async () => {
    const searchController = require('../controllers/searchController');
    const req = { user: { group: 'patient', _id: 'u_pat' }, query: { q: 'John' } };
    const res = {
      statusCode: 200,
      payload: null,
      status(c) {
        this.statusCode = c;
        return this;
      },
      json(d) {
        this.payload = d;
        return this;
      },
    };
    await searchController.globalSearch(req, res);
    expect(res.statusCode).toBe(403);
    expect(res.payload.success).toBe(false);
  });
});
