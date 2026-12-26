const path = require('path');
const fs = require('fs');
require('dotenv').config();
const mongoose = require('mongoose');
const http = require('http');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');
const { initSocket } = require('./config/socket');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const httpServer = http.createServer(app);

// Connect to Database & optionally bootstrap demo accounts if DB is completely empty
if (process.env.NODE_ENV !== 'test') {
  connectDB().then(async () => {
    if (process.env.AUTO_SEED_ON_EMPTY !== 'false') {
      const { ensureDatabaseSeeded } = require('./seed/demoSeeder');
      await ensureDatabaseSeeded();
    }
  });
}

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const PROJECT_VERCEL_ORIGIN = /^https:\/\/hospital-management-system(?:-[a-z0-9-]+)?\.vercel\.app$/i;
const ANY_VERCEL_ORIGIN = /^https:\/\/[a-z0-9-]+\.vercel\.app$/i;

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    const cleanOrigin = origin.replace(/\/+$/, '');
    if (allowedOrigins.includes('*') || allowedOrigins.includes(cleanOrigin)) {
      return callback(null, true);
    }
    if (PROJECT_VERCEL_ORIGIN.test(cleanOrigin)) {
      return callback(null, true);
    }
    if (process.env.ALLOW_VERCEL_PREVIEWS === 'true' && ANY_VERCEL_ORIGIN.test(cleanOrigin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Branch-Id', 'Accept', 'Origin', 'X-Requested-With'],
  optionsSuccessStatus: 204,
};

// Initialize Socket.IO Real-time Engine
const io = initSocket(httpServer, corsOptions);
app.set('io', io);

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// System Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    app: 'ICTHospital MERN Edition',
    realtime: 'Socket.IO Active',
    dbConnected: mongoose.connection.readyState === 1,
    encryptionConfigured: Boolean((process.env.ENCRYPTION_KEY || '').trim()),
    timestamp: new Date(),
  });
});

// Mount Core & Clinical Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/patients', require('./routes/patientRoutes'));
app.use('/api/history', require('./routes/historyRoutes'));
app.use('/api/doctors', require('./routes/doctorRoutes'));
app.use('/api/departments', require('./routes/departmentRoutes'));
app.use('/api/staff', require('./routes/staffRoutes'));
app.use('/api/appointments', require('./routes/appointmentRoutes'));
app.use('/api/beds', require('./routes/bedRoutes'));
app.use('/api/medicines', require('./routes/medicineRoutes'));
app.use('/api/prescriptions', require('./routes/prescriptionRoutes'));
app.use('/api/lab', require('./routes/labRoutes'));
app.use('/api/pharmacy', require('./routes/pharmacyRoutes'));
app.use('/api/invoices', require('./routes/invoiceRoutes'));
app.use('/api/pricing', require('./routes/pricingRoutes'));
app.use('/api/doctor-share', require('./routes/doctorShareRoutes'));
app.use('/api/cash', require('./routes/cashRoutes'));
app.use('/api/accounting', require('./routes/accountingRoutes'));
app.use('/api/opd', require('./routes/opdRoutes'));
app.use('/api/consultations', require('./routes/consultationRoutes'));
app.use('/api/radiology', require('./routes/radiologyRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));
app.use('/api/settings', require('./routes/settingRoutes'));
app.use('/api/branches', require('./routes/branchRoutes'));
app.use('/api/gateways', require('./routes/gatewayRoutes'));
app.use('/api/search', require('./routes/searchRoutes'));
app.use('/api/messages', require('./routes/messageRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/audit-logs', require('./routes/auditRoutes'));
app.use('/api/portal', require('./routes/patientPortalRoutes'));

app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.originalUrl}` });
});

const clientDistPath = path.resolve(__dirname, '../client/dist');
if (process.env.SERVE_CLIENT === 'true' && fs.existsSync(path.join(clientDistPath, 'index.html'))) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.json({
      status: 'online',
      app: 'ICTHospital MERN Edition API',
      health: '/api/health',
    });
  });
  app.use('*', (req, res) => {
    res.status(404).json({ success: false, message: `Route not found: ${req.originalUrl}` });
  });
}

app.use(errorHandler);

const PORT = process.env.PORT || 5000;

if (process.env.NODE_ENV !== 'test') {
  httpServer.listen(PORT, () => {
    console.log(`====================================================`);
    console.log(`  ICTHospital MERN Backend Server Running on Port ${PORT}`);
    console.log(`  Realtime: Socket.IO Server Ready`);
    console.log(`  Mode: ${process.env.NODE_ENV || 'development'}`);
    console.log(`====================================================`);
  });
}

module.exports = { app, httpServer };
