const store = require('../data/store');
const { success, error } = require('../utils/response');

// ── GET /api/doctors ──────────────────────────────────────────
const getAll = (req, res) => {
  let result = [...store.doctors];

  if (req.query.specialization) {
    result = result.filter((d) =>
      d.specialization.toLowerCase().includes(req.query.specialization.toLowerCase())
    );
  }
  if (req.query.status) {
    result = result.filter((d) => d.status === req.query.status);
  }
  if (req.query.availableDay) {
    result = result.filter((d) =>
      d.availableDays.map((day) => day.toLowerCase()).includes(req.query.availableDay.toLowerCase())
    );
  }

  return success(res, result, 'Doctors fetched successfully.');
};

// ── GET /api/doctors/:id ──────────────────────────────────────
const getById = (req, res) => {
  const doctor = store.doctors.find((d) => d.id === req.params.id);
  if (!doctor) {
    return error(res, 404, 'DOCTOR_NOT_FOUND', `No doctor found with id: ${req.params.id}`);
  }
  return success(res, doctor, 'Doctor fetched successfully.');
};

// ── GET /api/doctors/:id/appointments ────────────────────────
const getAppointments = (req, res) => {
  const doctor = store.doctors.find((d) => d.id === req.params.id);
  if (!doctor) {
    return error(res, 404, 'DOCTOR_NOT_FOUND', `No doctor found with id: ${req.params.id}`);
  }

  let apts = store.appointments.filter((a) => a.doctorId === req.params.id);
  if (req.query.date)   apts = apts.filter((a) => a.appointmentDate === req.query.date);
  if (req.query.status) apts = apts.filter((a) => a.status === req.query.status);

  return success(res, apts, `Appointments for ${doctor.name}.`);
};

module.exports = { getAll, getById, getAppointments };
