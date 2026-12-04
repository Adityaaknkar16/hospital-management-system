const crypto = require('crypto');
const Setting = require('../models/Setting');

const newRoomName = async () => {
  const setting = await Setting.findOne().select('telemedicine_room_prefix').lean();
  const prefix = setting?.telemedicine_room_prefix || 'icthospital';
  return `${prefix}-${crypto.randomBytes(8).toString('hex')}`;
};

const roomUrl = async (videoRoom) => {
  if (!videoRoom) return '';
  const setting = await Setting.findOne().select('telemedicine_base_url').lean();
  const base = (setting?.telemedicine_base_url || 'https://meet.jit.si').replace(/\/+$/, '');
  return `${base}/${encodeURIComponent(videoRoom)}`;
};

module.exports = {
  newRoomName,
  roomUrl,
};

