const AuditLog = require('../models/AuditLog');

/**
 * Explicit helper to log high-importance clinical, financial, and inventory actions.
 * Accepts both snake_case (entity_type, entity_id) and camelCase (entityType, entityId) inputs.
 */
const logAuditAction = async ({
  req = null,
  userId = null,
  action,
  module: mod = 'system',
  entity_type = null,
  entityType = null,
  entity_id = null,
  entityId = null,
  details = {},
}) => {
  try {
    const user = req?.user || null;
    const resolvedUserId = user?._id || userId || null;
    const resolvedEntityType = entity_type || entityType || mod || 'System';
    const resolvedEntityId = entity_id ?? entityId ?? null;
    const ip_address =
      req?.headers?.['x-forwarded-for']?.split(',')[0] ||
      req?.socket?.remoteAddress ||
      req?.ip ||
      '';
    const user_agent = req?.headers?.['user-agent'] || '';

    await AuditLog.create({
      user: resolvedUserId,
      user_name: user ? `${user.firstname || ''} ${user.lastname || ''}`.trim() || user.login : 'System',
      role: user?.group || 'system',
      module: mod,
      action,
      entity_type: resolvedEntityType,
      entity_id: resolvedEntityId ? String(resolvedEntityId) : null,
      details,
      ip_address,
      user_agent,
      timestamp: new Date(),
    });
  } catch (error) {
    console.error('Audit log write error:', error.message);
  }
};

/**
 * Route middleware that logs automatic route access for critical endpoints
 */
const auditMiddleware = (action, entity_type) => {
  return async (req, res, next) => {
    res.on('finish', async () => {
      if (res.statusCode >= 200 && res.statusCode < 400 && req.method !== 'GET') {
        const entity_id = req.params.id || res.locals?.auditEntityId || null;
        await logAuditAction({
          req,
          action,
          entity_type,
          entity_id,
          details: {
            method: req.method,
            path: req.originalUrl,
            params: req.params,
            statusCode: res.statusCode,
          },
        });
      }
    });
    next();
  };
};

module.exports = {
  logAuditAction,
  auditMiddleware,
};
