const store = require('../data/store');
const { success, error } = require('../utils/response');

// ═══════════════════════════════════════════════════════════════
//  HEALTH CHECK
// ═══════════════════════════════════════════════════════════════
const health = (req, res) => {
  return res.status(200).json({
    success: true,
    status: 'UP',
    message: 'HealthAPI server is running.',
    timestamp: new Date().toISOString(),
    uptime: `${Math.floor(process.uptime())}s`,
    environment: 'development',
    version: '1.0.0',
    database: 'in-memory (connected)',
    endpoints: {
      auth:         '/api/auth',
      patients:     '/api/patients',
      appointments: '/api/appointments',
      doctors:      '/api/doctors',
      records:      '/api/records',
      wards:        '/api/wards',
      simulate:     '/api/simulate',
      docs:         '/api/docs',
    },
  });
};

// ═══════════════════════════════════════════════════════════════
//  STATUS CODE SIMULATORS  (AP2 – status code testing)
// ═══════════════════════════════════════════════════════════════
const simulate200 = (req, res) =>
  res.status(200).json({ success: true, statusCode: 200, status: 'OK', message: 'Request was successful.' });

const simulate201 = (req, res) =>
  res.status(201).json({ success: true, statusCode: 201, status: 'Created', message: 'Resource was created successfully.' });

const simulate204 = (req, res) => res.status(204).send();

const simulate400 = (req, res) =>
  res.status(400).json({
    success: false,
    statusCode: 400,
    status: 'Bad Request',
    error: { code: 'BAD_REQUEST', message: 'The server cannot process this request due to malformed syntax.' },
  });

const simulate401 = (req, res) =>
  res.status(401).json({
    success: false,
    statusCode: 401,
    status: 'Unauthorized',
    error: { code: 'UNAUTHORIZED', message: 'Authentication is required to access this resource.' },
  });

const simulate403 = (req, res) =>
  res.status(403).json({
    success: false,
    statusCode: 403,
    status: 'Forbidden',
    error: { code: 'FORBIDDEN', message: 'You do not have permission to access this resource.' },
  });

const simulate404 = (req, res) =>
  res.status(404).json({
    success: false,
    statusCode: 404,
    status: 'Not Found',
    error: { code: 'NOT_FOUND', message: 'The requested resource could not be found on this server.' },
  });

const simulate409 = (req, res) =>
  res.status(409).json({
    success: false,
    statusCode: 409,
    status: 'Conflict',
    error: { code: 'CONFLICT', message: 'The request could not be completed due to a conflict with the current state.' },
  });

const simulate422 = (req, res) =>
  res.status(422).json({
    success: false,
    statusCode: 422,
    status: 'Unprocessable Entity',
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Validation failed.',
      fields: [
        { field: 'email', value: 'notanemail', message: 'Must be a valid email address.' },
        { field: 'dateOfBirth', value: '', message: 'Date of birth is required.' },
      ],
    },
  });

const simulate429 = (req, res) =>
  res.status(429).json({
    success: false,
    statusCode: 429,
    status: 'Too Many Requests',
    error: { code: 'RATE_LIMIT_EXCEEDED', message: 'You have exceeded the rate limit. Try again after 60 seconds.' },
    retryAfter: 60,
  });

const simulate500 = (req, res) =>
  res.status(500).json({
    success: false,
    statusCode: 500,
    status: 'Internal Server Error',
    error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred on the server. Please try again later.' },
  });

const simulate503 = (req, res) =>
  res.status(503).json({
    success: false,
    statusCode: 503,
    status: 'Service Unavailable',
    error: { code: 'SERVICE_UNAVAILABLE', message: 'The server is temporarily unable to handle requests. Maintenance in progress.' },
    retryAfter: 300,
  });

// Simulate delayed response (tests timeout handling)
const simulateDelay = (req, res) => {
  const ms = Math.min(10000, parseInt(req.query.ms || 2000, 10));
  setTimeout(() => {
    return success(res, { delayedMs: ms }, `Response was deliberately delayed by ${ms}ms.`);
  }, ms);
};

// ═══════════════════════════════════════════════════════════════
//  VALIDATION ENDPOINTS  (AP3 – JSON payload validation)
// ═══════════════════════════════════════════════════════════════
const validatePatient = (req, res) => {
  const body = req.body;
  const errors = [];

  const required = ['firstName', 'lastName', 'dateOfBirth', 'gender', 'bloodGroup', 'phone', 'email'];
  required.forEach((f) => {
    if (!body[f]) errors.push({ field: f, message: `${f} is required.` });
  });

  if (body.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) {
    errors.push({ field: 'email', message: 'Invalid email format.' });
  }
  if (body.gender && !['male', 'female', 'other'].includes(body.gender)) {
    errors.push({ field: 'gender', message: "Gender must be 'male', 'female', or 'other'." });
  }
  const validBG = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  if (body.bloodGroup && !validBG.includes(body.bloodGroup)) {
    errors.push({ field: 'bloodGroup', message: `Blood group must be one of: ${validBG.join(', ')}` });
  }
  if (body.dateOfBirth) {
    const dob = new Date(body.dateOfBirth);
    if (isNaN(dob.getTime())) errors.push({ field: 'dateOfBirth', message: 'Invalid date format. Use YYYY-MM-DD.' });
    else if (dob > new Date()) errors.push({ field: 'dateOfBirth', message: 'Date of birth cannot be in the future.' });
  }

  if (errors.length > 0) {
    return res.status(422).json({
      success: false,
      valid: false,
      message: 'Patient payload has validation errors.',
      errors,
    });
  }

  return res.status(200).json({
    success: true,
    valid: true,
    message: 'Patient payload is valid and ready to submit.',
    receivedFields: Object.keys(body),
  });
};

const validateAppointment = (req, res) => {
  const body = req.body;
  const errors = [];

  const required = ['patientId', 'doctorId', 'appointmentDate', 'appointmentTime'];
  required.forEach((f) => {
    if (!body[f]) errors.push({ field: f, message: `${f} is required.` });
  });

  if (body.appointmentDate) {
    const d = new Date(body.appointmentDate);
    if (isNaN(d.getTime())) errors.push({ field: 'appointmentDate', message: 'Invalid date format. Use YYYY-MM-DD.' });
  }

  const validTypes = ['consultation', 'follow-up', 'emergency', 'routine-checkup', 'lab-review'];
  if (body.type && !validTypes.includes(body.type)) {
    errors.push({ field: 'type', message: `type must be one of: ${validTypes.join(', ')}` });
  }

  if (errors.length > 0) {
    return res.status(422).json({ success: false, valid: false, message: 'Appointment payload has validation errors.', errors });
  }

  return res.status(200).json({
    success: true, valid: true,
    message: 'Appointment payload is valid.',
    receivedFields: Object.keys(body),
  });
};

// ═══════════════════════════════════════════════════════════════
//  WARDS
// ═══════════════════════════════════════════════════════════════
const getWards = (req, res) => success(res, store.wards, 'Wards fetched successfully.');

const getWardById = (req, res) => {
  const ward = store.wards.find((w) => w.id === req.params.id);
  if (!ward) return error(res, 404, 'WARD_NOT_FOUND', `No ward found with id: ${req.params.id}`);
  return success(res, ward, 'Ward fetched successfully.');
};

// ═══════════════════════════════════════════════════════════════
//  DASHBOARD STATS  (admin overview)
// ═══════════════════════════════════════════════════════════════
const dashboard = (req, res) => {
  const patients     = store.patients;
  const appointments = store.appointments;

  const stats = {
    patients: {
      total:    patients.length,
      active:   patients.filter((p) => p.status === 'active').length,
      inactive: patients.filter((p) => p.status === 'inactive').length,
      admitted: patients.filter((p) => p.admittedAt !== null).length,
    },
    appointments: {
      total:      appointments.length,
      scheduled:  appointments.filter((a) => a.status === 'scheduled').length,
      confirmed:  appointments.filter((a) => a.status === 'confirmed').length,
      completed:  appointments.filter((a) => a.status === 'completed').length,
      cancelled:  appointments.filter((a) => a.status === 'cancelled').length,
      today:      appointments.filter((a) => a.appointmentDate === new Date().toISOString().split('T')[0]).length,
    },
    doctors: {
      total:    store.doctors.length,
      active:   store.doctors.filter((d) => d.status === 'active').length,
      on_leave: store.doctors.filter((d) => d.status === 'on_leave').length,
    },
    records: {
      total: store.medicalRecords.length,
    },
    revenue: {
      total:     appointments.reduce((acc, a) => acc + (a.fees || 0), 0),
      collected: appointments.filter((a) => a.paymentStatus === 'paid').reduce((acc, a) => acc + (a.fees || 0), 0),
      pending:   appointments.filter((a) => a.paymentStatus === 'pending').reduce((acc, a) => acc + (a.fees || 0), 0),
    },
    generatedAt: new Date().toISOString(),
  };

  return success(res, stats, 'Dashboard statistics fetched successfully.');
};

module.exports = {
  health,
  simulate200, simulate201, simulate204,
  simulate400, simulate401, simulate403, simulate404,
  simulate409, simulate422, simulate429,
  simulate500, simulate503, simulateDelay,
  validatePatient, validateAppointment,
  getWards, getWardById,
  dashboard,
};
