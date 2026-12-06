# Departmental SoD Management System — Architecture & Lifecycle Explanations

Welcome to the **System Architecture & Data Flow Explanations** directory.

This section provides clear, step-by-step technical guides and visual Mermaid diagrams explaining how the full-stack web application operates from the browser UI down to backend services and back.

---

## 📚 Technical Explanation Guides

1. **[Full Lifecycle: Adding an Unavailable Time Slot](file:///Users/gm-ict/Documents/CSE-309A-WebProject-SoD-Management-System/explanation/unavailable-slot-lifecycle.md)**
   - Traces the full flow from React form submission (`handleSubmit` in `UnavailableSlotModal.tsx`) to API Client (`api.ts`), HTTP network transport, FastAPI Router (`routes/schedule.py`), Backend Service (`schedule_service.py`), in-memory storage (`_SCHEDULES_DB`), and back to UI re-rendering.
   - Includes full Mermaid sequence diagrams, component flowcharts, and backend processing pipelines.

---

## 🏗️ Architectural Layers Summary

```mermaid
graph TD
    A[React TypeScript Frontend] -->|HTTP Fetch + JWT Header| B[FastAPI Backend Router]
    B -->|Schema Validation & Auth Guard| C[Service Layer Logic]
    C -->|CRUD Operations| D[Data Persistence Store]
    D -->|Updated State| C
    C -->|Response Pydantic Model| B
    B -->|HTTP 200/201 JSON Response| A
```

### Layer Breakdown:
* **Frontend Layer (`front-end/src/`):** React components, TypeScript interfaces, Tailwind CSS styling, and `ApiClient` fetching wrapper.
* **API Router Layer (`back-end/api/routes/`):** FastAPI endpoints, REST path decorators, Pydantic request/response models, and JWT security guards.
* **Service Layer (`back-end/api/services/`):** Core business logic, conflict detection math, CSV export generation, and data state mutations.
* **Data Store Layer (`_SCHEDULES_DB` / SQLite):** In-memory dictionary databases and persistent entity records.
