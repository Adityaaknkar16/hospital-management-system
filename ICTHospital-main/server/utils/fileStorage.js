const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ALLOWED_LAB_MIMES = new Map([
  ['application/pdf', '.pdf'],
  ['image/png', '.png'],
  ['image/jpeg', '.jpg'],
  ['image/webp', '.webp'],
]);

const MAX_LAB_FILE_BYTES = parseInt(process.env.MAX_LAB_FILE_BYTES || '', 10) || 5 * 1024 * 1024;
const LOCAL_LAB_DIR = path.resolve(__dirname, '../uploads/lab-reports');

const ensureLocalDir = () => {
  if (!fs.existsSync(LOCAL_LAB_DIR)) {
    fs.mkdirSync(LOCAL_LAB_DIR, { recursive: true });
  }
};

/**
 * Verifies actual file header magic bytes match the declared MIME type
 * so renamed executables or scripts cannot masquerade as PDFs or images.
 */
const validateFileSignature = (buffer, mimeType) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;

  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (mimeType === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
};

const getDriver = () => {
  const d = String(process.env.LAB_UPLOAD_DRIVER || 'local').trim().toLowerCase();
  return d === 's3' ? 's3' : 'local';
};

const getS3Config = () => {
  const endpoint = (process.env.S3_ENDPOINT || '').trim().replace(/\/$/, '');
  const bucket = (process.env.S3_BUCKET || '').trim();
  const region = (process.env.S3_REGION || 'us-east-1').trim();
  const accessKeyId = (process.env.S3_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.S3_SECRET_ACCESS_KEY || '').trim();

  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    throw new Error(
      'S3 storage driver selected (LAB_UPLOAD_DRIVER=s3) but S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, or S3_SECRET_ACCESS_KEY is missing.'
    );
  }
  return { endpoint, bucket, region, accessKeyId, secretAccessKey };
};

const signS3Request = ({ method, url, payloadHash, contentType, cfg }) => {
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const parsed = new URL(url);

  const canonicalHeaders =
    `host:${parsed.host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    method,
    parsed.pathname,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const scope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    scope,
    crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
  ].join('\n');

  const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();
  const kDate = hmac(`AWS4${cfg.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, cfg.region);
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const headers = {
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
    Authorization: `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
  if (contentType) headers['Content-Type'] = contentType;
  return headers;
};

const safeResolveLocalKey = (storageKey) => {
  const safeName = path.basename(String(storageKey || ''));
  const resolved = path.resolve(LOCAL_LAB_DIR, safeName);
  if (!resolved.startsWith(LOCAL_LAB_DIR + path.sep) && resolved !== LOCAL_LAB_DIR) {
    throw new Error('Invalid storage path');
  }
  return { safeName, resolved };
};

const saveLabReportFile = async ({ buffer, mimeType, originalName, orderNumber }) => {
  const ext = ALLOWED_LAB_MIMES.get(mimeType);
  if (!ext) {
    const err = new Error('Unsupported file type. Allowed formats: PDF, PNG, JPG, WEBP.');
    err.statusCode = 400;
    throw err;
  }
  if (!buffer || buffer.length === 0 || buffer.length > MAX_LAB_FILE_BYTES) {
    const err = new Error(`File size must be between 1 byte and ${Math.round(MAX_LAB_FILE_BYTES / (1024 * 1024))} MB.`);
    err.statusCode = 400;
    throw err;
  }
  if (!validateFileSignature(buffer, mimeType)) {
    const err = new Error('File content does not match the declared PDF/image format.');
    err.statusCode = 400;
    throw err;
  }

  const safePrefix = String(orderNumber || 'lab').replace(/[^a-zA-Z0-9_-]/g, '');
  const storageKey = `${safePrefix}-${crypto.randomUUID()}${ext}`;
  const driver = getDriver();

  if (driver === 's3') {
    const cfg = getS3Config();
    const url = `${cfg.endpoint}/${cfg.bucket}/lab-reports/${storageKey}`;
    const payloadHash = crypto.createHash('sha256').update(buffer).digest('hex');
    const headers = signS3Request({ method: 'PUT', url, payloadHash, contentType: mimeType, cfg });
    const res = await fetch(url, { method: 'PUT', headers, body: buffer });
    if (!res.ok) {
      throw new Error(`S3 upload failed with HTTP ${res.status}`);
    }
    return {
      filename: storageKey,
      original_name: path.basename(String(originalName || storageKey)),
      mime_type: mimeType,
      size: buffer.length,
      storage_driver: 's3',
      storage_key: `lab-reports/${storageKey}`,
    };
  }

  ensureLocalDir();
  const { resolved } = safeResolveLocalKey(storageKey);
  await fs.promises.writeFile(resolved, buffer);
  return {
    filename: storageKey,
    original_name: path.basename(String(originalName || storageKey)),
    mime_type: mimeType,
    size: buffer.length,
    storage_driver: 'local',
    storage_key: storageKey,
  };
};

const readLabReportFile = async (reportFile) => {
  if (!reportFile || !reportFile.storage_key) {
    const err = new Error('Uploaded report file not found on this order');
    err.statusCode = 404;
    throw err;
  }

  if (reportFile.storage_driver === 's3') {
    const cfg = getS3Config();
    const key = String(reportFile.storage_key).replace(/^\/+/, '');
    const url = `${cfg.endpoint}/${cfg.bucket}/${key}`;
    const payloadHash = crypto.createHash('sha256').update('').digest('hex');
    const headers = signS3Request({ method: 'GET', url, payloadHash, cfg });
    const res = await fetch(url, { method: 'GET', headers });
    if (!res.ok) {
      const err = new Error('Stored lab report file could not be fetched from S3 storage');
      err.statusCode = 404;
      throw err;
    }
    const arrayBuf = await res.arrayBuffer();
    return Buffer.from(arrayBuf);
  }

  const { resolved } = safeResolveLocalKey(reportFile.storage_key);
  if (!fs.existsSync(resolved)) {
    const err = new Error('Stored lab report file is missing from server storage');
    err.statusCode = 404;
    throw err;
  }
  return fs.promises.readFile(resolved);
};

module.exports = {
  ALLOWED_LAB_MIMES,
  MAX_LAB_FILE_BYTES,
  LOCAL_LAB_DIR,
  validateFileSignature,
  saveLabReportFile,
  readLabReportFile,
};
