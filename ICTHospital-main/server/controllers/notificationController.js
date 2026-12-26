const Notification = require('../models/Notification');
const PushSubscription = require('../models/PushSubscription');
const { getPublicKey } = require('../services/pushService');

const buildUserNotifFilter = (user) => ({
  $or: [
    { recipient: user._id },
    { recipient: null, role: user.group },
    { recipient: { $exists: false }, role: user.group },
  ],
});

// @desc    Get current user's notifications
// @route   GET /api/notifications
// @access  Private
exports.getMyNotifications = async (req, res) => {
  try {
    const limit = parseInt(req.query.limit, 10) || 30;
    const page = parseInt(req.query.page, 10) || 1;
    const skip = (page - 1) * limit;

    const query = buildUserNotifFilter(req.user);

    const [notifications, total, unread] = await Promise.all([
      Notification.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Notification.countDocuments(query),
      Notification.countDocuments({ ...query, read: false }),
    ]);

    res.json({
      success: true,
      data: notifications,
      unreadCount: unread,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get quick unread count for badge
// @route   GET /api/notifications/unread-count
// @access  Private
exports.getUnreadCount = async (req, res) => {
  try {
    const unread = await Notification.countDocuments({
      ...buildUserNotifFilter(req.user),
      read: false,
    });
    res.json({ success: true, unreadCount: unread });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Mark specific notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private
exports.markAsRead = async (req, res) => {
  try {
    const notif = await Notification.findOneAndUpdate(
      {
        _id: req.params.id,
        ...buildUserNotifFilter(req.user),
      },
      { read: true, read_at: new Date() },
      { new: true }
    );

    if (!notif) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    res.json({ success: true, data: notif });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Mark all user's notifications as read
// @route   PUT /api/notifications/read-all
// @access  Private
exports.markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      {
        ...buildUserNotifFilter(req.user),
        read: false,
      },
      { read: true, read_at: new Date() }
    );

    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getVapidPublicKey = async (req, res) => {
  const key = getPublicKey();
  res.json({
    success: true,
    enabled: Boolean(key),
    publicKey: key,
  });
};

exports.subscribePush = async (req, res) => {
  try {
    const { endpoint, keys } = req.body || {};
    if (!endpoint || !keys || !keys.p256dh || !keys.auth) {
      return res.status(400).json({ success: false, message: 'Valid push subscription endpoint and keys are required' });
    }

    const sub = await PushSubscription.findOneAndUpdate(
      { user: req.user._id, endpoint: String(endpoint).trim() },
      {
        user: req.user._id,
        endpoint: String(endpoint).trim(),
        keys: { p256dh: String(keys.p256dh), auth: String(keys.auth) },
        user_agent: req.headers['user-agent'] || '',
        active: true,
      },
      { upsert: true, new: true }
    );

    res.status(201).json({ success: true, message: 'Push subscription registered', data: { _id: sub._id } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.unsubscribePush = async (req, res) => {
  try {
    const { endpoint } = req.body || {};
    if (endpoint) {
      await PushSubscription.deleteMany({ user: req.user._id, endpoint: String(endpoint).trim() });
    } else {
      await PushSubscription.deleteMany({ user: req.user._id });
    }
    res.json({ success: true, message: 'Push subscription removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

