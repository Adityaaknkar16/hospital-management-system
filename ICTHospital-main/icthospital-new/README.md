# ICTHospital — Full-Parity MERN Stack Edition

Unified Hospital Management System converted from Laravel/PHP to **MongoDB, Express.js, React 18, and Node.js (MERN)** inside `icthospital-new/`.

Preserves the full clinical, administrative, and financial scope of the original system — multi-role RBAC across 90+ permissions, real-time OPD Lounge Queue via Socket.IO, Jitsi telemedicine rooms, structured 8-system clinical consultations, radiology order workflow, pharmacy POS & stock transactions, doctor share calculation engine, patient-type OPD/IPD pricing matrices, front desk shift cash closing, Code-128 barcode health cards/wristbands, and a dedicated Patient Portal.

---

## Architecture Overview

```text
icthospital-new/
├── Dockerfile                 # Multi-stage Vite build + Node 22 Express runtime
├── docker-compose.yml         # Atlas-ready MERN app + optional local-db profile
├── package.json               # Root convenience scripts (server, client, seed)
├── run-all.bat                # Windows helper to launch server & client
├── server/                    # Node.js + Express + Mongoose + Socket.IO API
│   ├── config/
│   │   ├── db.js              # MongoDB connection (Atlas or local replica set)
│   │   ├── permissions.js     # 90+ permissions across 10 roles
│   │   └── socket.js          # Socket.IO real-time OPD & notification channels
│   ├── middleware/
│   │   ├── auth.js            # JWT protection & role checks
│   │   ├── audit.js           # Structured AuditLog writer
│   │   ├── checkPermission.js # Granular module/action authorization
│   │   └── errorHandler.js    # Normalized JSON error responses
│   ├── models/                # 40 Mongoose schemas (Patient, Consultation, DoctorShare, etc.)
│   ├── services/
│   │   ├── priceListService.js # Patient-type OPD/IPD tariff resolver & matrix builder
│   │   └── shareCalculator.js  # Performing & referring doctor share ledger engine
│   ├── controllers/           # 30 controllers covering all clinical & billing workflows
│   ├── routes/                # 30 REST API route modules mounted in server.js
│   ├── seed/demoSeeder.js     # Full-parity demo dataset seeder
│   ├── utils/                 # Transaction helper, sequences, payment modes, Jitsi helpers
│   └── server.js              # Express + Socket.IO entrypoint
└── client/                    # React 18 + Vite + React Router DOM 6
    ├── src/
    │   ├── api/axios.js       # API client with JWT token & X-Branch-Id headers
    │   ├── context/           # AuthContext + SocketContext
    │   ├── components/        # Layout, ModalDialog (<dialog>), Code128Barcode, NotificationBell
    │   └── pages/             # 27 staff/admin pages + 5 Patient Portal pages
    └── vite.config.js
```

---

## Key Feature Modules

- **Clinical & OPD**: Live OPD Token Queue & Fullscreen Lounge TV Board (`Socket.IO`), Check-in Triage Vitals, OPD Visit History (wait & consult duration metrics), Visit Fee Rule Matrix, Free Slot Discovery, Telemedicine Video Rooms (Jitsi), Structured Consultations (8-system physical exam, past/social/immunization/specialty tabs, reusable templates), Medical History, Prescriptions, Laboratory Worklist & Catalogue, Radiology Orders & Modalities, Inpatient Wards & Bed Transfers.
- **Patients & Identity**: 13-digit CNIC validation, shared-phone duplicate detection, webcam/file photo capture, Patient Health Cards & Inpatient Wristbands with SVG Code-128 barcodes, Batch Barcode Sheets, and Global Quick Search (`/search`).
- **Billing, Pricing & Commissions**: Patient-Type Price Lists (General, Panel, Charity, Staff across OPD & IPD), Bundled Service Packages, Invoices with Cash / Card / Bank Transfer / Cheque / Online / Insurance / Write-off (note required), Performing & Referring Doctor Share Policies & Rules (`calculateSharesForInvoice`), Approval & Payout Settlement, Front Desk Shift Cash Close & Variance Day Book, Accounting Ledger & Financial Reports.
- **Administration & Communications**: Unified Staff Directory, Departments, Doctors Schedule & Blocked Dates, Multi-Branch management (`X-Branch-Id` switcher), Payment Gateways (Stripe / PayPal / Paystack secret handling), Message Templates & Broadcast Logs, System Settings & Audit Logs.
- **Patient Portal**: Self-service `/portal` dashboard, doctor appointment booking, live queue/bookings tracker, prescriptions, and lab results.

---

## Demo Accounts (`password123` for all accounts)

| Role | Username | Highlights |
| :--- | :--- | :--- |
| **Admin** | `admin` | Full system access (all 90+ permissions) |
| **Doctor** | `doctor` | Consultations, OPD Queue, Prescriptions, Lab, Radiology, Own Shares |
| **Nurse** | `nurse` | Inpatients, Bed Allocation, Triage Vitals |
| **Receptionist** | `receptionist` | Patient Registration, Appointments, OPD Billing, Front Desk Cash |
| **Accountant** | `accountant` | Invoices, Cash Close, Doctor Share Settlement, Accounting, Reports |
| **Pharmacist** | `pharmacist` | Pharmacy Inventory, Expiry/Low-Stock Alerts, POS Dispensing |
| **Laboratorist** | `laboratorist` | Lab Orders, Test Catalogue, Result Reporting |
| **Patient Portal** | `patient` | Patient Self-Service Portal (`/portal`) |

---

## Quick Start

### 1. Environment Configuration (`server/.env`)

Copy `server/.env.example` to `server/.env` and set your MongoDB Atlas URI (or local MongoDB URI) and `JWT_SECRET`:

```bash
cp server/.env.example server/.env
```

> **Note:** Your existing `server/.env` is preserved untouched.

### 2. Local Development (Node 18+ / 22+)

```bash
# Terminal 1: Backend API & Seeder
cd server
npm install
npm run seed
npm run dev

# Terminal 2: React Frontend
cd client
npm install
npm run dev
```

Visit **http://localhost:5173** (API running on `http://localhost:5000/api/health`).

### 3. Docker Container Deployment

```bash
# Uses server/.env (Atlas MONGODB_URI recommended)
docker compose up -d --build

# Or run with a local MongoDB 8 container included:
docker compose --profile local-db up -d --build
```
