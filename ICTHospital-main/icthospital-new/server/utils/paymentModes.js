/**
 * Payment mode bucketing and write-off detection (mirrors Laravel App\Support\PaymentModes).
 * Write-offs settle invoices without counting as collected cash.
 */

const MODES = ['Cash', 'Bank transfer', 'Card', 'Cheque', 'Online', 'Insurance'];
const WRITE_OFF = 'Write-off';

const isWriteOff = (method) => String(method || '').trim().toLowerCase() === WRITE_OFF.toLowerCase();

const bucket = (method) => {
  const m = String(method || '').trim().toLowerCase();
  if (!m || m === 'cash') return 'cash';
  if (m.includes('bank') || m.includes('transfer')) return 'bank_transfer';
  if (m.includes('card') || m.includes('pos')) return 'card';
  if (m.includes('cheque') || m.includes('check')) return 'cheque';
  return 'other';
};

const totalsByMode = (payments = []) => {
  const t = {
    cash: 0,
    bank_transfer: 0,
    card: 0,
    cheque: 0,
    other: 0,
    write_off: 0,
    count: 0,
  };

  for (const p of payments) {
    const amt = Number(p.amount) || 0;
    const mode = p.payment_mode || p.method || 'Cash';
    if (isWriteOff(mode)) {
      t.write_off += amt;
      continue;
    }
    t[bucket(mode)] += amt;
    t.count += 1;
  }

  for (const k of Object.keys(t)) {
    if (k !== 'count') t[k] = Math.round(t[k] * 100) / 100;
  }
  t.total = Math.round((t.cash + t.bank_transfer + t.card + t.cheque + t.other) * 100) / 100;
  return t;
};

module.exports = {
  MODES,
  WRITE_OFF,
  isWriteOff,
  bucket,
  totalsByMode,
};

