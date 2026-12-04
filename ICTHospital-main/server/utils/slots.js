const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');

const toMins = (hhmm) => {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return h * 60 + m;
};

const toHHMM = (mins) =>
  `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

/**
 * Shared free clinic slot calculator used by both OPD staff scheduler and Patient Portal.
 */
const computeFreeSlots = async (doctorId, date) => {
  const doctorDoc = await Doctor.findById(doctorId).lean();
  if (!doctorDoc) {
    return { notFound: true, slots: [], message: 'Doctor not found' };
  }

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const targetDate = new Date(`${date}T00:00:00`);
  const weekday = dayNames[targetDate.getDay()];

  const dayWindows = (doctorDoc.weekly_slots || []).filter((s) => s.day === weekday && s.active !== false);
  if (dayWindows.length === 0) {
    return { notFound: false, slots: [], message: `No clinic hours configured for ${weekday}` };
  }

  const blocks = (doctorDoc.blocked_dates || []).filter((b) => b.date === date);
  if (blocks.some((b) => !b.start_time && !b.end_time)) {
    return { notFound: false, slots: [], message: blocks[0].reason || 'Doctor unavailable on this date' };
  }

  const existing = await Appointment.find({
    doctor: doctorId,
    date,
    status: { $ne: 'cancelled' },
  })
    .select('s_time e_time time_slot')
    .lean();

  const slots = [];
  for (const win of dayWindows) {
    const start = toMins(win.start_time);
    const end = toMins(win.end_time);
    const step = Math.max(5, Number(win.slot_duration) || doctorDoc.avg_consultation_mins || 15);

    for (let t = start; t + step <= end; t += step) {
      const s = toHHMM(t);
      const e = toHHMM(t + step);
      const isBlocked = blocks.some(
        (b) => b.start_time && b.end_time && t < toMins(b.end_time) && t + step > toMins(b.start_time)
      );
      const isBooked = existing.some((a) => {
        if (a.s_time && a.e_time) {
          return t < toMins(a.e_time) && t + step > toMins(a.s_time);
        }
        return a.time_slot === `${s} - ${e}`;
      });

      if (!isBlocked && !isBooked) {
        slots.push({ s_time: s, e_time: e, label: `${s} - ${e}` });
      }
    }
  }

  return { notFound: false, slots, message: '' };
};

module.exports = { computeFreeSlots };
