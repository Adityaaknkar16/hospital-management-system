# ICTHospital - MERN Stack Edition
Unified Hospital Management System built with **MongoDB, Express.js, React, and Node.js (MERN Stack)**.

Converted directly from the **ICTHospital** Laravel architecture with 100% functional parity, preserving all clinical workflows, business rules, concurrency safeguards, the 90-permission role catalogue, and identical REST API signatures.

---

## Architecture Overview

```text
mern/
├── server/                    # Node.js + Express + Mongoose Backend
│   ├── config/
│   │   ├── db.js              # MongoDB Connection
│   │   └── permissions.js     # 90-permission catalogue & default roles
│   ├── models/                # Mongoose Schemas (Patient, Doctor, Bed, Prescription, Invoice, etc.)
│   ├── middleware/            # JWT Auth, Dynamic Permission Checker, Error Handler
│   ├── controllers/           # Business logic & transaction handlers
│   ├── routes/                # Modular REST API routes
│   ├── seed/                  # Demo Hospital Database Seeder
│   └── server.js              # Express App Entrypoint
└── client/                    # React 18 + Vite Frontend
    ├── src/
    │   ├── api/               # Axios client with JWT interceptor
    │   ├── context/           # AuthContext & hasPermission helper
    │   ├── components/        # Layout, Sidebar, TopNavbar, ProtectedRoute
    │   └── pages/             # All Hospital Management Pages
    ├── index.html
    └── vite.config.js
```

---

## Demo Staff Logins

Every staff role is pre-configured with the exact demo password:

| Role | Username | Password | Access Rights |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `password123` | Universal (All 90 permissions) |
| **Doctor** | `doctor` | `password123` | Patients, OPD Queue, Prescriptions, Lab, Consultations |
| **Nurse** | `nurse` | `password123` | Inpatients, Bed Allotment, Ward Board, Vitals Triage |
| **Receptionist** | `receptionist` | `password123` | Patient Registration, Appointments, Billing, Cash Close |
| **Accountant** | `accountant` | `password123` | Invoicing, Income/Expense Ledger, Debtors, Financials |
| **Pharmacist** | `pharmacist` | `password123` | Drug Inventory, Low-stock alerts, POS Dispensing |
| **Laboratorist** | `laboratorist` | `password123` | Pathology Tests, Specimen Worklist, Result Entry |

---

## Quick Start Guide

### 1. Prerequisites
- **Node.js** (v18 or higher)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas URI

### 2. Backend Setup & Seeding

```bash
cd mern/server
npm install
npm run seed     # Seeds demo departments, doctors, patients, beds, pharmacy stock, etc.
npm run dev      # Starts Express server on http://localhost:5000
```

### 3. Frontend Setup

In a new terminal window:

```bash
cd mern/client
npm install
npm run dev      # Starts Vite client on http://localhost:5173
```

Open **http://localhost:5173** in your browser. Use any demo button on the login screen to sign in instantly.

---

## API Endpoints Reference

### Authentication & Staff Access
- `POST /api/auth/login` - Sign in & receive JWT token
- `GET  /api/auth/me` - Get logged-in user profile & active permissions
- `PUT  /api/auth/profile` - Update profile & password
- `GET  /api/users` - List all staff accounts (Admin)
- `POST /api/users` - Create staff account (Admin)
- `GET  /api/users/permissions/matrix` - View 90-permission matrix by role
- `POST /api/users/permissions/update` - Update granted permissions for a role

### Patients & Medical Records
- `GET    /api/patients` - Search patient directory (by name, MRN, phone, CNIC)
- `POST   /api/patients` - Register walk-in or referral patient (auto-generates MRN)
- `GET    /api/patients/:id` - Full Electronic Health Record (EHR)
- `PUT    /api/patients/:id` - Update demographic details
- `DELETE /api/patients/:id` - Delete patient record
- `GET    /api/patients/:id/card` - Formatted ID card & barcode print data
- `GET    /api/patients/:id/history` - Medical history (allergies, surgeries, chronic)
- `POST   /api/patients/:id/history` - Add clinical history entry

### Appointments & OPD Queue
- `GET    /api/appointments` - Schedule day view by doctor and status
- `POST   /api/appointments` - Book appointment with slot double-booking clash check
- `PUT    /api/appointments/:id` - Update slot or status
- `DELETE /api/appointments/:id` - Cancel slot
- `GET    /api/opd/queue` - Live outpatient waiting queue by clinic
- `POST   /api/opd/walk-in` - Generate walk-in queue token
- `POST   /api/opd/:id/check-in` - Record triage vitals (BP, Pulse, Temp, Weight) & token
- `POST   /api/opd/:id/call-in` - Call patient into consultation room
- `POST   /api/opd/:id/done` - Mark visit completed

### Beds, Wards & Admissions
- `GET    /api/beds` - Live ward bed status (Available / Occupied)
- `POST   /api/beds` - Add new bed
- `GET    /api/beds/categories` - Ward categories (ICU, General Ward, Deluxe)
- `GET    /api/beds/admissions` - Active inpatients and admission history
- `POST   /api/beds/admissions` - Admit patient (locks bed)
- `POST   /api/beds/admissions/:id/discharge` - Discharge patient & release bed atomically

### Prescriptions & Clinical Rx
- `GET    /api/prescriptions` - List prescriptions
- `POST   /api/prescriptions` - Create prescription with multi-drug lines (dosage, freq, days)
- `GET    /api/prescriptions/:id` - View printable Rx with clinical advice

### Pharmacy & Point-of-Sale
- `GET    /api/medicines` - Drug inventory catalogue & low-stock alerts
- `POST   /api/medicines` - Add medicine to catalogue
- `POST   /api/pharmacy` - POS dispensing terminal (atomically decrements inventory)

### Laboratory & Pathology
- `GET    /api/lab` - Diagnostic lab worklist
- `POST   /api/lab` - Submit lab test order
- `POST   /api/lab/:id/results` - Enter observed values (supports part-reported tests)
- `GET    /api/lab/catalogue` - Test catalogue & normal reference ranges

### Invoicing & Billing
- `GET    /api/invoices` - Invoices list with settlement filter (`unpaid`, `part paid`, `paid`)
- `POST   /api/invoices` - Generate itemized bill from service price list
- `POST   /api/invoices/:id/pay` - Record partial or full payment installment
- `GET    /api/invoices/services/all` - Billable service and procedure catalogue

### Accounting & Derived Reports
- `GET    /api/accounting/summary` - Total revenue vs expenses vs net profit
- `GET    /api/accounting/income` - Direct income entries
- `GET    /api/accounting/expenses` - Hospital operational expenses
- `GET    /api/reports/occupancy` - Ward occupancy % with length of stay per inpatient
- `GET    /api/reports/debtors` - Aged debtors ledger (unpaid balances & debtor phones)
- `GET    /api/reports/drug-usage` - Top dispensed medications by quantity and revenue
- `GET    /api/reports/lab` - Outstanding lab analysis vs completed reports
