# Full Lifecycle Explanation: Adding an Unavailable Time Slot

This document explains the complete, end-to-end lifecycle of adding a **Custom Unavailable Time Slot** in the Departmental Student on Duty (SoD) Management System.

It traces every single step from the moment a student fills out the form in the React user interface, down through the API client, across the HTTP network layer, into the FastAPI router and backend service, updating the database, and returning all the way back to update the browser UI.

---

## 💡 Overview in Simple Terms

When a student knows they cannot perform duty shifts during specific hours (for example, *Sunday from 10:00 AM to 12:00 PM for Study Circle*):
1. **The Student** fills out a form in a pop-up modal and clicks **"Mark Unavailable"**.
2. **React (Frontend)** intercepts the submit event, packages the input data, attaches the student's secret login token (JWT), and sends it to the server.
3. **FastAPI (Backend)** receives the request, verifies the student's token, validates the time format, creates a new record in memory/database, and responds with **`201 Created`**.
4. **React (Frontend)** receives the success response, closes the modal, and refreshes the timetable grid so the student sees their new unavailable slot highlighted in red.

---

## 🗺️ 1. Complete End-to-End Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Student as 👤 Student
    participant Modal as 🖥️ UnavailableSlotModal.tsx
    participant ApiClient as ⚡ api.ts (ApiClient)
    participant FastApiApp as 🚀 main.py / CORS
    participant Router as 🛣️ routes/schedule.py
    participant Service as ⚙️ schedule_service.py
    participant DB as 💾 _SCHEDULES_DB Store

    Student->>Modal: Fills form (Day, Start, End, Note) & clicks Submit
    Modal->>Modal: handleSubmit() triggered, e.preventDefault()
    Modal->>ApiClient: api.addUnavailableSlot({ day, start_time, end_time, note })
    ApiClient->>ApiClient: Retrieve JWT token from localStorage
    ApiClient->>FastApiApp: HTTP POST /api/v1/schedule/unavailable (Header + JSON Body)
    FastApiApp->>Router: Route match POST /unavailable
    Router->>Router: Depends(get_current_token_payload) validates JWT & extracts student_id
    Router->>Service: ScheduleService.add_unavailable_slot(student_id, payload)
    Service->>Service: Generate UUID slot_id & ISO timestamp
    Service->>DB: Append slot to _SCHEDULES_DB[student_id]["unavailable_slots"]
    DB-->>Service: Store updated
    Service-->>Router: Returns UnavailableSlotResponse
    Router-->>ApiClient: HTTP 201 Created (JSON Response Body)
    ApiClient-->>Modal: Promise resolves with UnavailableSlot data
    Modal->>Modal: Trigger onSuccess() callback
    Modal->>Student: Close modal & refresh ScheduleWeeklyGrid UI
```

---

## 🌐 2. Step-by-Step Technical Lifecycle

### Step 1: User Action in React Component (`UnavailableSlotModal.tsx`)
* **Location:** [front-end/src/components/UnavailableSlotModal.tsx](file:///Users/gm-ict/Documents/CSE-309A-WebProject-SoD-Management-System/front-end/src/components/UnavailableSlotModal.tsx)
* **What Happens:**
  1. The student selects a day (e.g., `MON`), start time (`10:00`), end time (`12:00`), and types a reason/note (`Departmental Study Circle`).
  2. The student clicks the `<button type="submit">Mark Unavailable</button>` button.
  3. The form's `onSubmit` prop triggers the `handleSubmit` event handler function.
  4. `e.preventDefault()` stops the default browser page refresh behavior.
  5. `setSubmitting(true)` disables the button to prevent duplicate clicks.

```tsx
// Excerpt from UnavailableSlotModal.tsx
const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  setSubmitting(true);
  try {
    await api.addUnavailableSlot({
      day,
      start_time: startTime,
      end_time: endTime,
      note
    });
    onSuccess(); // Triggers schedule refresh in parent component
  } catch (err: any) {
    alert(err.message || 'Failed to add unavailable slot');
  } finally {
    setSubmitting(false);
  }
};
```

---

### Step 2: Frontend API Client Layer (`api.ts`)
* **Location:** [front-end/src/services/api.ts](file:///Users/gm-ict/Documents/CSE-309A-WebProject-SoD-Management-System/front-end/src/services/api.ts#L361-L382)
* **What Happens:**
  1. `api.addUnavailableSlot()` is called with the slot payload.
  2. It invokes `this.getHeaders()`, which retrieves the JWT access token stored in `localStorage` (`sod_auth_token`) and adds the header: `Authorization: Bearer <token>`.
  3. Uses standard browser `fetch()` to send an HTTP `POST` request to `http://localhost:8000/api/v1/schedule/unavailable`.

```typescript
// Excerpt from api.ts
async addUnavailableSlot(payload: { day: string; start_time: string; end_time: string; note?: string }): Promise<UnavailableSlot> {
  const response = await fetch(`${API_BASE_URL}/schedule/unavailable`, {
    method: 'POST',
    headers: this.getHeaders(),
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw new Error('Failed to add unavailable slot');
  return await response.json();
}
```

---

### Step 3: Network & FastAPI Router Layer (`main.py` & `routes/schedule.py`)
* **Location:** [back-end/main.py](file:///Users/gm-ict/Documents/CSE-309A-WebProject-SoD-Management-System/back-end/main.py#L34) & [back-end/api/routes/schedule.py](file:///Users/gm-ict/Documents/CSE-309A-WebProject-SoD-Management-System/back-end/api/routes/schedule.py#L101-L111)
* **What Happens:**
  1. **CORS Middleware** in `main.py` allows incoming HTTP requests from the React frontend port.
  2. Request matches `@router.post("/unavailable")` in `routes/schedule.py`.
  3. **Pydantic Data Validation:** Automatically validates incoming JSON against `UnavailableSlotCreate` schema.
  4. **Authentication Dependency (`Depends(get_current_token_payload)`):** Decodes JWT token, verifies signature, and extracts `student_id` (`sub` claim). If token is missing or invalid, throws HTTP 401 Unauthorized.

```python
# Excerpt from api/routes/schedule.py
@router.post("/unavailable", response_model=UnavailableSlotResponse, status_code=status.HTTP_201_CREATED)
def add_unavailable_slot(
    payload: UnavailableSlotCreate,
    token_payload: dict = Depends(get_current_token_payload)
):
    student_id = token_payload.get("sub")
    if not student_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid session token")

    return ScheduleService.add_unavailable_slot(student_id, payload)
```

---

### Step 4: Backend Service & Database Layer (`schedule_service.py`)
* **Location:** [back-end/api/services/schedule_service.py](file:///Users/gm-ict/Documents/CSE-309A-WebProject-SoD-Management-System/back-end/api/services/schedule_service.py#L119-L136)
* **What Happens:**
  1. `ScheduleService.add_unavailable_slot(student_id, payload)` is executed.
  2. Generates a new unique `slot_id` using `uuid.uuid4()`.
  3. Formats inputs: uppercase day (`MON`), trimmed start/end times (`10:00`, `12:00`), and ISO 8601 timestamp.
  4. Appends new slot record into `_SCHEDULES_DB[student_id]["unavailable_slots"]`.

```python
# Excerpt from api/services/schedule_service.py
@staticmethod
def add_unavailable_slot(student_id: str, payload: UnavailableSlotCreate) -> UnavailableSlotResponse:
    if student_id not in _SCHEDULES_DB:
        _SCHEDULES_DB[student_id] = {"courses": [], "unavailable_slots": []}

    slot_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()
    new_slot = UnavailableSlotResponse(
        id=slot_id,
        day=payload.day.upper().strip(),
        start_time=payload.start_time.strip(),
        end_time=payload.end_time.strip(),
        note=payload.note or "Unavailable",
        created_at=created_at
    )

    _SCHEDULES_DB[student_id]["unavailable_slots"].append(new_slot.model_dump())
    return new_slot
```

---

### Step 5: Response Journey & Frontend UI Update
* **What Happens:**
  1. Backend returns `UnavailableSlotResponse` object.
  2. FastAPI serializes object to JSON with HTTP status **`201 Created`**.
  3. Promise in `api.ts` resolves with JSON response data.
  4. `UnavailableSlotModal.tsx` calls `onSuccess()`.
  5. Modal closes (`onClose()`).
  6. Parent component (`SchedulePage.tsx` / `UserProfileCard.tsx`) re-fetches schedule via `api.getSchedule()`.
  7. `ScheduleWeeklyGrid.tsx` re-renders and highlights the new slot in rose/red color.

---

## 🎨 3. Visual Component Flowcharts

### Frontend Architecture Flowchart
```mermaid
graph TD
    A[User clicks 'Mark Unavailable' button] --> B[Modal Opens: UnavailableSlotModal.tsx]
    B --> C[User selects Day, Times, Note]
    C --> D[Submit Form: handleSubmit]
    D --> E[setSubmitting: true]
    E --> F[api.ts: addUnavailableSlot]
    F --> G[fetch POST /api/v1/schedule/unavailable with JWT]
    G --> H{Server Response?}
    H -- Success 201 --> I[Trigger onSuccess Callback]
    H -- Failure Error --> J[Alert Error Message]
    I --> K[Close Modal]
    I --> L[Re-fetch Schedule Data]
    L --> M[Re-render ScheduleWeeklyGrid.tsx with Red Highlight]
```

### Backend Architecture Flowchart
```mermaid
graph LR
    A[Incoming HTTP POST Request] --> B[CORS Middleware]
    B --> C[FastAPI Router: routes/schedule.py]
    C --> D[Pydantic Schema Validation: UnavailableSlotCreate]
    D --> E[Auth Guard: Depends get_current_token_payload]
    E -- Valid Token --> F[Extract student_id from JWT]
    E -- Invalid Token --> G[Return 401 Unauthorized]
    F --> H[Service Layer: schedule_service.py]
    H --> I[Generate UUID & ISO Timestamp]
    I --> J[Store in _SCHEDULES_DB]
    J --> K[Return UnavailableSlotResponse JSON]
    K --> L[HTTP Status 201 Created to Client]
```

---

## 📑 Summary Table

| Layer | File Path | Responsibilities | Key Functions / Methods |
|---|---|---|---|
| **UI Component** | [UnavailableSlotModal.tsx](file:///Users/gm-ict/Documents/CSE-309A-WebProject-SoD-Management-System/front-end/src/components/UnavailableSlotModal.tsx) | Captures user inputs, handles form submit event, manages modal loading state. | `handleSubmit()`, `setSubmitting()` |
| **API Client** | [api.ts](file:///Users/gm-ict/Documents/CSE-309A-WebProject-SoD-Management-System/front-end/src/services/api.ts) | Attaches Authorization Bearer JWT token, sends HTTP POST fetch request to server. | `addUnavailableSlot()`, `getHeaders()` |
| **HTTP Router** | [routes/schedule.py](file:///Users/gm-ict/Documents/CSE-309A-WebProject-SoD-Management-System/back-end/api/routes/schedule.py) | Defines endpoint route, validates JSON payload via Pydantic, checks JWT authentication. | `add_unavailable_slot()`, `@router.post("/unavailable")` |
| **Business Logic** | [schedule_service.py](file:///Users/gm-ict/Documents/CSE-309A-WebProject-SoD-Management-System/back-end/api/services/schedule_service.py) | Formats day/time data, generates slot ID and timestamp, updates data store. | `ScheduleService.add_unavailable_slot()` |
| **Data Store** | `_SCHEDULES_DB` | Holds in-memory schedule and unavailable slot records by student ID. | `_SCHEDULES_DB[student_id]["unavailable_slots"]` |
