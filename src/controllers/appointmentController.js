const store = require('../data/store');
const { success, error, paginate } = require('../utils/response');

// ── GET /api/appointments ─────────────────────────────────────
const getAll = (req, res) => {
  let result = [...store.appointments];

  if (req.query.status)       result = result.filter((a) => a.status === req.query.status);
  if (req.query.type)         result = result.filter((a) => a.type   === req.query.type);
  if (req.query.doctorId)     result = result.filter((a) => a.doctorId   === req.query.doctorId);
  if (req.query.patientId)    result = result.filter((a) => a.patientId  === req.query.patientId);
  if (req.query.paymentStatus) result = result.filter((a) => a.paymentStatus === req.query.paymentStatus);
  if (req.query.date)         result = result.filter((a) => a.appointmentDate === req.query.date);
  if (req.query.dateFrom) {
    result = result.filter((a) => a.appointmentDate >= req.query.dateFrom);
  }
  if (req.query.dateTo) {
    result = result.filter((a) => a.appointmentDate <= req.query.dateTo);
  }
  if (req.query.specialization) {
    result = result.filter((a) =>
      a.specialization.toLowerCase().includes(req.query.specialization.toLowerCase())
    );
  }

  // Sorting
  const sortBy = req.query.sortBy || 'appointmentDate';
  const order  = req.query.order  === 'desc' ? -1 : 1;
  result.sort((a, b) => {
    const aVal = `${a[sortBy]} ${a.appointmentTime || ''}`;
    const bVal = `${b[sortBy]} ${b.appointmentTime || ''}`;
    return aVal < bVal ? -1 * order : aVal > bVal ? 1 * order : 0;
  });

  // Pagination
  const page  = Math.max(1, parseInt(req.query.page  || 1, 10));
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit || 10, 10)));
  const total = result.length;
  const data  = result.slice((page - 1) * limit, page * limit);

  return success(res, data, 'Appointments fetched successfully.', 200, paginate(total, page, limit));
};

// ── GET /api/appointments/:id ─────────────────────────────────
const getById = (req, res) => {
  const apt = store.appointments.find((a) => a.id === req.params.id);
  if (!apt) {
    return error(res, 404, 'APPOINTMENT_NOT_FOUND', `No appointment found with id: ${req.params.id}`);
  }

  // Enrich with full patient and doctor info
  const patient = store.patients.find((p) => p.id === apt.patientId);
  const doctor  = store.doctors.find((d) => d.id  === apt.doctorId);

  return success(res, { ...apt, patient: patient || null, doctor: doctor || null }, 'Appointment fetched successfully.');
};

// ── POST /api/appointments ────────────────────────────────────
const create = (req, res) => {
  const { patientId, doctorId, appointmentDate, appointmentTime, type, symptoms, notes, fees } = req.body;

  const patient = store.patients.find((p) => p.id === patientId);
  if (!patient) {
    return error(res, 404, 'PATIENT_NOT_FOUND', `Patient with id '${patientId}' not found.`);
  }

  const doctor = store.doctors.find((d) => d.id === doctorId);
  if (!doctor) {
    return error(res, 404, 'DOCTOR_NOT_FOUND', `Doctor with id '${doctorId}' not found.`);
  }

  if (doctor.status === 'on_leave') {
    return error(res, 409, 'DOCTOR_UNAVAILABLE', `Dr. ${doctor.name} is currently on leave and cannot accept appointments.`);
  }

  // Check for slot conflicts
  const conflict = store.appointments.find(
    (a) =>
      a.doctorId === doctorId &&
      a.appointmentDate === appointmentDate &&
      a.appointmentTime === appointmentTime &&
      !['cancelled', 'completed'].includes(a.status)
  );
  if (conflict) {
    return error(
      res, 409, 'SLOT_CONFLICT',
      `${doctor.name} already has an appointment on ${appointmentDate} at ${appointmentTime}. Please choose a different slot.`
    );
  }

  const newId = `apt_${String(store.appointments.length + 1).padStart(3, '0')}`;
  const now   = new Date().toISOString();

  const apt = {
    id: newId,
    patientId,
    patientName: `${patient.firstName} ${patient.lastName}`,
    doctorId,
    doctorName: doctor.name,
    specialization: doctor.specialization,
    appointmentDate,
    appointmentTime,
    duration: req.body.duration || 30,
    type:    type    || 'consultation',
    status: 'scheduled',
    symptoms: symptoms || '',
    notes:    notes    || '',
    roomNo: req.body.roomNo || null,
    fees:   fees  ?? doctor.consultationFee,
    paymentStatus: 'pending',
    createdAt: now,
    updatedAt: now,
  };

  store.appointments = [...store.appointments, apt];
  return success(res, apt, 'Appointment created successfully.', 201);
};

// ── PUT /api/appointments/:id ─────────────────────────────────
const update = (req, res) => {
  const idx = store.appointments.findIndex((a) => a.id === req.params.id);
  if (idx === -1) {
    return error(res, 404, 'APPOINTMENT_NOT_FOUND', `No appointment found with id: ${req.params.id}`);
  }

  const { id: _id, createdAt: _c, ...updates } = req.body;
  const updated = {
    ...store.appointments[idx],
    ...updates,
    id: store.appointments[idx].id,
    updatedAt: new Date().toISOString(),
  };

  const arr = [...store.appointments];
  arr[idx] = updated;
  store.appointments = arr;

  return success(res, updated, 'Appointment updated successfully.');
};

// ── PATCH /api/appointments/:id/status ───────────────────────
const updateStatus = (req, res) => {
  const { status } = req.body;
  const allowed = ['scheduled', 'confirmed', 'in-progress', 'completed', 'cancelled', 'no-show'];

  if (!status || !allowed.includes(status)) {
    return error(
      res, 400, 'INVALID_STATUS',
      `Status must be one of: ${allowed.join(', ')}`
    );
  }

  const idx = store.appointments.findIndex((a) => a.id === req.params.id);
  if (idx === -1) {
    return error(res, 404, 'APPOINTMENT_NOT_FOUND', `No appointment found with id: ${req.params.id}`);
  }

  const apt = store.appointments[idx];
  if (apt.status === 'completed' && status !== 'completed') {
    return error(res, 409, 'INVALID_TRANSITION', 'A completed appointment cannot be changed back.');
  }

  const updated = { ...apt, status, updatedAt: new Date().toISOString() };
  const arr = [...store.appointments];
  arr[idx] = updated;
  store.appointments = arr;

  return success(res, updated, `Appointment status updated to '${status}'.`);
};

// ── DELETE /api/appointments/:id ──────────────────────────────
const remove = (req, res) => {
  const idx = store.appointments.findIndex((a) => a.id === req.params.id);
  if (idx === -1) {
    return error(res, 404, 'APPOINTMENT_NOT_FOUND', `No appointment found with id: ${req.params.id}`);
  }

  const apt = store.appointments[idx];
  if (apt.status === 'in-progress') {
    return error(res, 409, 'APPOINTMENT_IN_PROGRESS', 'Cannot delete an appointment that is currently in progress.');
  }

  store.appointments = store.appointments.filter((a) => a.id !== req.params.id);
  return success(res, { id: apt.id }, 'Appointment deleted successfully.');
};

module.exports = { getAll, getById, create, update, updateStatus, remove };
