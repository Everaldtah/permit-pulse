'use strict';

/**
 * Background monitor that periodically checks permit portal URLs for status updates.
 * In a real deployment, this would scrape or call jurisdiction APIs.
 * Here it provides the scaffold for integrating real permit portal APIs.
 */

const db = require('./database');
const { sendStatusChangeAlert } = require('./alertService');

const INTERVAL_MS = parseInt(process.env.MONITOR_INTERVAL_MS || '3600000'); // 1 hour

async function checkPermitStatus(permit) {
  // In production: call jurisdiction-specific API or scrape permit portal
  // e.g.: await fetchPermitPortal(permit.jurisdiction_portal_url)
  // For now, log which permits have portal URLs configured
  if (permit.jurisdiction_portal_url) {
    console.log(`[Monitor] Would check ${permit.jurisdiction} permit ${permit.permit_number || permit.id} at ${permit.jurisdiction_portal_url}`);
  }
  return null; // return new status string if changed, null if not
}

async function runMonitorCycle() {
  console.log(`[Monitor] Running permit check cycle at ${new Date().toISOString()}`);
  let checked = 0;
  let updated = 0;

  for (const permit of Object.values(db.permits)) {
    if (permit.status === 'issued' || permit.status === 'closed') continue;
    const newStatus = await checkPermitStatus(permit);
    if (newStatus && newStatus !== permit.status) {
      const project = db.projects[permit.project_id];
      const oldStatus = permit.status;
      permit.previous_status = oldStatus;
      permit.status = newStatus;
      permit.last_status_change = new Date().toISOString();
      db.history[permit.id] = db.history[permit.id] || [];
      db.history[permit.id].push({
        from_status: oldStatus,
        to_status: newStatus,
        timestamp: new Date().toISOString(),
        note: 'Auto-detected by monitor',
      });
      if (project) {
        await sendStatusChangeAlert(project, permit, oldStatus, newStatus).catch(console.error);
      }
      updated++;
    }
    checked++;
  }

  console.log(`[Monitor] Checked ${checked} permits, ${updated} status changes detected`);
}

function startMonitor() {
  console.log(`[Monitor] Starting — checking every ${INTERVAL_MS / 60000} minutes`);
  runMonitorCycle();
  setInterval(runMonitorCycle, INTERVAL_MS);
}

module.exports = { startMonitor, runMonitorCycle };
