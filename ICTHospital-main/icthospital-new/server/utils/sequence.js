/**
 * Collision-safe sequential ID generator for MR numbers, invoice numbers, etc.
 * Derives the next value from the highest existing numeric suffix rather than countDocuments()
 * so deleting a record never causes duplicate key collisions.
 */
const nextSequentialCode = async (Model, field, { prefix = '', startAt = 1000, pad = 0 } = {}) => {
  const docs = await Model.find({ [field]: { $exists: true, $ne: null } })
    .select(field)
    .lean();

  let maxNum = startAt;
  for (const doc of docs) {
    const val = String(doc[field] || '');
    const match = val.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }

  const nextNum = maxNum + 1;
  const formatted = pad > 0 ? String(nextNum).padStart(pad, '0') : String(nextNum);
  return `${prefix}${formatted}`;
};

module.exports = { nextSequentialCode };
