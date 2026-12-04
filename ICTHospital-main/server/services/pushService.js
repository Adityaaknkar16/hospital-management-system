const PushSubscription = require('../models/PushSubscription');

let webpush = null;
try {
  webpush = require('web-push');
} catch (e) {
  // web-push optional until npm install completes
}

let vapidConfigured = false;
const ensureVapid = () => {
  if (vapidConfigured) return true;
  if (!webpush) return false;
  const pub = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const priv = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:admin@icthospital.local').trim();
  if (!pub || !priv) return false;
  try {
    webpush.setVapidDetails(subject, pub, priv);
    vapidConfigured = true;
    return true;
  } catch (err) {
    console.warn('[WebPush] Invalid VAPID config:', err.message);
    return false;
  }
};

const getPublicKey = () => (process.env.VAPID_PUBLIC_KEY || '').trim() || null;

const sendPushToUsers = async (userIds, payload) => {
  if (!Array.isArray(userIds) || userIds.length === 0) return { sent: 0, skipped: true };
  if (!ensureVapid()) return { sent: 0, skipped: true };

  try {
    const subs = await PushSubscription.find({
      user: { $in: userIds },
      active: true,
    }).lean();

    if (subs.length === 0) return { sent: 0 };

    const messageStr = JSON.stringify({
      title: payload.title || 'ICTHospital Notification',
      body: payload.message || payload.body || '',
      link: payload.link || '/',
      type: payload.type || 'info',
      tag: payload.tag || `ict-${Date.now()}`,
    });

    let sent = 0;
    const staleIds = [];

    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
            },
            messageStr
          );
          sent += 1;
        } catch (err) {
          if (err && (err.statusCode === 404 || err.statusCode === 410)) {
            staleIds.push(sub._id);
          } else {
            console.warn('[WebPush] Delivery failed:', err?.message || err);
          }
        }
      })
    );

    if (staleIds.length > 0) {
      await PushSubscription.deleteMany({ _id: { $in: staleIds } });
    }
    return { sent };
  } catch (err) {
    console.warn('[WebPush] Dispatch error:', err.message);
    return { sent: 0, error: err.message };
  }
};

const sendPushToUser = async (userId, payload) => {
  if (!userId) return { sent: 0 };
  return sendPushToUsers([userId], payload);
};

module.exports = {
  getPublicKey,
  sendPushToUser,
  sendPushToUsers,
};
