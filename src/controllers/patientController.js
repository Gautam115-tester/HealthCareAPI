const store = require('../data/store');
const { success, error, paginate } = require('../utils/response');

// ── GET /api/patients ─────────────────────────────────────────
const getAll = (req, res) => {
  let result = [...store.patients];

  // Filtering
  if (req.query.gender)    result = result.filter((p) => p.gender === req.query.gender.toLowerCase());
  if (req.query.status)    result = result.filter((p) => p.status === req.query.status.toLowerCase());
  if (req.query.bloodGroup) result = result.filter((p) => p.bloodGroup === req.query.bloodGroup);
  if (req.query.age) {
    const age = parseInt(req.query.age, 10);
    if (!isNaN(age)) result = result.filter((p) => p.age === age);
  }
  if (req.query.ageMin) result = result.filter((p) => p.age >= parseInt(req.query.ageMin));
  if (req.query.ageMax) result = result.filter((p) => p.age <= parseInt(req.query.ageMax));
  if (req.query.city)  result = result.filter((p) => p.address.city.toLowerCase().includes(req.query.city.toLowerCase()));
  if (req.query.search) {
    const q = req.query.search.toLowerCase();
    result = result.filter(
      (p) =>
        p.firstName.toLowerCase().includes(q) ||
        p.lastName.toLowerCase().includes(q)  ||
        p.email.toLowerCase().includes(q)     ||
        p.phone.includes(q)
    );
  }

  // Sorting
  const sortBy = req.query.sortBy || 'createdAt';
  const order  = req.query.order  === 'asc' ? 1 : -1;
  result.sort((a, b) => {
    if (a[sortBy] < b[sortBy]) return -1 * order;
    if (a[sortBy] > b[sortBy]) return  1 * order;
    return 0;
  });

  // Pagination
  const page  = Math.max(1, parseInt(req.query.page  || 1, 10));
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit || 10, 10)));
  const total = result.length;
  const data  = result.slice((page - 1) * limit, page * limit);

  return success(res, data, 'Patients fetched successfully.', 200, paginate(total, page, limit));
};

// ── GET /api/patients/:id ─────────────────────────────────────
const getById = (req, res) => {
  const patient = store.patients.find((p) => p.id === req.params.id);
  if (!patient) {
    return error(res, 404, 'PATIENT_NOT_FOUND', `No patient found with id: ${req.params.id}`);
  }
  return success(res, patient, 'Patient fetched successfully.');
};

// ── POST /api/patients ────────────────────────────────────────
const create = (req, res) => {
  const {
    firstName, lastName, dateOfBirth, gender, bloodGroup,
    phone, email, address, emergencyContact,
    medicalHistory, allergies, currentMedications, insuranceId,
  } = req.body;

  const emailExists = store.patients.find((p) => p.email === email);
  if (emailExists) {
    return error(res, 409, 'EMAIL_CONFLICT', `A patient with email '${email}' already exists.`);
  }

  const dob   = new Date(dateOfBirth);
  const age   = Math.floor((Date.now() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
  const newId = `pat_${String(store.patients.length + 1).padStart(3, '0')}`;
  const now   = new Date().toISOString();

  const patient = {
    id: newId,
    firstName,
    lastName,
    dateOfBirth,
    age,
    gender,
    bloodGroup,
    phone,
    email,
    address:          address          || {},
    emergencyContact: emergencyContact || {},
    medicalHistory:   medicalHistory   || [],
    allergies:        allergies        || [],
    currentMedications: currentMedications || [],
    insuranceId:      insuranceId      || null,
    status: 'active',
    admittedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  store.patients = [...store.patients, patient];
  return success(res, patient, 'Patient created successfully.', 201);
};

// ── PUT /api/patients/:id ─────────────────────────────────────
const update = (req, res) => {
  const idx = store.patients.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    return error(res, 404, 'PATIENT_NOT_FOUND', `No patient found with id: ${req.params.id}`);
  }

  // Prevent updating id and createdAt
  const { id: _id, createdAt: _c, ...updates } = req.body;

  if (updates.dateOfBirth) {
    const dob = new Date(updates.dateOfBirth);
    updates.age = Math.floor((Date.now() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
  }

  const updated = {
    ...store.patients[idx],
    ...updates,
    id: store.patients[idx].id,
    updatedAt: new Date().toISOString(),
  };

  const arr = [...store.patients];
  arr[idx] = updated;
  store.patients = arr;

  return success(res, updated, 'Patient updated successfully.');
};

// ── PATCH /api/patients/:id ───────────────────────────────────
const patch = (req, res) => {
  const idx = store.patients.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    return error(res, 404, 'PATIENT_NOT_FOUND', `No patient found with id: ${req.params.id}`);
  }

  const { id: _id, createdAt: _c, ...updates } = req.body;

  const updated = {
    ...store.patients[idx],
    ...updates,
    id: store.patients[idx].id,
    updatedAt: new Date().toISOString(),
  };

  const arr = [...store.patients];
  arr[idx] = updated;
  store.patients = arr;

  return success(res, updated, 'Patient partially updated successfully.');
};

// ── DELETE /api/patients/:id ──────────────────────────────────
const remove = (req, res) => {
  const idx = store.patients.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    return error(res, 404, 'PATIENT_NOT_FOUND', `No patient found with id: ${req.params.id}`);
  }

  const deleted = store.patients[idx];
  store.patients = store.patients.filter((p) => p.id !== req.params.id);

  return success(res, { id: deleted.id, name: `${deleted.firstName} ${deleted.lastName}` }, 'Patient deleted successfully.');
};

// ── GET /api/patients/:id/appointments ───────────────────────
const getAppointments = (req, res) => {
  const patient = store.patients.find((p) => p.id === req.params.id);
  if (!patient) {
    return error(res, 404, 'PATIENT_NOT_FOUND', `No patient found with id: ${req.params.id}`);
  }
  const apts = store.appointments.filter((a) => a.patientId === req.params.id);
  return success(res, apts, `Appointments for patient ${patient.firstName} ${patient.lastName}.`);
};

// ── GET /api/patients/:id/records ────────────────────────────
const getMedicalRecords = (req, res) => {
  const patient = store.patients.find((p) => p.id === req.params.id);
  if (!patient) {
    return error(res, 404, 'PATIENT_NOT_FOUND', `No patient found with id: ${req.params.id}`);
  }
  const records = store.medicalRecords.filter((r) => r.patientId === req.params.id);
  return success(res, records, `Medical records for patient ${patient.firstName} ${patient.lastName}.`);
};

module.exports = { getAll, getById, create, update, patch, remove, getAppointments, getMedicalRecords };
