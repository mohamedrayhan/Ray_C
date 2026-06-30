---
title: Ray-C CRM
emoji: 🛡️
colorFrom: purple
colorTo: indigo
sdk: docker
pinned: false
---

# Enterprise CRM for CCTV & Security Providers

A modular, highly scalable enterprise-grade CRM system designed for security solution providers.

## 🏗️ Architecture Stack
- **Backend**: FastAPI, SQLAlchemy, Alembic, Pydantic, Uvicorn, Python JWT (PyJWT / Passlib).
- **Frontend**: React (Vite + TypeScript), Tailwind CSS, Shadcn UI, React Router, TanStack Query, Axios.
- **Database / Auth / Storage**: Supabase (PostgreSQL, Auth, Storage bucket).

---

## 🚀 Supabase Setup Guide

Since you do not have Supabase set up, please follow these instructions:

1. **Create a Supabase Account & Project**:
   - Go to [Supabase](https://supabase.com/) and sign up / log in.
   - Click **New Project**, choose an organization, set a project name (e.g., `Ray-C-CRM`), and choose a secure Database Password.
   - Select a hosting region closest to your users.

2. **Retrieve Connection String & Keys**:
   - Go to **Project Settings** (gear icon) -> **Database**.
   - Copy the **Connection string** (URI format) under "Connection string" (use the Transaction or Session pooler string, e.g., `postgresql://postgres.[username]:[password]@aws-0-[region].pooler.supabase.com:5432/postgres`).
   - Go to **Project Settings** -> **API**.
   - Copy the `Project URL` and the `anon` public API key.

3. **Configure File Storage**:
   - Go to the **Storage** section in the Supabase sidebar.
   - Create a new bucket named `crm-attachments` (set it to Public or Private based on access needs; for site surveys, a Private bucket with signed URLs or public read is ideal).
   - Ensure the bucket policy allows authenticated users to insert/read objects.

---

## 🛠️ Phase 1: Project Foundation (Completed)
### Features Implemented
- [x] Documented Supabase project setup instructions.
- [x] Initialized React + Vite + TypeScript Frontend structure.
- [x] Integrated Tailwind CSS v4 engine and styled interface using dark backgrounds and vibrant accent gradients.
- [x] Setup React Router configuration with layout shells, loading skeletons, and role-driven viewports.
- [x] Implemented global `AuthContext` to manage tokens, sessions, and active users.
- [x] Configured Axios API client service (`src/services/api.ts`) with request/response interceptors to handle automatic JWT refresh token cycles.
- [x] Built the role-specific mock dashboard views (Admin, Sales, Engineer) with quick toggles for evaluation.
- [x] Setup FastAPI Backend structure with `main.py` entrypoint.
- [x] Integrated user's unique Supabase project reference (`wpfaebfkqmrwnssoegux`) into database connections.

---

## 🛠️ Phase 2: Database & Authentication (Completed)
### Features Implemented
- [x] **Relational Schema**: Created normalized SQLAlchemy models (`users`, `roles`, `permissions`, and many-to-many `role_permissions`) supporting full role-based access control.
- [x] **Alembic Migrations**: Setup Alembic migrations framework and applied the database schemas directly to the live Supabase PostgreSQL database.
- [x] **Password Security**: Implemented password hashing and verification using secure `bcrypt` functions directly.
- [x] **JWT Service**: Developed token generation logic using `python-jose` for short-lived access tokens (containing user roles and permissions) and long-lived refresh tokens.
- [x] **Service & Repository Layers**: Wrote generic `BaseRepository` and specific repositories (`user_repo`, `role_repo`, `permission_repo`). Created `AuthService` handling transactions.
- [x] **RBAC Guards & API Middleware**: Built `PermissionChecker` dependencies in FastAPI to enforce database-driven permission checks on routes.
- [x] **Database Seed**: Wrote and executed [seed.py](file:///C:/Users/moham/Projects/Ray_C/backend/app/seed.py) populating 10 default enterprise roles, 16 key system permissions, and creating a default administrator account.

---

## 🛠️ Phase 3: Core CRM Modules (Completed)
### Features Implemented
- [x] **CRM Relational Models**: Designed and migrated database structures for `customers`, `contacts`, `lead_sources`, `leads`, and `lead_notes` in [crm.py](file:///C:/Users/moham/Projects/Ray_C/backend/app/models/crm.py).
- [x] **Database Seeding**: Expanded the seeder framework to support populate campaign lead source types (Website, Walk-in, Google Ads, etc.).
- [x] **User Management APIs**: Configured User Directory API routes in [users.py](file:///C:/Users/moham/Projects/Ray_C/backend/app/api/v1/users.py) to manage employee profiles and suspend logins.
- [x] **Customer Management APIs**: Created endpoints in [customers.py](file:///C:/Users/moham/Projects/Ray_C/backend/app/api/v1/customers.py) to support transaction-safe creations of accounts alongside inline contacts mapping.
- [x] **Lead Pipeline APIs**: Wrote pipeline lifecycle routers in [leads.py](file:///C:/Users/moham/Projects/Ray_C/backend/app/api/v1/leads.py) including status updates and note log additions.
- [x] **Enterprise Views**: Built premium frontend viewports in React:
  - [Users.tsx](file:///C:/Users/moham/Projects/Ray_C/frontend/src/pages/Users.tsx): Interactive directories with registration modal dialogs and Delete actions.
  - [Customers.tsx](file:///C:/Users/moham/Projects/Ray_C/frontend/src/pages/Customers.tsx): Search tables and contact person registries.
  - [Leads.tsx](file:///C:/Users/moham/Projects/Ray_C/frontend/src/pages/Leads.tsx): Lead scheduler pipelines, status controls, and interaction logging feeds.

---

## 🛠️ Phase 4: Sales Workflow (Completed)
### Features Implemented
- [x] **Sales Schema**: Created and migrated SQLAlchemy tables for `appointments`, `site_surveys`, `proposals`, `proposal_items`, and `orders` in [crm_sales.py](file:///C:/Users/moham/Projects/Ray_C/backend/app/models/crm_sales.py) using Alembic revision `e7bd805dcca6`.
- [x] **Pydantic Validation**: Built Pydantic schemas validating Appointments creation/update, Site Survey logs, Proposals item-line quotes, and Order conversion rules in [crm_sales.py](file:///C:/Users/moham/Projects/Ray_C/backend/app/schemas/crm_sales.py).
- [x] **Sales Transaction Services**: Wrote CRM Sales Business Services in [crm_sales.py](file:///C:/Users/moham/Projects/Ray_C/backend/app/services/crm_sales.py) handling:
  - Generating serial numbers (`PROP-YYYY-XXXX`, `ORD-YYYY-XXXX`).
  - Calculating totals with 18% GST CGST/SGST tax addition.
  - Automatically inserting status change notes inside Lead Activity feed histories.
  - Advancing lead status automatically (e.g., when a survey is logged, lead advances to `Site Survey`; when a proposal is built, it advances to `Proposal Sent`; when order is confirmed, lead advances to `Won`).
- [x] **API Endpoints Routing**: Created and registered REST API routes in [crm_sales.py](file:///C:/Users/moham/Projects/Ray_C/backend/app/api/v1/crm_sales.py) and linked it inside [main.py](file:///C:/Users/moham/Projects/Ray_C/backend/app/main.py).
- [x] **Sales Portal Views**:
  - [Appointments.tsx](file:///C:/Users/moham/Projects/Ray_C/frontend/src/pages/Appointments.tsx): Interactive agenda schedule deck.
  - [SiteSurveys.tsx](file:///C:/Users/moham/Projects/Ray_C/frontend/src/pages/SiteSurveys.tsx): Equipment checklist checklists sheets.
  - [Proposals.tsx](file:///C:/Users/moham/Projects/Ray_C/frontend/src/pages/Proposals.tsx): Line item quote builders with profit margin checks, GST totals, print options, and Convert to Won Order actions.
  - [Orders.tsx](file:///C:/Users/moham/Projects/Ray_C/frontend/src/pages/Orders.tsx): Confirmed contract orders pipeline boards.

---

## 🛠️ Phase 5: Project Execution (Completed)
### Features Implemented
- [x] **Relational Schema**: Created database models for `projects`, `project_checklists`, and `handover_signoffs` in [crm_sales.py](file:///C:/Users/moham/Projects/Ray_C/backend/app/models/crm_sales.py).
- [x] **Database Migration**: Applied Alembic database migration head revision `6ed3459465e3` to register the new tables.
- [x] **Pydantic Validation**: Created Pydantic validators in [crm_execution.py](file:///C:/Users/moham/Projects/Ray_C/backend/app/schemas/crm_execution.py).
- [x] **Business Transaction Services**: Implemented the project execution coordinator in [crm_execution.py](file:///C:/Users/moham/Projects/Ray_C/backend/app/services/crm_execution.py):
  - Standard CCTV deployment checklist auto-seeding.
  - Dispatching/scheduling dispatches to technicians, automatically updating Order statuses.
  - Toggling checklist items, generating audit note trails in the lead timeline history.
  - Creating digital Handover Certificates and Signoffs, moving both Order and Project to `Completed`.
- [x] **REST API Routes**: Configured REST routes in [crm_execution.py](file:///C:/Users/moham/Projects/Ray_C/backend/app/api/v1/crm_execution.py) and registered it inside [main.py](file:///C:/Users/moham/Projects/Ray_C/backend/app/main.py).
- [x] **Client-Side Views**:
  - [Projects.tsx](file:///C:/Users/moham/Projects/Ray_C/frontend/src/pages/Projects.tsx): Manager's project dispatch dashboard.
  - [Handover.tsx](file:///C:/Users/moham/Projects/Ray_C/frontend/src/pages/Handover.tsx): Installation tasks checklist board with interactive HTML5 digital signature pad, satisfaction sliders, and certificate details.
- [x] **Vite Setup**: Hooked views inside [index.tsx](file:///C:/Users/moham/Projects/Ray_C/frontend/src/routes/index.tsx) and [Sidebar.tsx](file:///C:/Users/moham/Projects/Ray_C/frontend/src/components/layout/Sidebar.tsx).

---

## 📖 Change Log (Incremental Updates)
### 2026-06-28 (Update 12)
- Implemented Phase 5: Project Execution.
- Created SQLAlchemy models for projects, project checklists, and handover signoffs.
- Migrated database schema to Supabase using Alembic revision `6ed3459465e3`.
- Set up API routes, repositories, and services on FastAPI.
- Implemented React viewports for Projects scheduling page and Handover canvas signature board.
- Successfully built frontend production bundle.
- Integrated automatic project creation upon order won confirmation.
