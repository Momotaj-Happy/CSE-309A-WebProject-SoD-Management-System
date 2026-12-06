# Departmental SoD (Student on Duty) Management System

A full-stack web application built for **CSE 309** to streamline Student on Duty (SoD) scheduling, IRAS academic timetable parsing, conflict-free duty assignment, peer shift swaps, and multi-tier monthly stipend billing with full audit trails.

## Tech Stack
- **Backend**: FastAPI, SQLAlchemy ORM (SQLite by default; PostgreSQL supported via `DATABASE_URL`), PyJWT, Pydantic v2
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons

---

## Quick Setup & Run

### 1. Backend (SQLite default or PostgreSQL)
```bash
cd back-end
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Default: SQLite (auto-creates back-end/sod.db and seeds demo data)
uvicorn main:app --reload --port 8000

# Optional: PostgreSQL
# export DATABASE_URL="postgresql://user:password@localhost:5432/sod_db"
# uvicorn main:app --reload --port 8000
```
API docs are available at `http://localhost:8000/docs`.

### 2. Frontend
```bash
cd front-end
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Demo Accounts

All seeded accounts use the password **`Password123!`** (you can sign in with either **Email** or **Department ID**, or use the one-click Demo Role buttons on the Login page).

### Admin / Manager Accounts (2)
| Role | Name | Email | Department ID | Password |
| :--- | :--- | :--- | :--- | :--- |
| `DEPT_MGR` (Department Manager) | Prof. Charles Xavier | `deptmgr@sod.edu` | `DPM-2024-301` | `Password123!` |
| `LAB_MGR` (Lab Manager) | Sarah Connor | `labmgr@sod.edu` | `LBM-2024-201` | `Password123!` |

### Standard Accounts (4)
| Role | Name | Email | Department ID | Password |
| :--- | :--- | :--- | :--- | :--- |
| `STUDENT` (SoD) | Momotaj Happy | `student@sod.edu` | `SOD-2024-001` | `Password123!` |
| `STUDENT` (SoD) | Ariana Rahman | `student2@sod.edu` | `SOD-2024-002` | `Password123!` |
| `STUDENT` (SoD) | Tanvir Hasan | `student3@sod.edu` | `SOD-2024-003` | `Password123!` |
| `FACULTY` (Faculty Member) | Dr. Zaid Fahad | `faculty@sod.edu` | `FAC-2024-101` | `Password123!` |

---

## Testing Instructions

### 1. IRAS Schedule Parser & Student Weekly Availability (`STUDENT`)
1. Sign in as **`student@sod.edu`** (`Password123!`).
2. Open **IRAS Parser** from the left sidebar and paste raw IRAS timetable text, for example:
   ```text
   Code	Name	Sec	Room	Time	Attendance*	Attendance %	Grade
   CSE204	Digital Logic Design	1	MK5006	ST:11:20-12:50	20 / 30	66.67 %	Z
   CSE309A	Web Programming	6	MK7006L	AR:14:40-16:10	16 / 21	76.19 %	Z
   ```
3. Click **Parse Schedule**, then click **Save Schedule to Profile**.
4. Open **Weekly Availability** to inspect the hourly (`08:00`–`19:00`) 7-day grid. Click any open cell to mark an unavailable slot (or click a trash icon to remove a course/slot).

### 2. Global Calendar & Conflict-Aware Duty Assignment (`FACULTY` / `LAB_MGR` / `DEPT_MGR`)
1. Sign in as **`faculty@sod.edu`** or **`deptmgr@sod.edu`** (`Password123!`).
2. Open **Global Calendar** in the sidebar and select **Momotaj Happy (`SOD-2024-001`)** (or **All Students Overview**).
3. Click any open hourly slot to open the pre-filled **Assign Duty from Calendar Slot** modal, enter a title/location, and click **Assign Duty**.
4. To verify conflict detection, try assigning a duty overlapping an enrolled class or unavailable slot (e.g., `PHY101` on Monday `09:00–11:00`) — the backend returns a `409 Conflict` alert inside the modal.
5. Open **Assign Tasks** to view the duty table or click **Export Duty CSV** to download `sod_duty_report.csv`.

### 3. Student Duty Status Updates & Peer Shift Swaps (`STUDENT`)
1. Sign in as **`student@sod.edu`** and open **My Duty Timetable**.
2. Switch between **List** (Upcoming & Active on top, Completed & Past on bottom) and **Calendar** (hourly grid with clickable duty blocks).
3. Click **Add Note** (optional), then **Start Duty** (`IN_PROGRESS`) or **Mark Completed** (`COMPLETED`).
4. On any `PENDING` duty, click **Request Swap**, enter a reason, and broadcast it.
5. Sign in as **`student2@sod.edu`**, open **Shift Swaps**, and click **Accept Shift** to take over the duty.

### 4. Monthly Billing Pipeline & Audit Trail (`STUDENT` → `FACULTY` → `DEPT_MGR`)
1. **Submit (`STUDENT`)**: Sign in as **`student@sod.edu`**, open **Monthly Billing**, select **July 2026 (`2026-07`)**, optionally edit hours, add a note, and click **Submit Monthly Bill**.
2. **Verify or Reject (`FACULTY`)**: Sign in as **`faculty@sod.edu`**, open **Bill Verification**, review the itemized duties, and click **Verify Bill** (or **Return / Reject**).
3. **Approve Payout (`DEPT_MGR`)**: Sign in as **`deptmgr@sod.edu`**, open **Financial Approvals**, review the verified bill, and click **Authorize Payout**.
4. **Audit Trail**: Check **Bill History & Audit Trail** in any billing console (and **Swap Audit Log** for Managers) to inspect every recorded action.

---

## Deploying to a VPS with Dokploy

### Option A (Recommended): Single-Stack Docker Compose
1. In Dokploy, create a **Compose** service pointing to this Git repository (`dev` or `main` branch) and set Compose Path to `./docker-compose.yml`.
2. In **Environment Variables**, set:
   ```env
   POSTGRES_USER=sod
   POSTGRES_PASSWORD=your_strong_db_password
   POSTGRES_DB=sod_db
   JWT_SECRET_KEY=your_long_random_jwt_secret
   VITE_API_BASE_URL=/api/v1
   ```
3. In **Domains**, attach your domain (e.g. `https://sod.yourdomain.com`) to the `frontend` service on port `80` (Nginx automatically proxies `/api/*` to `backend:8000` and serves the React SPA).
4. Click **Deploy** — PostgreSQL starts, FastAPI creates tables and seeds the 6 demo accounts automatically, and the frontend goes live.

### Option B: Separate Backend & Frontend Applications
1. **Database**: Create a PostgreSQL database in Dokploy and copy its internal connection string.
2. **Backend App**:
   - Build Type: **Dockerfile** (`back-end/Dockerfile`, Build Context: `./back-end`)
   - Port: `8000`
   - Env Vars: `DATABASE_URL=<postgres-connection-url>`, `JWT_SECRET_KEY=<random-secret>`
   - Domain: e.g. `https://api-sod.yourdomain.com`
3. **Frontend App**:
   - Build Type: **Dockerfile** (`front-end/Dockerfile`, Build Context: `./front-end`)
   - Port: `80`
   - Build Arg / Env: `VITE_API_BASE_URL=https://api-sod.yourdomain.com/api/v1`
   - Domain: e.g. `https://sod.yourdomain.com`

---

## Automated Tests & Build
```bash
# Backend unit & integration tests (isolated in-memory SQLite)
./back-end/.venv/bin/pytest back-end/tests/

# Frontend TypeScript & Vite production build
npm --prefix front-end run build
```
