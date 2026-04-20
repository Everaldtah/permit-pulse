'use strict';

const nodemailer = require('nodemailer');
const db = require('./database');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!process.env.SMTP_USER) return null;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: false,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transporter;
}

async function sendMail(to, subject, html) {
  const mail = getTransporter();
  if (!mail) {
    console.log(`[EMAIL] Would send to ${to}: ${subject}`);
    return;
  }
  await mail.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    html,
  });
  console.log(`[EMAIL] Sent: ${subject} → ${to}`);
}

const STATUS_EMOJI = {
  submitted: '📋',
  under_review: '🔍',
  pending_inspection: '🏗️',
  inspection_scheduled: '📅',
  approved: '✅',
  issued: '🎉',
  correction_required: '📝',
  rejected: '❌',
  expired: '⏰',
  closed: '🔒',
};

const STATUS_COLOR = {
  approved: '#22c55e',
  issued: '#16a34a',
  rejected: '#ef4444',
  correction_required: '#f97316',
  expired: '#dc2626',
  under_review: '#3b82f6',
  pending_inspection: '#8b5cf6',
  inspection_scheduled: '#6366f1',
  submitted: '#6b7280',
  closed: '#374151',
};

async function sendStatusChangeAlert(project, permit, fromStatus, toStatus) {
  const subscribers = db.alerts.filter(s =>
    s.project_id === project.id &&
    (!s.permit_types || s.permit_types.includes(permit.permit_type))
  );

  if (!subscribers.length) {
    // Always alert project owner
    subscribers.push({ email: project.owner_email, name: project.owner_name || 'Team' });
  }

  const emoji = STATUS_EMOJI[toStatus] || '🔔';
  const color = STATUS_COLOR[toStatus] || '#374151';
  const needsAction = ['correction_required', 'rejected', 'expired'].includes(toStatus);

  const html = `
    <html><body style="font-family:sans-serif;max-width:600px;margin:0 auto">
      <div style="background:${color};color:white;padding:16px;border-radius:8px 8px 0 0">
        <h2 style="margin:0">${emoji} Permit Status Update</h2>
        <p style="margin:4px 0 0">${project.name}</p>
      </div>
      <div style="border:1px solid #e5e7eb;border-top:none;padding:20px;border-radius:0 0 8px 8px">
        <table style="width:100%;border-collapse:collapse">
          <tr><td style="padding:6px 0;color:#6b7280;width:140px">Project</td><td><strong>${project.name}</strong></td></tr>
          <tr><td style="padding:6px 0;color:#6b7280">Address</td><td>${project.address}</td></tr>
          <tr><td style="padding:6px 0;color:#6b7280">Permit Type</td><td>${permit.permit_type.replace('_', ' ').toUpperCase()}</td></tr>
          <tr><td style="padding:6px 0;color:#6b7280">Jurisdiction</td><td>${permit.jurisdiction}</td></tr>
          <tr><td style="padding:6px 0;color:#6b7280">Permit #</td><td>${permit.permit_number || 'Pending'}</td></tr>
          <tr><td style="padding:6px 0;color:#6b7280">Previous Status</td><td>${(STATUS_EMOJI[fromStatus] || '') + ' ' + fromStatus.replace(/_/g, ' ')}</td></tr>
          <tr><td style="padding:6px 0;color:#6b7280">New Status</td><td><strong style="color:${color}">${emoji} ${toStatus.replace(/_/g, ' ').toUpperCase()}</strong></td></tr>
          <tr><td style="padding:6px 0;color:#6b7280">Updated</td><td>${new Date().toLocaleString()}</td></tr>
          ${permit.notes ? `<tr><td style="padding:6px 0;color:#6b7280">Notes</td><td>${permit.notes}</td></tr>` : ''}
        </table>
        ${needsAction ? `
          <div style="background:#fef3c7;border:1px solid #f59e0b;padding:12px;border-radius:6px;margin-top:16px">
            <strong>⚠️ Action Required</strong>
            <p style="margin:4px 0 0">This permit requires your attention. Log into your permit portal to respond.</p>
            ${permit.jurisdiction_portal_url ? `<a href="${permit.jurisdiction_portal_url}" style="color:#b45309">Open Permit Portal →</a>` : ''}
          </div>` : ''}
        <hr style="margin:20px 0">
        <p style="color:#9ca3af;font-size:12px">Sent by Permit Pulse — construction permit tracking made easy.</p>
      </div>
    </body></html>`;

  for (const sub of subscribers) {
    await sendMail(sub.email, `${emoji} Permit Update: ${permit.permit_type} → ${toStatus.replace(/_/g, ' ')} | ${project.name}`, html);
  }
}

async function sendTestAlert(email, projectName) {
  const html = `
    <html><body style="font-family:sans-serif;max-width:600px;margin:0 auto">
      <h2>✅ Permit Pulse Alert Test</h2>
      <p>This is a test alert from <strong>Permit Pulse</strong>.</p>
      <p>You are subscribed to permit status alerts for <strong>${projectName}</strong>.</p>
      <p>When a permit status changes, you'll receive a notification like this one.</p>
      <hr>
      <p style="color:#9ca3af;font-size:12px">Permit Pulse — construction permit tracking.</p>
    </body></html>`;
  await sendMail(email, `✅ Permit Pulse — Alert Test for ${projectName}`, html);
}

async function sendProjectDigest(email, project, permits) {
  const byStatus = permits.reduce((acc, p) => {
    acc[p.status] = (acc[p.status] || 0) + 1;
    return acc;
  }, {});

  const rows = permits.map(p =>
    `<tr>
      <td style="padding:8px;border-bottom:1px solid #f3f4f6">${p.permit_type.replace(/_/g, ' ')}</td>
      <td style="padding:8px;border-bottom:1px solid #f3f4f6">${p.jurisdiction}</td>
      <td style="padding:8px;border-bottom:1px solid #f3f4f6">${p.permit_number || '—'}</td>
      <td style="padding:8px;border-bottom:1px solid #f3f4f6"><span style="color:${STATUS_COLOR[p.status] || '#374151'}">${STATUS_EMOJI[p.status] || ''} ${p.status.replace(/_/g, ' ')}</span></td>
      <td style="padding:8px;border-bottom:1px solid #f3f4f6">${p.expected_approval_date || '—'}</td>
    </tr>`
  ).join('');

  const html = `
    <html><body style="font-family:sans-serif;max-width:700px;margin:0 auto">
      <h2>🏗️ Permit Status Digest — ${project.name}</h2>
      <p>${project.address}</p>
      <p><strong>Total Permits:</strong> ${permits.length}</p>
      <table style="width:100%;border-collapse:collapse">
        <tr style="background:#f9fafb">
          <th style="padding:8px;text-align:left;font-size:12px">Type</th>
          <th style="padding:8px;text-align:left;font-size:12px">Jurisdiction</th>
          <th style="padding:8px;text-align:left;font-size:12px">Permit #</th>
          <th style="padding:8px;text-align:left;font-size:12px">Status</th>
          <th style="padding:8px;text-align:left;font-size:12px">Expected Approval</th>
        </tr>
        ${rows}
      </table>
      <hr style="margin:20px 0">
      <p style="color:#9ca3af;font-size:12px">Permit Pulse — Never lose track of a permit again.</p>
    </body></html>`;

  await sendMail(email, `🏗️ Permit Digest: ${project.name} — ${permits.length} permits`, html);
}

module.exports = { sendStatusChangeAlert, sendTestAlert, sendProjectDigest };
