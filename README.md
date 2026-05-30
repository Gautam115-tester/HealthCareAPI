# 🏥 HealthAPI — REST API for API Testing Practice

A production-realistic REST API built with Node.js + Express for hands-on API testing labs (AP1–AP6).

---

## 🚀 Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start the server
npm start

# Server runs at: http://localhost:3000
# API Docs at:    http://localhost:3000/api/docs
```

---

## 🔐 Test Credentials

All accounts use the same password: `Admin@1234`

| Email | Role | Permissions |
|-------|------|-------------|
| admin@healthapi.com | admin | Full access |
| sarah.mehta@healthapi.com | doctor | Read/Write patients, appointments, records |
| priya.nair@healthapi.com | nurse | Read/Write patients & appointments |

### How to Authenticate (in Postman)
1. `POST /api/auth/login` with email + password
2. Copy the `accessToken` from the response
3. In Postman → Authorization tab → Bearer Token → paste token

---

## 📋 API Endpoint Reference

### Health & Docs (no auth)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Server status check |
| GET | `/api/docs` | Full API documentation |

---

### 🔑 Authentication
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/login` | No | Login → get JWT token |
| POST | `/api/auth/refresh` | No | Refresh access token |
| POST | `/api/auth/logout` | No | Invalidate session |
| GET | `/api/auth/profile` | Yes | Get my profile |
| GET | `/api/auth/users` | Admin | List all users |

**Login Body:**
```json
{
  "email": "admin@healthapi.com",
  "password": "Admin@1234"
}
```

---

### 👥 Patients
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/patients` | Yes | List all patients |
| GET | `/api/patients/:id` | Yes | Get patient by ID |
| POST | `/api/patients` | Doctor/Admin | Create new patient |
| PUT | `/api/patients/:id` | Doctor/Admin | Full update |
| PATCH | `/api/patients/:id` | Doctor/Admin | Partial update |
| DELETE | `/api/patients/:id` | Admin only | Delete patient |
| GET | `/api/patients/:id/appointments` | Yes | Patient's appointments |
| GET | `/api/patients/:id/records` | Yes | Patient's medical records |

**Query Params (GET /api/patients):**
```
?gender=male             Filter by gender (male/female/other)
?status=active           Filter by status (active/inactive)
?bloodGroup=O+           Filter by blood group
?age=34                  Exact age
?ageMin=20&ageMax=40     Age range
?city=Mumbai             Filter by city
?search=rohan            Search by name/email/phone
?sortBy=age&order=asc    Sort results
?page=1&limit=10         Pagination
```

**Sample Patient IDs:** `pat_001`, `pat_002`, `pat_003`, `pat_004`, `pat_005`

**Create Patient Body:**
```json
{
  "firstName": "Riya",
  "lastName": "Kapoor",
  "dateOfBirth": "1998-03-20",
  "gender": "female",
  "bloodGroup": "B+",
  "phone": "+91-9876543000",
  "email": "riya.kapoor@email.com",
  "address": {
    "street": "101 Marine Drive",
    "city": "Mumbai",
    "state": "Maharashtra",
    "pincode": "400002"
  },
  "emergencyContact": {
    "name": "Anil Kapoor",
    "relation": "Father",
    "phone": "+91-9876543001"
  },
  "medicalHistory": ["Migraine"],
  "allergies": ["Pollen"],
  "currentMedications": [],
  "insuranceId": "INS-MH-2024-010"
}
```

---

### 📅 Appointments
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/appointments` | Yes | List all appointments |
| GET | `/api/appointments/:id` | Yes | Get appointment by ID |
| POST | `/api/appointments` | Doctor/Admin | Book appointment |
| PUT | `/api/appointments/:id` | Doctor/Admin | Full update |
| PATCH | `/api/appointments/:id/status` | Doctor/Admin | Update status only |
| DELETE | `/api/appointments/:id` | Admin | Delete appointment |

**Query Params:**
```
?status=scheduled          (scheduled/confirmed/in-progress/completed/cancelled/no-show)
?type=consultation         (consultation/follow-up/emergency/routine-checkup/lab-review)
?doctorId=doc_001
?patientId=pat_002
?date=2025-02-05
?dateFrom=2025-01-01&dateTo=2025-12-31
?paymentStatus=pending     (pending/paid/refunded)
?specialization=Cardiology
```

**Sample Appointment IDs:** `apt_001`, `apt_002`, `apt_003`, `apt_004`, `apt_005`

**Create Appointment Body:**
```json
{
  "patientId": "pat_001",
  "doctorId": "doc_002",
  "appointmentDate": "2025-03-15",
  "appointmentTime": "11:30",
  "type": "consultation",
  "symptoms": "Persistent headache",
  "notes": "Referred by GP"
}
```

**Update Status Body:**
```json
{ "status": "confirmed" }
```
Valid statuses: `scheduled` → `confirmed` → `in-progress` → `completed` | `cancelled` | `no-show`

---

### 🩺 Doctors
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/doctors` | Yes | List all doctors |
| GET | `/api/doctors/:id` | Yes | Get doctor by ID |
| GET | `/api/doctors/:id/appointments` | Yes | Doctor's schedule |

**Sample Doctor IDs:** `doc_001`, `doc_002`, `doc_003`, `doc_004`

---

### 📋 Medical Records
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/records` | Yes | List all records |
| GET | `/api/records/:id` | Yes | Get record by ID |
| POST | `/api/records` | Doctor/Admin | Create record |
| PUT | `/api/records/:id` | Doctor/Admin | Update record |
| DELETE | `/api/records/:id` | Admin | Delete record |

**Sample Record IDs:** `rec_001`, `rec_002`

---

### 🏨 Wards
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/wards` | Yes | Bed availability |
| GET | `/api/wards/:id` | Yes | Specific ward |

**Sample Ward IDs:** `ward_001`, `ward_002`, `ward_003`, `ward_004`

---

### 📊 Dashboard
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/dashboard` | Doctor/Admin | Stats & overview |

---

### ✅ Validation (AP3)
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/validate/patient` | No | Validate patient JSON |
| POST | `/api/validate/appointment` | No | Validate appointment JSON |

---

### 🔴 Status Code Simulators (AP2)
| Endpoint | Status | Meaning |
|----------|--------|---------|
| GET `/api/simulate/200` | 200 | OK |
| GET `/api/simulate/201` | 201 | Created |
| GET `/api/simulate/204` | 204 | No Content |
| GET `/api/simulate/400` | 400 | Bad Request |
| GET `/api/simulate/401` | 401 | Unauthorized |
| GET `/api/simulate/403` | 403 | Forbidden |
| GET `/api/simulate/404` | 404 | Not Found |
| GET `/api/simulate/409` | 409 | Conflict |
| GET `/api/simulate/422` | 422 | Validation Error |
| GET `/api/simulate/429` | 429 | Rate Limited |
| GET `/api/simulate/500` | 500 | Server Error |
| GET `/api/simulate/503` | 503 | Service Unavailable |
| GET `/api/simulate/delay?ms=2000` | — | Delayed response |

---

## 🧪 Practice Scenarios

### AP1 - REST Fundamentals
```
1. GET /api/health               → understand server info
2. GET /api/docs                 → read the API documentation
3. GET /api/patients             → fetch all patients
4. GET /api/patients/pat_001     → get a specific patient
5. POST /api/auth/login          → understand auth flow
```

### AP2 - HTTP Methods & Status Codes
```
1. GET /api/simulate/200  → see what 200 looks like
2. GET /api/simulate/404  → see what 404 looks like
3. GET /api/simulate/500  → see what 500 looks like
4. GET /api/patients/pat_999    → real 404 from the API
5. POST /api/auth/login with wrong password → real 401
```

### AP3 - JSON Handling & Validation
```
1. POST /api/validate/patient with empty body → see all errors
2. POST /api/validate/patient with bad email → see email error
3. POST /api/validate/patient with all correct fields → success
4. POST /api/patients (authenticated) with valid JSON → create real patient
```

### AP4 - Authentication & Parameters
```
1. GET /api/patients without token → 401
2. POST /api/auth/login → get token
3. GET /api/auth/profile → use token
4. GET /api/patients?gender=female&city=Mumbai  → query params
5. GET /api/patients?page=1&limit=2             → pagination
6. DELETE /api/patients/pat_001 as nurse        → 403 Forbidden
```

### AP5 - Postman Collections & Newman
- Import all endpoints as a Postman collection
- Set `{{baseUrl}}` = `http://localhost:3000`
- Set `{{token}}` using login pre-request script
- Run with Newman: `newman run collection.json`

### AP6 - AI-Assisted Testing
- Generate test cases using ChatGPT for edge cases
- Use Postbot to write assertions for each endpoint
- Test null values, boundary conditions, duplicate emails

---

## 📦 Project Structure
```
healthapi/
├── server.js                    # Entry point
├── src/
│   ├── controllers/
│   │   ├── authController.js    # Login, refresh, logout
│   │   ├── patientController.js # Patient CRUD
│   │   ├── appointmentController.js
│   │   ├── doctorController.js
│   │   ├── recordController.js
│   │   └── utilController.js    # Health, simulate, validate
│   ├── routes/
│   │   ├── auth.js
│   │   ├── patients.js
│   │   ├── appointments.js
│   │   └── misc.js
│   ├── middleware/
│   │   ├── auth.js              # JWT verify + RBAC
│   │   └── validate.js          # express-validator runner
│   ├── data/
│   │   └── store.js             # In-memory DB with seed data
│   └── utils/
│       ├── config.js
│       └── response.js          # Standardized response helpers
└── README.md
```
