const RolePermission = require('../models/RolePermission');
const { DEFAULT_ROLE_PERMISSIONS } = require('../config/permissions');

const checkPermission = (requiredPermission) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, message: 'Authentication required' });
      }

      // Admin has full universal rights
      if (req.user.group === 'admin') {
        return next();
      }

      // Check in DB role permission assignments first
      const roleDoc = await RolePermission.findOne({ role: req.user.group });
      let permissions = roleDoc ? roleDoc.permissions : [];

      // Fallback to default role permissions
      if (!permissions || permissions.length === 0) {
        permissions = DEFAULT_ROLE_PERMISSIONS[req.user.group] || [];
      }

      const formattedRequired = requiredPermission.toLowerCase().replace(/ /g, '_');
      const hasPerm = permissions.some(
        p => p.toLowerCase().replace(/ /g, '_') === formattedRequired
      );

      if (hasPerm) {
        return next();
      }

      return res.status(403).json({
        success: false,
        message: `Forbidden: Missing required permission [${requiredPermission}]`,
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  };
};

module.exports = checkPermission;

