const crypto = require('crypto');

let testEphemeralSecret = null;

/**
 * Resolves the JWT signing secret strictly from environment configuration.
 * Never falls back to a static literal checked into source control.
 */
const getJwtSecret = () => {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim()) {
    return process.env.JWT_SECRET.trim();
  }
  if (process.env.NODE_ENV === 'test') {
    if (!testEphemeralSecret) {
      testEphemeralSecret = crypto.randomBytes(48).toString('hex');
    }
    return testEphemeralSecret;
  }
  throw new Error('JWT_SECRET environment variable is required. Set it in server/.env before starting the server.');
};

module.exports = { getJwtSecret };
