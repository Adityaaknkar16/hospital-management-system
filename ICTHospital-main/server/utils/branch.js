const mongoose = require('mongoose');

/**
 * Extracts active branch ObjectId from request header or authenticated user.
 * Keeps branch scoping consistent across controllers.
 */
const resolveBranchId = (req) => {
  const raw = req?.headers?.['x-branch-id'] || req?.query?.branch_id || req?.user?.branch_id || null;
  if (!raw || !mongoose.Types.ObjectId.isValid(String(raw))) {
    return null;
  }
  return new mongoose.Types.ObjectId(String(raw));
};

const applyBranchFilter = (filter, req) => {
  const branchId = resolveBranchId(req);
  if (branchId) {
    filter.$or = [{ branch_id: branchId }, { branch_id: null }];
  }
  return filter;
};

module.exports = { resolveBranchId, applyBranchFilter };
