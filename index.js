'use strict';

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
require('dotenv').config();

const projectRoutes = require('./routes/projects');
const permitRoutes = require('./routes/permits');
const alertRoutes = require('./routes/alerts');
const { startMonitor } = require('./services/statusMonitor');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());

// API Key auth (skip health route)
app.use((req, res, next) => {
  if (req.path === '/health' || req.path === '/') return next();
  const key = req.headers['x-api-key'];
  if (key !== process.env.ADMIN_API_KEY) {
    return res.status(403).json({ error: 'Invalid API key' });
  }
  next();
});

app.get('/', (req, res) => {
  res.json({
    name: 'Permit Pulse',
    version: '1.0.0',
    description: 'Construction permit status tracker — monitor permits across all your projects',
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), timestamp: new Date().toISOString() });
});

app.use('/projects', projectRoutes);
app.use('/permits', permitRoutes);
app.use('/alerts', alertRoutes);

// Background status monitoring (polls for changes)
if (process.env.ENABLE_MONITOR === 'true') {
  startMonitor();
}

app.listen(PORT, () => {
  console.log(`[Permit Pulse] Running on http://localhost:${PORT}`);
  console.log(`[Permit Pulse] API docs: http://localhost:${PORT}/`);
});

module.exports = app;
