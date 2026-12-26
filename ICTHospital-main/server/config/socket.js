let Server = null;
try {
  Server = require('socket.io').Server;
} catch (e) {
  // socket.io not yet installed in node_modules
}

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { getJwtSecret } = require('./jwt');

let _pushService = null;
const getPushService = () => {
  if (!_pushService) {
    try {
      _pushService = require('../services/pushService');
    } catch (e) {
      _pushService = null;
    }
  }
  return _pushService;
};

let io = null;

const initSocket = (httpServer, corsOptions) => {
  if (!Server) {
    console.log('[Notice] socket.io package is not installed yet. Run "npm install" in server directory to enable live WebSockets.');
    return null;
  }

  try {
    io = new Server(httpServer, {
      cors: corsOptions || {
        origin: process.env.CLIENT_URL || 'http://localhost:5173',
        credentials: true,
      },
    });

    // Socket Authentication Middleware
    io.use(async (socket, next) => {
      try {
        const rawToken =
          socket.handshake.auth?.token ||
          socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '') ||
          socket.handshake.query?.token;

        if (!rawToken) {
          socket.user = null;
          return next();
        }

        const decoded = jwt.verify(rawToken, getJwtSecret());
        const user = await User.findById(decoded.id).select('-password');
        if (!user || !user.active) {
          return next(new Error('User not found or account deactivated'));
        }

        socket.user = {
          _id: String(user._id),
          login: user.login,
          name: `${user.firstname} ${user.lastname}`.trim(),
          group: user.group,
          patient_id: user.patient_id ? String(user.patient_id) : null,
        };

        next();
      } catch (err) {
        console.warn('Socket authentication warning:', err.message);
        socket.user = null;
        next();
      }
    });

    io.on('connection', (socket) => {
      const user = socket.user;
      if (user) {
        socket.join(`user:${user._id}`);
        socket.join(`role:${user.group}`);
        if (user.patient_id) {
          socket.join(`patient:${user.patient_id}`);
        }
      }

      socket.on('join:room', (room) => {
        if (typeof room === 'string' && room.trim()) {
          socket.join(room.trim());
        }
      });

      socket.on('leave:room', (room) => {
        if (typeof room === 'string' && room.trim()) {
          socket.leave(room.trim());
        }
      });

      socket.on('disconnect', () => {});
    });

    console.log('Socket.IO real-time engine initialized.');
    return io;
  } catch (err) {
    console.error('Socket.IO init error:', err.message);
    return null;
  }
};

const getIO = () => io;

const emitToUser = (userId, event, data) => {
  if (!io) return;
  io.to(`user:${String(userId)}`).emit(event, data);
};

const emitToPatient = (patientId, event, data) => {
  if (!io) return;
  io.to(`patient:${String(patientId)}`).emit(event, data);
};

const emitToRole = (role, event, data) => {
  if (!io) return;
  io.to(`role:${role}`).emit(event, data);
};

const emitToRoles = (roles, event, data) => {
  if (!io || !Array.isArray(roles)) return;
  roles.forEach((r) => io.to(`role:${r}`).emit(event, data));
};

const emitToAll = (event, data) => {
  if (!io) return;
  io.emit(event, data);
};

const notifyUser = async ({ userId, title, message, type = 'info', link = '', metadata = {} }) => {
  try {
    const validTypes = ['info', 'warning', 'urgent', 'clinical', 'billing', 'queue', 'admission'];
    const safeType = validTypes.includes(type) ? type : 'info';

    const notif = await Notification.create({
      recipient: userId,
      title,
      message,
      type: safeType,
      link,
      metadata,
    });

    if (io) {
      emitToUser(userId, 'notification:new', {
        _id: notif._id,
        title: notif.title,
        message: notif.message,
        type: notif.type,
        link: notif.link,
        createdAt: notif.createdAt,
        read: notif.read,
      });
    }

    const push = getPushService();
    if (push) {
      push.sendPushToUser(userId, { title, message, link, type: safeType }).catch(() => {});
    }

    return notif;
  } catch (error) {
    console.error('Error emitting user notification:', error.message);
    return null;
  }
};

const notifyRole = async ({ role, excludeUserId = null, title, message, type = 'info', link = '', metadata = {} }) => {
  try {
    const validTypes = ['info', 'warning', 'urgent', 'clinical', 'billing', 'queue', 'admission'];
    const safeType = validTypes.includes(type) ? type : 'info';

    const users = await User.find({ group: role, active: true }).select('_id');
    const excluded = excludeUserId ? String(excludeUserId) : '';
    const targetUsers = (Array.isArray(users) ? users : []).filter((u) => String(u._id) !== excluded);

    if (targetUsers.length > 0) {
      const records = targetUsers.map((u) => ({
        recipient: u._id,
        role: null,
        title,
        message,
        type: safeType,
        link,
        metadata,
      }));
      const inserted = await Notification.insertMany(records, { ordered: false });
      const docs = Array.isArray(inserted) && inserted.length > 0 ? inserted : records;

      if (io) {
        docs.forEach((doc) => {
          emitToUser(doc.recipient, 'notification:new', {
            _id: doc._id,
            title: doc.title,
            message: doc.message,
            type: doc.type,
            link: doc.link,
            metadata: doc.metadata,
            createdAt: doc.createdAt || new Date(),
            read: false,
          });
        });
      }

      const push = getPushService();
      if (push) {
        push.sendPushToUsers(targetUsers.map((u) => u._id), { title, message, link, type: safeType }).catch(() => {});
      }
      return docs;
    }

    if (io) {
      emitToRole(role, 'notification:new', {
        title,
        message,
        type: safeType,
        link,
        role,
        metadata,
        createdAt: new Date(),
      });
    }
    return [];
  } catch (error) {
    console.error(`Error emitting role notification for ${role}:`, error.message);
    return [];
  }
};

module.exports = {
  initSocket,
  getIO,
  emitToUser,
  emitToPatient,
  emitToRole,
  emitToRoles,
  emitToAll,
  notifyUser,
  notifyRole,
};
