'use strict';

const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../services/database');

const router = express.Router();

// Create a construction project
router.post('/', (req, res) => {
  const { name, address, owner_name, owner_email, general_contractor, description } = req.body;
  if (!name || !address || !owner_email) {
    return res.status(400).json({ error: 'name, address, and owner_email are required' });
  }

  const project = {
    id: uuidv4(),
    name,
    address,
    owner_name: owner_name || null,
    owner_email,
    general_contractor: general_contractor || null,
    description: description || null,
    status: 'active',
    created_at: new Date().toISOString(),
    permit_count: 0,
  };

  db.projects[project.id] = project;
  res.status(201).json(project);
});

// List all projects
router.get('/', (req, res) => {
  const projects = Object.values(db.projects).map(p => ({
    ...p,
    permit_count: Object.values(db.permits).filter(pm => pm.project_id === p.id).length,
  }));
  res.json({ total: projects.length, projects });
});

// Get a project with all its permits
router.get('/:id', (req, res) => {
  const project = db.projects[req.params.id];
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const permits = Object.values(db.permits).filter(p => p.project_id === req.params.id);
  const statusSummary = permits.reduce((acc, p) => {
    acc[p.status] = (acc[p.status] || 0) + 1;
    return acc;
  }, {});

  res.json({ ...project, permits, status_summary: statusSummary });
});

// Update project
router.patch('/:id', (req, res) => {
  const project = db.projects[req.params.id];
  if (!project) return res.status(404).json({ error: 'Project not found' });
  const allowed = ['name', 'address', 'owner_name', 'owner_email', 'general_contractor', 'description', 'status'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) project[key] = req.body[key];
  }
  res.json(project);
});

// Delete project (and its permits)
router.delete('/:id', (req, res) => {
  if (!db.projects[req.params.id]) return res.status(404).json({ error: 'Project not found' });
  delete db.projects[req.params.id];
  for (const [pid, permit] of Object.entries(db.permits)) {
    if (permit.project_id === req.params.id) {
      delete db.permits[pid];
      delete db.history[pid];
    }
  }
  res.json({ deleted: true });
});

// Get project dashboard — all projects with permit counts and alerts
router.get('/dashboard/summary', (req, res) => {
  const allPermits = Object.values(db.permits);
  const summary = {
    total_projects: Object.keys(db.projects).length,
    total_permits: allPermits.length,
    by_status: allPermits.reduce((acc, p) => {
      acc[p.status] = (acc[p.status] || 0) + 1;
      return acc;
    }, {}),
    recently_changed: allPermits
      .filter(p => p.last_status_change)
      .sort((a, b) => new Date(b.last_status_change) - new Date(a.last_status_change))
      .slice(0, 5)
      .map(p => ({
        permit_id: p.id,
        project_name: db.projects[p.project_id]?.name,
        permit_type: p.permit_type,
        status: p.status,
        previous_status: p.previous_status,
        changed_at: p.last_status_change,
      })),
    needs_action: allPermits
      .filter(p => ['rejected', 'correction_required', 'expired'].includes(p.status))
      .map(p => ({
        permit_id: p.id,
        project_name: db.projects[p.project_id]?.name,
        permit_type: p.permit_type,
        status: p.status,
        jurisdiction: p.jurisdiction,
      })),
  };
  res.json(summary);
});

module.exports = router;
