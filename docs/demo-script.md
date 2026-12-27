# CloudWise — 2 to 3 Minute Hackathon Demo Script

## 0:00 – 0:25 · Introduction & Problem Statement
- Open the **Overview Dashboard** (`/`).
- *"Hi judges! I built **CloudWise**, an intelligent cloud service model and cost advisor for startups on **ABES Cloud** (Problem 2). It uses a single central rate card (`src/config/cloud.config.ts`) and zero paid APIs."*
- Briefly toggle **Light/Dark Mode** and point out the clean KPI cards: Recommended Model, Monthly Cost, Hybrid Mix, and SLA Breach Hours.

## 0:25 – 0:55 · Workload Estimator & Deterministic Rules
- Click **Workload Estimator** (`/estimator`).
- Switch between two templates:
  1. **College ERP** → Sensitive data stays on campus + cloud processing permitted → recommends **Hybrid Cloud** (never recommends pure SaaS!).
  2. **Healthcare Portal** → Data stays on campus, cloud processing disallowed → recommends **Private Cloud / On-Premise**.
  3. **Startup Website** → Suitable for SaaS, no OS control, no residency limit → recommends **SaaS (Public Cloud)**.
- Edit one hour of traffic in the 24-hour grid and watch the chart and costs update immediately.

## 0:55 – 1:30 · Elasticity Simulator & Hybrid Optimizer
- Open **Elasticity Simulator** (`/simulator`).
- Point out the **1-hour scale-up delay**, red **SLA breach dots**, and separate **Ideal Elastic** vs **Actual Simulated Billed** costs (under-provisioning is never disguised as savings).
- Switch to **PaaS** to show the `+1 instance/hour` scaling cap.
- Scroll down to the **Hybrid Pricing Optimizer** (Bonus): show the exact Reserved + On-Demand combination beating both pure On-Demand and pure Reserved.

## 1:30 – 2:00 · Break-Even, Rate Card & How We Decide
- Open **Break-even Analysis** (`/break-even`) — slide the horizon slider and explain that **upfront hardware CapEx (₹2,40,000/server)** is never double-counted with amortized monthly fees.
- Quickly open **How We Decide** (`/how-we-decide`) — show the exact rule IDs triggered by the active workload.

## 2:00 – 2:40 · Persistence, Sharing, PDF Export & `/health`
- Open **Saved Scenarios** (`/scenarios`) and **Compare Scenarios** (`/compare`).
- Click **Export PDF** to download a complete scenario report.
- Open `/health` in a new tab to show `{ "roll_no": "...", "problem": 2, "commit": "..." }`.
- Wrap up: *"All core calculations are tested with Vitest, validated with Zod, and deployed on free-tier Vercel + Neon PostgreSQL."*
