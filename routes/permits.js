'use strict';

const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../services/database');
const { sendStatusChangeAlert } = require('../services/alertService');

const router = express.Router();

const VALID_STATUSES = [
  'submitted', 'under_review', 'pending_inspection', 'inspection_scheduled',
  'approved', 'issued', 'correction_required', 'rejected', 'expired', 'closed',
];

// Add a permit to a project
router.post('/', (req, res) => {
  const {
    project_id, permit_type, jurisdiction, permit_number,
    application_date, expected_approval_date, status, notes,
    jurisdiction_portal_url, inspector_name, inspector_phone,
  } = req.body;

  if (!project_id || !permit_type || !jurisdiction) {
    return res.status(400).json({ error: 'project_id, permit_type, and jurisdiction are required' });
  }
  if (!db.projects[project_id]) {
    return res.status(404).json({ error: 'Project not found' });
  }

  const initialStatus = status || 'submitted';
  const permit = {
    id: uuidv4(),
    project_id,
    permit_type,            // building | electrical | plumbing | mechanical | demolition | grading | other
    jurisdiction,
    permit_number: permit_number || null,
    application_date: application_date || new Date().toISOString().split('T')[0],
    expected_approval_date: expected_approval_date || null,
    status: initialStatus,
    previous_status: null,
    last_status_change: null,
    notes: notes || null,
    jurisdiction_portal_url: jurisdiction_portal_url || null,
    inspector_name: inspector_name || null,
    inspector_phone: inspector_phone || null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  db.permits[permit.id] = permit;
  db.history[permit.id] = [{
    status: initialStatus,
    timestamp: new Date().toISOString(),
    note: 'Permit created',
  }];

  res.status(201).json(permit);
});

// List all permits (with filters)
router.get('/', (req, res) => {
  const { project_id, status, jurisdiction, permit_type } = req.query;
  let permits = Object.values(db.permits);
  if (project_id) permits = permits.filter(p => p.project_id === project_id);
  if (status) permits = permits.filter(p => p.status === status);
  if (jurisdiction) permits = permits.filter(p => p.jurisdiction.toLowerCase().includes(jurisdiction.toLowerCase()));
  if (permit_type) permits = permits.filter(p => p.permit_type === permit_type);
  res.json({ total: permits.length, permits });
});

// Get a permit with history
router.get('/:id', (req, res) => {
  const permit = db.permits[req.params.id];
  if (!permit) return res.status(404).json({ error: 'Permit not found' });
  const history = db.history[req.params.id] || [];
  const project = db.projects[permit.project_id];
  res.json({ ...permit, history, project_name: project?.name, project_address: project?.address });
});

// Update permit status — the core action (project manager logs a status update)
router.post('/:id/status', async (req, res) => {
  const { status, note, inspector_name, inspector_phone, expected_approval_date } = req.body;
  const permit = db.permits[req.params.id];

  if (!permit) return res.status(404).json({ error: 'Permit not found' });
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: `Invalid status. Valid: ${VALID_STATUSES.join(', ')}` });
  }

  const oldStatus = permit.status;
  const changed = oldStatus !== status;

  if (changed) {
    permit.previous_status = oldStatus;
    permit.status = status;
    permit.last_status_change = new Date().toISOString();
    db.history[permit.id] = db.history[permit.id] || [];
    db.history[permit.id].push({
      from_status: oldStatus,
      to_status: status,
      timestamp: new Date().toISOString(),
      note: note || null,
    });

    // Alert subscribers
    const project = db.projects[permit.project_id];
    if (project) {
      await sendStatusChangeAlert(project, permit, oldStatus, status).catch(console.error);
    }
  }

  if (inspector_name) permit.inspector_name = inspector_name;
  if (inspector_phone) permit.inspector_phone = inspector_phone;
  if (expected_approval_date) permit.expected_approval_date = expected_approval_date;
  if (note) permit.notes = note;
  permit.updated_at = new Date().toISOString();

  res.json({ permit, status_changed: changed });
});

// Update permit details
router.patch('/:id', (req, res) => {
  const permit = db.permits[req.params.id];
  if (!permit) return res.status(404).json({ error: 'Permit not found' });
  const allowed = ['permit_number', 'expected_approval_date', 'notes', 'jurisdiction_portal_url',
                   'inspector_name', 'inspector_phone'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) permit[key] = req.body[key];
  }
  permit.updated_at = new Date().toISOString();
  res.json(permit);
});

// Delete a permit
router.delete('/:id', (req, res) => {
  if (!db.permits[req.params.id]) return res.status(404).json({ error: 'Permit not found' });
  delete db.permits[req.params.id];
  delete db.history[req.params.id];
  res.json({ deleted: true });
});

// Get status history for a permit
router.get('/:id/history', (req, res) => {
  const permit = db.permits[req.params.id];
  if (!permit) return res.status(404).json({ error: 'Permit not found' });
  res.json({ permit_id: req.params.id, history: db.history[req.params.id] || [] });
});

module.exports = router;
