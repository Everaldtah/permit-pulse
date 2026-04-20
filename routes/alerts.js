'use strict';

const express = require('express');
const db = require('../services/database');
const { sendTestAlert, sendProjectDigest } = require('../services/alertService');

const router = express.Router();

// Subscribe a recipient to permit change alerts
router.post('/subscribe', (req, res) => {
  const { project_id, email, name, permit_types } = req.body;
  if (!project_id || !email) {
    return res.status(400).json({ error: 'project_id and email are required' });
  }
  if (!db.projects[project_id]) {
    return res.status(404).json({ error: 'Project not found' });
  }

  const existing = db.alerts.find(a => a.project_id === project_id && a.email === email);
  if (existing) {
    existing.permit_types = permit_types || null;
    existing.name = name || existing.name;
    return res.json({ message: 'Subscription updated', subscription: existing });
  }

  const sub = {
    id: require('uuid').v4(),
    project_id,
    email,
    name: name || email,
    permit_types: permit_types || null,  // null = all types
    created_at: new Date().toISOString(),
  };
  db.alerts.push(sub);
  res.status(201).json({ message: 'Subscribed successfully', subscription: sub });
});

// List subscriptions for a project
router.get('/subscriptions/:project_id', (req, res) => {
  const subs = db.alerts.filter(a => a.project_id === req.params.project_id);
  res.json({ total: subs.length, subscriptions: subs });
});

// Unsubscribe
router.delete('/subscriptions/:id', (req, res) => {
  const idx = db.alerts.findIndex(a => a.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Subscription not found' });
  db.alerts.splice(idx, 1);
  res.json({ deleted: true });
});

// Send a test alert
router.post('/test', async (req, res) => {
  const { email, project_id } = req.body;
  if (!email) return res.status(400).json({ error: 'email required' });
  const project = project_id ? db.projects[project_id] : Object.values(db.projects)[0];
  await sendTestAlert(email, project?.name || 'Demo Project');
  res.json({ sent: true, to: email });
});

// Send project digest email (all permits + statuses)
router.post('/digest/:project_id', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'email required' });
  const project = db.projects[req.params.project_id];
  if (!project) return res.status(404).json({ error: 'Project not found' });
  const permits = Object.values(db.permits).filter(p => p.project_id === req.params.project_id);
  await sendProjectDigest(email, project, permits);
  res.json({ sent: true, to: email, permit_count: permits.length });
});

module.exports = router;
