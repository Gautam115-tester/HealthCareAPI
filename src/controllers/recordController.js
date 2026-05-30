const store = require('../data/store');
const { success, error } = require('../utils/response');

// ── GET /api/records ──────────────────────────────────────────
const getAll = (req, res) => {
  let result = [...store.medicalRecords];

  if (req.query.patientId)  result = result.filter((r) => r.patientId  === req.query.patientId);
  if (req.query.doctorId)   result = result.filter((r) => r.doctorId   === req.query.doctorId);
  if (req.query.recordType) result = result.filter((r) => r.recordType === req.query.recordType);

  return success(res, result, 'Medical records fetched successfully.');
};

// ── GET /api/records/:id ──────────────────────────────────────
const getById = (req, res) => {
  const record = store.medicalRecords.find((r) => r.id === req.params.id);
  if (!record) {
    return error(res, 404, 'RECORD_NOT_FOUND', `No medical record found with id: ${req.params.id}`);
  }
  return success(res, record, 'Medical record fetched successfully.');
};

// ── POST /api/records ─────────────────────────────────────────
const create = (req, res) => {
  const { patientId, doctorId, recordType, title, description, diagnosis, prescription, testResults, followUpDate } = req.body;

  const patient = store.patients.find((p) => p.id === patientId);
  if (!patient) return error(res, 404, 'PATIENT_NOT_FOUND', `Patient '${patientId}' not found.`);

  const doctor = store.doctors.find((d) => d.id === doctorId);
  if (!doctor)  return error(res, 404, 'DOCTOR_NOT_FOUND', `Doctor '${doctorId}' not found.`);

  const now   = new Date().toISOString();
  const newId = `rec_${String(store.medicalRecords.length + 1).padStart(3, '0')}`;

  const record = {
    id: newId,
    patientId,
    appointmentId: req.body.appointmentId || null,
    doctorId,
    doctorName:   doctor.name,
    recordType:   recordType   || 'general',
    title:        title        || '',
    description:  description  || '',
    diagnosis:    diagnosis    || '',
    prescription: prescription || [],
    testResults:  testResults  || {},
    followUpDate: followUpDate || null,
    createdAt: now,
    updatedAt: now,
  };

  store.medicalRecords = [...store.medicalRecords, record];
  return success(res, record, 'Medical record created successfully.', 201);
};

// ── PUT /api/records/:id ──────────────────────────────────────
const update = (req, res) => {
  const idx = store.medicalRecords.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return error(res, 404, 'RECORD_NOT_FOUND', `No medical record found with id: ${req.params.id}`);

  const { id: _id, createdAt: _c, ...updates } = req.body;
  const updated = { ...store.medicalRecords[idx], ...updates, id: store.medicalRecords[idx].id, updatedAt: new Date().toISOString() };
  const arr = [...store.medicalRecords];
  arr[idx] = updated;
  store.medicalRecords = arr;

  return success(res, updated, 'Medical record updated successfully.');
};

// ── DELETE /api/records/:id ───────────────────────────────────
const remove = (req, res) => {
  const idx = store.medicalRecords.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return error(res, 404, 'RECORD_NOT_FOUND', `No medical record found with id: ${req.params.id}`);

  store.medicalRecords = store.medicalRecords.filter((r) => r.id !== req.params.id);
  return success(res, null, 'Medical record deleted successfully.');
};

module.exports = { getAll, getById, create, update, remove };
