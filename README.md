# 🏗️ Permit Pulse

> **Track every construction permit across every project. Get instant alerts when status changes.**

## Problem It Solves

Construction project managers waste hours every week calling permit offices to check application status. A delayed permit can stall an entire project, costing thousands per day in idle labor. Permit Pulse gives you a central dashboard to track every permit across all your active projects — building, electrical, plumbing, mechanical — and sends instant email alerts when any status changes (approved, rejected, correction required, inspection scheduled). Stop chasing permits. Start building.

## Features

- **Multi-project permit tracking** — Group permits by project with full history
- **Status change alerts** — Email notifications the moment a permit status changes
- **Action-required flags** — Immediately surface rejected, correction-required, and expired permits
- **Full audit history** — Complete timeline of every status change per permit
- **Alert subscriptions** — Multiple team members can subscribe to project alerts
- **Digest emails** — One-click project permit summary emailed to your team
- **Dashboard overview** — Portfolio-wide view of all permits and what needs action
- **Background monitor** — Hourly check cycle with permit portal URL integration hooks

## Supported Permit Types

`building` | `electrical` | `plumbing` | `mechanical` | `demolition` | `grading` | `other`

## Permit Status Flow

```
submitted → under_review → pending_inspection → inspection_scheduled → approved → issued → closed
                       ↘ correction_required ↗
                       ↘ rejected
                       ↘ expired
```

## Tech Stack

- **Backend:** Node.js + Express
- **Email:** Nodemailer (SMTP)
- **Database:** In-memory (MVP) — swap to MongoDB/PostgreSQL for production

## Installation

```bash
git clone https://github.com/Everaldtah/permit-pulse
cd permit-pulse
npm install
cp .env.example .env
# Edit .env with your credentials
```

## Usage

### Start the server
```bash
npm start
# or
npm run dev
```

### 1. Create a project
```bash
curl -X POST http://localhost:3001/projects \
  -H "X-API-Key: changeme" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Riverside Office Complex",
    "address": "450 Riverside Dr, Austin TX 78701",
    "owner_email": "pm@constructco.com",
    "general_contractor": "ConstructCo LLC"
  }'
```

### 2. Add permits to the project
```bash
curl -X POST http://localhost:3001/permits \
  -H "X-API-Key: changeme" \
  -H "Content-Type: application/json" \
  -d '{
    "project_id": "your-project-id",
    "permit_type": "building",
    "jurisdiction": "City of Austin",
    "application_date": "2026-01-15",
    "expected_approval_date": "2026-03-01",
    "status": "under_review"
  }'
```

### 3. Update permit status (when you get an update)
```bash
curl -X POST http://localhost:3001/permits/{permit_id}/status \
  -H "X-API-Key: changeme" \
  -H "Content-Type: application/json" \
  -d '{"status": "approved", "note": "Approved pending final inspection"}'
```

### 4. Subscribe to permit alerts
```bash
curl -X POST http://localhost:3001/alerts/subscribe \
  -H "X-API-Key: changeme" \
  -H "Content-Type: application/json" \
  -d '{"project_id": "your-project-id", "email": "superintendent@co.com", "name": "John"}'
```

### 5. Get project dashboard
```bash
curl http://localhost:3001/projects/dashboard/summary -H "X-API-Key: changeme"
```

### 6. Send permit digest
```bash
curl -X POST http://localhost:3001/alerts/digest/{project_id} \
  -H "X-API-Key: changeme" \
  -H "Content-Type: application/json" \
  -d '{"email": "pm@company.com"}'
```

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/projects` | Create a project |
| GET | `/projects` | List all projects |
| GET | `/projects/:id` | Get project + all permits |
| GET | `/projects/dashboard/summary` | Portfolio-wide dashboard |
| POST | `/permits` | Add a permit |
| GET | `/permits` | List permits (filterable) |
| POST | `/permits/:id/status` | Update permit status |
| GET | `/permits/:id/history` | Status change history |
| POST | `/alerts/subscribe` | Subscribe to alerts |
| POST | `/alerts/digest/:project_id` | Send permit digest email |

## Monetization Model

| Plan | Price | Features |
|------|-------|----------|
| Free | $0 | 1 project, 5 permits, manual tracking |
| Pro | $79/mo | 5 projects, unlimited permits, email alerts |
| Business | $199/mo | 20 projects, team alerts, weekly digest |
| Enterprise | $499/mo | Unlimited, permit portal API integrations, white-label |

**Target customers:** General contractors, construction PMs, real estate developers with 2+ active projects.

**Distribution:** Partner with construction management software (Procore, Buildertrend) as an integration, or sell directly via LinkedIn outreach to GCs.

## License

MIT
