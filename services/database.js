'use strict';

const db = {
  projects: {},     // project_id -> project
  permits: {},      // permit_id -> permit
  history: {},      // permit_id -> [status change events]
  alerts: [],       // alert subscriptions
};

module.exports = db;
