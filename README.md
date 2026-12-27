# CloudWise — Intelligent Cloud Service Model & Cost Advisor

## 1. Project Overview

- **Project Name:** CloudWise
- **Student Name:** `<YOUR_FULL_NAME>`
- **University Roll Number:** `<YOUR_UNIVERSITY_ROLL_NUMBER>`
- **Institution:** ABES Engineering College
- **Event & Problem:** Cloud Hackathon 2026 — Problem 2
- **Summary (≤ 15 words):** Advises startups on cloud models, costs, elastic scaling, hybrid pricing, and break-even analysis.

CloudWise helps startups and institutions evaluate ABES Cloud options using transparent formulas, deterministic rule-based recommendations, 24-hour elasticity simulations with a mandatory 1-hour scale-up delay, persistent scenario sharing on Neon PostgreSQL, side-by-side comparison, hybrid reserved/on-demand optimization, break-even analysis, and PDF report export.

---

## 2. System Parameters & Configuration File Location

All pricing, capacities, system parameters, and billing policy flags live in **one single source of truth**:

`src/config/cloud.config.ts`

### ABES Cloud Rate Card

| Resource | Price | Capacity |
|---|---|---|
| IaaS Small VM (2 vCPU, 4 GB RAM) | ₹4/hour | 100 req/s (eff. 70 req/s) |
| IaaS Medium VM (4 vCPU, 8 GB RAM) | ₹8/hour | 200 req/s (eff. 140 req/s) |
| IaaS Large VM (8 vCPU, 16 GB RAM) | ₹16/hour | 400 req/s (eff. 280 req/s) |
| Reserved IaaS | 40% discount (× 0.60) | Same as corresponding VM |
| PaaS Instance | ₹6/hour | 150 req/s (eff. 105 req/s) |
| SaaS | ₹150/user/month | Unlimited |
| On-Premise Server | ₹2,40,000 one-time | 400 req/s (eff. 280 req/s) |
| On-Premise Maintenance | ₹3,000/server/month | — |
| Storage | ₹2/GB/month | — |
| Data Transfer Out | ₹5/GB | — |

### System Parameters

- Target utilization: `70%`
- Minimum instances: `1`
- Scale-up delay: `1 hour` (PaaS adds at most `1 instance/hour`)
- Hours/day: `24`, Days/month: `30`, Hours/month: `720`
- On-premise amortization period: `36 months`
- Configuration version: `2026.1.0`

### Cost Policy Assumptions

- Storage (`₹2/GB/month`) and outbound data transfer (`₹5/GB`) apply to **IaaS** and **PaaS**.
- **SaaS** treats storage and outbound transfer as included in the `₹150/user/month` subscription.
- **On-premise** hosting treats local storage and transfer as having no additional specified charges.
- Baseline monthly compute uses **required instance-hours × 30 days**. Actual billed instance-hours under delayed scaling are shown separately in the Elasticity Simulator so SLA breaches are never disguised as savings.
- Break-even analysis uses **upfront hardware cost + monthly maintenance** and never double-counts amortized hardware costs.

---

## 3. Technical Architecture & Cloud Service Models

Architecture diagram file: [`docs/architecture.svg`](docs/architecture.svg)

```text
User Browser
     ↓ HTTPS
Vercel / Next.js Frontend (App Router, React, Tailwind CSS, shadcn/ui, Recharts)
     ↓ REST JSON (Zod validated, ≤ 64 KB)
Next.js Serverless REST API (Route Handlers)
     ├── Optional → Hugging Face Free Inference API (server-side key only)
     ↓
Pure Cloud Calculation & Recommendation Engine (stateless TypeScript)
     ↓ Prisma ORM (pooled serverless connection)
Neon PostgreSQL (saved & shareable scenarios)
```

### Cloud Principles Demonstrated

- **Service Models:** Evaluates **IaaS** (VM control), **PaaS** (managed runtime), and **SaaS** (turnkey per-user subscription).
- **Deployment Models:** Recommends **Public**, **Private**, **Hybrid**, or **Community Cloud** strictly respecting data residency and control rules.
- **Stateless Architecture:** Zero important state stored in server memory or local disk.
- **Elasticity & Measured Service:** Models 1-hour scale-up delay, SLA breaches, over-provisioning waste, and exact INR billing.

---

## 4. Proof of Zero-Cost Deployment

| Service | Tier | Cost | Credit Card Required |
|---|---|---|---|
| Vercel | Hobby | ₹0 / $0 | No |
| Neon PostgreSQL | Free Tier | ₹0 / $0 | No |
| GitHub | Free Public Repo | ₹0 / $0 | No |
| Optional Hugging Face AI | Free Inference Tier | ₹0 / $0 | No |

> Replace placeholders below once deployed and verified:
> - Vercel Billing Screenshot: `<ADD_SCREENSHOT_LINK_OR_PATH>`
> - Neon Usage Screenshot: `<ADD_SCREENSHOT_LINK_OR_PATH>`

---

## 5. Scaling Strategy for 800 Concurrent Users

1. **How Serverless Elasticity Handles Load:** Vercel Edge/Serverless functions auto-scale horizontally per request while static assets and app shells are cached at the CDN edge.
2. **What Fails First:** Database connections on Neon Free Tier (pooled connection limit) and cold-start latency during sudden bursts.
3. **Database Connection Management:** `DATABASE_URL` uses Neon's PgBouncer connection pooler (`-pooler` hostname), and Prisma uses a global singleton (`src/server/db.ts`).
4. **Free-Tier Quotas to Monitor:** Vercel Hobby bandwidth/invocation limits, Neon Free storage (0.5 GB) and compute hours, and optional AI API rate limits.
5. **Recommended Improvements at Scale:**
   - Keep pure calculations client-side/stateless (already implemented — calculations do not touch the DB!).
   - Add read caching (`Cache-Control` / CDN) for public read-only `/scenario/[id]` pages.
   - Add rate limiting on `POST /api/scenarios` and `POST /api/ai/parse-workload`.
   - Upgrade to Neon Launch/Scale or add Read Replicas if persistent writes grow substantially.

---

## 6. Local Setup & Complete API Documentation

### Prerequisites

- Node.js 20+ (tested on Node 24)
- `pnpm` 9+ (tested on pnpm 12)
- Free Neon PostgreSQL account (optional for local calculation; required for saved scenarios)

### Setup Steps

```bash
git clone <YOUR_GITHUB_REPO_URL>
cd cloudwise
pnpm install
cp .env.example .env
# Fill in DATABASE_URL, DIRECT_URL, STUDENT_ROLL_NUMBER, APP_COMMIT_SHA
pnpm exec prisma generate
pnpm exec prisma migrate deploy
pnpm run dev
```

### Verification Commands

```bash
pnpm run typecheck
pnpm run lint
pnpm run test:run
pnpm run build
```

### REST API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Returns `{ roll_no, problem: 2, commit }` from real env vars |
| `POST` | `/api/estimate` | Full cost breakdown, recommendation, elasticity, hybrid optimizer & break-even |
| `GET` | `/api/scenarios` | Search/filter public saved scenarios (`?q=&type=`) |
| `POST` | `/api/scenarios` | Validate, compute server-side, and persist a scenario |
| `GET` | `/api/scenarios/{id}` | Fetch a single read-only scenario by UUID |
| `DELETE` | `/api/scenarios/{id}` | Delete a PIN-protected scenario (`x-owner-pin` header) |
| `POST` | `/api/scenarios/{id}/duplicate` | Duplicate an existing scenario |
| `POST` | `/api/compare` | Compare two saved scenario UUIDs or two inline workloads |
| `POST` | `/api/simulate` | Standalone 24-hour elasticity simulation |
| `POST` | `/api/optimize` | Standalone hybrid Reserved + On-Demand optimizer |
| `POST` | `/api/break-even` | Standalone cloud vs on-premise break-even timeline |
| `POST` | `/api/ai/parse-workload` | Optional Hugging Face natural-language parser (returns 503 if no key) |

#### Example `GET /health` Response

```json
{
  "roll_no": "YOUR_UNIVERSITY_ROLL_NUMBER",
  "problem": 2,
  "commit": "a1b2c3d"
}
```

#### Example `POST /api/estimate` Request

```json
{
  "scenarioName": "Campus ERP Baseline",
  "applicationName": "ABES Campus ERP",
  "applicationType": "College ERP",
  "users": 2000,
  "storageGb": 250,
  "dataTransferGb": 400,
  "requiresOsControl": false,
  "dataMustStayOnCampus": true,
  "suitableForSaas": false,
  "sharedAcrossInstitutions": false,
  "cloudProcessingPermitted": true,
  "hourlyTraffic": [10,8,6,5,8,15,35,85,190,310,290,260,210,270,320,280,220,140,95,70,50,35,22,14]
}
```

Interactive examples are also built into the app at `/api-docs`.

### Deployment Instructions (Vercel + Neon)

1. Create a free database on [Neon](https://neon.tech) and copy both the **pooled** (`DATABASE_URL`) and **direct** (`DIRECT_URL`) connection strings.
2. Push your genuine repository commits to a public **GitHub** repo.
3. Import the repo into **Vercel Hobby**.
4. Add environment variables in Vercel Project Settings:
   - `DATABASE_URL`
   - `DIRECT_URL`
   - `STUDENT_ROLL_NUMBER`
   - *(Optional)* `HUGGINGFACE_API_KEY`
   - *(Vercel automatically sets `VERCEL_GIT_COMMIT_SHA`, read by `/health`!)*
5. Run `pnpm exec prisma migrate deploy` once against your Neon `DIRECT_URL`.
6. Deploy and verify `https://<your-app>.vercel.app/health`.

---

## 7. Important Links

- **Live Deployment:** `<ADD_VERCEL_URL>`
- **Health Endpoint:** `<ADD_VERCEL_URL>/health`
- **GitHub Repository:** `<ADD_GITHUB_REPO_URL>`
- **Demo Video / Script:** [`docs/demo-script.md`](docs/demo-script.md)
- **Architecture Diagram:** [`docs/architecture.svg`](docs/architecture.svg)

---

## 8. Declaration of Individual Work & AI Tools Used

I, **`<YOUR_FULL_NAME>`** (Roll No: **`<YOUR_UNIVERSITY_ROLL_NUMBER>`**), declare that I have reviewed, understood, and tested the CloudWise implementation submitted for Cloud Hackathon 2026 (Problem 2).

- **AI Tools Used:** `<LIST_AI_TOOLS_ACTUALLY_USED_AND_HOW>`
- All commits submitted to GitHub will be made genuinely through my own account during the hackathon window.
