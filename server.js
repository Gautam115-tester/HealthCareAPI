const express = require('express');
const morgan  = require('morgan');
const cors    = require('cors');
const { PORT } = require('./src/utils/config');

// Routes
const authRoutes        = require('./src/routes/auth');
const oauthRoutes       = require('./src/routes/oauth');
const patientRoutes     = require('./src/routes/patients');
const appointmentRoutes = require('./src/routes/appointments');
const {
  doctorRouter, recordRouter, wardRouter,
  simulateRouter, validateRouter, dashRouter,
} = require('./src/routes/misc');
const utilCtrl = require('./src/controllers/utilController');

const app = express();

// ── Global Middleware ─────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// ── API Docs ──────────────────────────────────────────────────
app.get('/api/docs', (req, res) => {
  res.json({
    title: 'HealthAPI – REST API for API Testing Practice',
    version: '2.0.0',
    baseUrl: `http://localhost:${PORT}`,
    authenticationGuide: {
      '1_BASIC_AUTH': {
        description: 'HTTP Basic Authentication — base64(username:password) or base64(username:apiKey)',
        howToInPostman: 'Authorization tab → Basic Auth → Username: admin@healthapi.com  Password: Admin@1234',
        howToManually: 'Header: Authorization: Basic YWRtaW5AaGVhbHRoYXBpLmNvbTpBZG1pbkAxMjM0',
        modes: {
          password: 'username = email,  password = Admin@1234',
          apiKey:   'username = email,  password = <apiKey from GET /api/auth/apikeys>',
        },
        testEndpoint: 'GET /api/auth/basic-test',
      },
      '2_BEARER_JWT': {
        description: 'JWT Bearer Token — issued by /api/auth/login',
        howToInPostman: 'POST /api/auth/login → copy accessToken → Authorization tab → Bearer Token → paste',
        howToManually: 'Header: Authorization: Bearer <accessToken>',
        expiry: '1 hour  |  use POST /api/auth/refresh to renew',
        testEndpoint: 'GET /api/auth/profile',
      },
      '3_OAUTH2': {
        description: 'OAuth 2.0 — four grant types supported',
        serverMetadata: 'GET /api/oauth/.well-known/oauth-authorization-server',
        clients: [
          { clientId: 'healthapi_client_001', clientSecret: 'healthapi_oauth_secret_XyZ_2025', name: 'Postman Test Client' },
          { clientId: 'healthapi_client_002', clientSecret: 'healthapi_oauth_secret_QwE_2025', name: 'Mobile App Client' },
        ],
        grantTypes: {
          authorization_code: {
            step1: 'GET  /api/oauth/authorize?response_type=code&client_id=healthapi_client_001&redirect_uri=http://localhost:3000/api/oauth/callback&scope=read:patients&state=xyz',
            step2: 'POST /api/oauth/token  body: { grant_type, code, redirect_uri, client_id, client_secret }',
            postmanHint: 'Authorization tab → OAuth 2.0 → fill in Auth URL + Token URL + Client ID/Secret',
          },
          client_credentials: {
            endpoint: 'POST /api/oauth/token',
            body: '{ grant_type: "client_credentials", client_id, client_secret, scope }',
            useCase: 'Machine-to-machine (no user login needed)',
          },
          password: {
            endpoint: 'POST /api/oauth/token',
            body: '{ grant_type: "password", username, password, client_id, client_secret }',
            useCase: 'Direct user credentials (legacy/trusted apps)',
          },
          refresh_token: {
            endpoint: 'POST /api/oauth/token',
            body: '{ grant_type: "refresh_token", refresh_token, client_id, client_secret }',
            note: 'Refresh token rotates on each use',
          },
        },
      },
    },
    credentials: {
      note: 'All users share the same password',
      password: 'Admin@1234',
      accounts: [
        { email: 'admin@healthapi.com',       role: 'admin'  },
        { email: 'sarah.mehta@healthapi.com', role: 'doctor' },
        { email: 'priya.nair@healthapi.com',  role: 'nurse'  },
      ],
      apiKeys: {
        admin:  'hapi_live_admin_k3yABC123xyz',
        doctor: 'hapi_live_doctor_k3yDEF456uvw',
        nurse:  'hapi_live_nurse_k3yGHI789rst',
      },
    },
    endpoints: {
      'Health': { 'GET /api/health': 'Server status (no auth)' },
      'Auth (Basic + Bearer JWT)': {
        'POST /api/auth/login':      'Login → JWT access + refresh token',
        'POST /api/auth/refresh':    'Refresh access token',
        'POST /api/auth/logout':     'Invalidate refresh token',
        'GET  /api/auth/profile':    'My profile — supports ALL 3 auth schemes',
        'GET  /api/auth/basic-test': 'Test Basic Auth — supports Basic + Bearer',
        'GET  /api/auth/users':      'List users (admin only)',
        'GET  /api/auth/apikeys':    'List API keys for Basic Auth (admin only)',
      },
      'OAuth 2.0': {
        'GET  /api/oauth/.well-known/oauth-authorization-server': 'Server metadata (RFC 8414)',
        'GET  /api/oauth/clients':      'List registered OAuth clients',
        'GET  /api/oauth/authorize':    'Step 1 – get authorization code',
        'POST /api/oauth/token':        'Step 2 – exchange code / get token (all 4 grant types)',
        'POST /api/oauth/revoke':       'Revoke access or refresh token',
        'POST /api/oauth/introspect':   'Inspect token metadata (RFC 7662)',
        'GET  /api/oauth/callback':     'Simulated redirect callback',
      },
      'Patients': {
        'GET    /api/patients':                   'List all | ?gender,status,bloodGroup,age,ageMin,ageMax,city,search,sortBy,order,page,limit',
        'GET    /api/patients/:id':               'Get by ID',
        'POST   /api/patients':                   'Create (doctor/nurse/admin)',
        'PUT    /api/patients/:id':               'Full update (doctor/nurse/admin)',
        'PATCH  /api/patients/:id':               'Partial update (doctor/nurse/admin)',
        'DELETE /api/patients/:id':               'Delete (admin only)',
        'GET    /api/patients/:id/appointments':  'Patient appointments',
        'GET    /api/patients/:id/records':       'Patient medical records',
      },
      'Appointments': {
        'GET    /api/appointments':              'List all | ?status,type,doctorId,patientId,date,dateFrom,dateTo,paymentStatus',
        'GET    /api/appointments/:id':          'Get by ID',
        'POST   /api/appointments':             'Book appointment (doctor/nurse/admin)',
        'PUT    /api/appointments/:id':          'Full update (doctor/nurse/admin)',
        'PATCH  /api/appointments/:id/status':   'Update status only',
        'DELETE /api/appointments/:id':          'Delete (admin only)',
      },
      'Doctors': {
        'GET /api/doctors':                    'List all | ?specialization,status,availableDay',
        'GET /api/doctors/:id':                'Get by ID',
        'GET /api/doctors/:id/appointments':   'Doctor schedule | ?date,status',
      },
      'Medical Records': {
        'GET    /api/records':      'List all | ?patientId,doctorId,recordType',
        'GET    /api/records/:id':  'Get by ID',
        'POST   /api/records':      'Create (doctor/admin)',
        'PUT    /api/records/:id':  'Update (doctor/admin)',
        'DELETE /api/records/:id':  'Delete (admin)',
      },
      'Wards':     { 'GET /api/wards': 'Bed availability', 'GET /api/wards/:id': 'Ward by ID' },
      'Dashboard': { 'GET /api/dashboard': 'Stats overview (doctor/admin)' },
      'Validate':  { 'POST /api/validate/patient': 'Validate patient JSON', 'POST /api/validate/appointment': 'Validate appointment JSON' },
      'Simulate Status Codes': {
        'GET /api/simulate/200,201,204,400,401,403,404,409,422,429,500,503': 'Trigger specific status codes',
        'GET /api/simulate/delay?ms=2000': 'Delayed response',
      },
    },
    sampleIds: {
      patients:     ['pat_001','pat_002','pat_003','pat_004','pat_005'],
      appointments: ['apt_001','apt_002','apt_003','apt_004','apt_005'],
      doctors:      ['doc_001','doc_002','doc_003','doc_004'],
      records:      ['rec_001','rec_002'],
      wards:        ['ward_001','ward_002','ward_003','ward_004'],
    },
  });
});

// ── Mount Routes ──────────────────────────────────────────────
app.get('/api/health', utilCtrl.health);
app.use('/api/auth',         authRoutes);
app.use('/api/oauth',        oauthRoutes);
app.use('/api/patients',     patientRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/doctors',      doctorRouter);
app.use('/api/records',      recordRouter);
app.use('/api/wards',        wardRouter);
app.use('/api/simulate',     simulateRouter);
app.use('/api/validate',     validateRouter);
app.use('/api/dashboard',    dashRouter);

// ── 404 Catch-all ─────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'ENDPOINT_NOT_FOUND',
      message: `Cannot ${req.method} ${req.path}. Check /api/docs for available endpoints.`,
    },
  });
});

// ── Global Error Handler ──────────────────────────────────────
app.use((err, req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred.' },
  });
});

// ── Start Server ──────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🏥  HealthAPI v2.0 running at http://localhost:${PORT}`);
  console.log(`📄  API Docs        →  http://localhost:${PORT}/api/docs`);
  console.log(`❤️   Health Check    →  http://localhost:${PORT}/api/health`);
  console.log(`🔐  OAuth Metadata  →  http://localhost:${PORT}/api/oauth/.well-known/oauth-authorization-server\n`);
});

module.exports = app;
