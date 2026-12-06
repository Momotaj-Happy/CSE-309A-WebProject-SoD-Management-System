import json
import uuid
from datetime import datetime, timezone

from api.db import (
    BillAuditRecord,
    DutyTaskRecord,
    MonthlyBillRecord,
    ScheduleRecord,
    ShiftSwapRecord,
    SwapAuditRecord,
    UserRecord,
    get_session,
    init_db,
)
from api.models.billing import BillStatusEnum
from api.models.swap import SwapStatusEnum
from api.models.task import TaskStatus, TaskType
from api.models.user import UserRole
from api.services.auth_service import hash_password


def seed_database() -> None:
    """Idempotently initializes tables and seeds demo users, schedules, tasks, swaps, and bills."""
    init_db()
    now_iso = datetime.now(timezone.utc).isoformat()

    with get_session() as db:
        # 1. Seed Users (2 Admin/Manager accounts + 4 Standard accounts)
        demo_users = [
            # Admin / Manager Accounts (2)
            {
                "id": str(uuid.uuid4()),
                "dept_id": "DPM-2024-301",
                "email": "deptmgr@sod.edu",
                "password": "Password123!",
                "full_name": "Prof. Charles Xavier",
                "role": UserRole.DEPT_MGR.value,
            },
            {
                "id": str(uuid.uuid4()),
                "dept_id": "LBM-2024-201",
                "email": "labmgr@sod.edu",
                "password": "Password123!",
                "full_name": "Sarah Connor",
                "role": UserRole.LAB_MGR.value,
            },
            # Standard Accounts (3 Students + 1 Faculty = 4)
            {
                "id": "mock-1",
                "dept_id": "SOD-2024-001",
                "email": "student@sod.edu",
                "password": "Password123!",
                "full_name": "Momotaj Happy",
                "role": UserRole.STUDENT.value,
            },
            {
                "id": "mock-student-2",
                "dept_id": "SOD-2024-002",
                "email": "student2@sod.edu",
                "password": "Password123!",
                "full_name": "Ariana Rahman",
                "role": UserRole.STUDENT.value,
            },
            {
                "id": "mock-student-3",
                "dept_id": "SOD-2024-003",
                "email": "student3@sod.edu",
                "password": "Password123!",
                "full_name": "Tanvir Hasan",
                "role": UserRole.STUDENT.value,
            },
            {
                "id": str(uuid.uuid4()),
                "dept_id": "FAC-2024-101",
                "email": "faculty@sod.edu",
                "password": "Password123!",
                "full_name": "Dr. Zaid Fahad",
                "role": UserRole.FACULTY.value,
            },
        ]
        for u in demo_users:
            exists = (
                db.query(UserRecord)
                .filter(UserRecord.email == u["email"].lower())
                .first()
            )
            if not exists:
                db.add(
                    UserRecord(
                        id=u["id"],
                        dept_id=u["dept_id"],
                        email=u["email"].lower(),
                        password_hash=hash_password(u["password"]),
                        full_name=u["full_name"],
                        role=u["role"],
                        created_at=now_iso,
                    )
                )

        # 2. Seed Schedules
        if db.query(ScheduleRecord).count() == 0:
            demo_schedules = [
                {
                    "student_id": "mock-1",
                    "courses": [
                        {
                            "id": "PHY101",
                            "name": "General Physics I",
                            "section": "1",
                            "room": "Lab201",
                            "days": "MON,WED",
                            "time": "09:00 - 11:00",
                        },
                        {
                            "id": "MAT201",
                            "name": "Multivariable Calculus",
                            "section": "2",
                            "room": "HallB",
                            "days": "TUE,THU",
                            "time": "11:30 - 13:00",
                        },
                        {
                            "id": "PHY101L",
                            "name": "Physics Lab I",
                            "section": "1L",
                            "room": "Lab104",
                            "days": "FRI",
                            "time": "14:00 - 17:00",
                        },
                    ],
                    "unavailable_slots": [
                        {
                            "id": str(uuid.uuid4()),
                            "day": "SUN",
                            "start_time": "10:00",
                            "end_time": "12:00",
                            "note": "Departmental Study Circle",
                            "created_at": now_iso,
                        }
                    ],
                },
                {
                    "student_id": "mock-student-2",
                    "courses": [
                        {
                            "id": "CSE204",
                            "name": "Digital Logic Design",
                            "section": "1",
                            "room": "MK5006",
                            "days": "SUN, TUE",
                            "time": "11:20 - 12:50",
                        }
                    ],
                    "unavailable_slots": [],
                },
                {
                    "student_id": "mock-student-3",
                    "courses": [
                        {
                            "id": "CSE309A",
                            "name": "Web Programming",
                            "section": "6",
                            "room": "MK7006L",
                            "days": "SAT, THU",
                            "time": "14:40 - 16:10",
                        }
                    ],
                    "unavailable_slots": [],
                },
            ]
            for s in demo_schedules:
                db.add(
                    ScheduleRecord(
                        student_id=s["student_id"],
                        courses_json=json.dumps(s["courses"]),
                        unavailable_slots_json=json.dumps(s["unavailable_slots"]),
                    )
                )

        # 3. Seed Duty Tasks
        if db.query(DutyTaskRecord).count() == 0:
            demo_tasks = [
                {
                    "id": "task-1",
                    "title": "Physics 101 Mechanics Lab Prep",
                    "task_type": TaskType.LAB.value,
                    "location": "Science Bldg Lab 201",
                    "scheduled_date": "2026-07-24",
                    "start_time": "09:00",
                    "end_time": "12:00",
                    "hourly_rate": 18.50,
                    "student_id": "mock-1",
                    "assigned_by": "Dr. Zaid Fahad",
                    "status": TaskStatus.PENDING.value,
                    "log_notes": "Calibrate oscilloscopes and set up optics apparatus.",
                },
                {
                    "id": "task-2",
                    "title": "Chemistry Midterm Exam Invigilation",
                    "task_type": TaskType.EXAM.value,
                    "location": "Auditorium Hall B",
                    "scheduled_date": "2026-07-25",
                    "start_time": "14:00",
                    "end_time": "17:00",
                    "hourly_rate": 20.00,
                    "student_id": "mock-1",
                    "assigned_by": "Prof. Charles Xavier",
                    "status": TaskStatus.PENDING.value,
                    "log_notes": "Distribute exam booklets and verify student ID cards.",
                },
                {
                    "id": "task-3",
                    "title": "Quantum Research Data Analysis",
                    "task_type": TaskType.FACULTY.value,
                    "location": "Faculty Office 405",
                    "scheduled_date": "2026-07-26",
                    "start_time": "10:00",
                    "end_time": "13:00",
                    "hourly_rate": 22.00,
                    "student_id": "mock-1",
                    "assigned_by": "Dr. Zaid Fahad",
                    "status": TaskStatus.COMPLETED.value,
                    "log_notes": "Processed Python spectra dataset cleanly.",
                },
                {
                    "id": "task-4",
                    "title": "Electronics Circuit Lab Supervision",
                    "task_type": TaskType.LAB.value,
                    "location": "Engineering Lab 104",
                    "scheduled_date": "2026-07-27",
                    "start_time": "13:00",
                    "end_time": "16:00",
                    "hourly_rate": 18.50,
                    "student_id": "mock-1",
                    "assigned_by": "Sarah Connor",
                    "status": TaskStatus.PENDING.value,
                    "log_notes": "Assist sophomore students with breadboard soldering.",
                },
                {
                    "id": "task-5",
                    "title": "Digital Logic Hardware Check",
                    "task_type": TaskType.LAB.value,
                    "location": "CENLAB2",
                    "scheduled_date": "2026-07-28",
                    "start_time": "15:00",
                    "end_time": "17:00",
                    "hourly_rate": 19.00,
                    "student_id": "mock-student-2",
                    "assigned_by": "Dr. Zaid Fahad",
                    "status": TaskStatus.PENDING.value,
                    "log_notes": "Verify FPGA boards before lab session.",
                },
            ]
            for t in demo_tasks:
                db.add(DutyTaskRecord(created_at=now_iso, **t))

        # 4. Seed Shift Swaps & Swap Audit Logs
        if db.query(ShiftSwapRecord).count() == 0:
            db.add(
                ShiftSwapRecord(
                    swap_id="swap-1",
                    task_id="task-1",
                    requestor_id="mock-1",
                    requestor_name="Momotaj Happy",
                    target_role="STUDENT",
                    reason="Academic schedule overlap with PHY202 lecture at 09:00 AM.",
                    status=SwapStatusEnum.OPEN.value,
                    created_at=now_iso,
                )
            )
            db.add(
                SwapAuditRecord(
                    id=str(uuid.uuid4()),
                    event_type="SWAP_CREATED",
                    swap_id="swap-1",
                    task_id="task-1",
                    performed_by="Momotaj Happy",
                    details="Shift swap requested for Physics 101 Mechanics Lab Prep",
                    timestamp=now_iso,
                )
            )

        # 5. Seed Monthly Bills & Bill Audit Logs
        if db.query(MonthlyBillRecord).count() == 0:
            july_items = [
                {
                    "task_id": "task-3",
                    "title": "Quantum Research Data Analysis",
                    "scheduled_date": "2026-07-26",
                    "hours": 3.0,
                    "hourly_rate": 22.00,
                    "subtotal": 66.00,
                },
                {
                    "task_id": "task-demo-completed",
                    "title": "Physics 101 Lab Assistant Duty",
                    "scheduled_date": "2026-07-20",
                    "hours": 3.0,
                    "hourly_rate": 18.00,
                    "subtotal": 54.00,
                },
            ]
            june_items = [
                {
                    "task_id": "task-june-1",
                    "title": "Optics Lab Calibration",
                    "scheduled_date": "2026-06-14",
                    "hours": 2.0,
                    "hourly_rate": 20.00,
                    "subtotal": 40.00,
                },
                {
                    "task_id": "task-june-2",
                    "title": "Physics Final Exam Invigilation",
                    "scheduled_date": "2026-06-22",
                    "hours": 3.0,
                    "hourly_rate": 18.33,
                    "subtotal": 55.00,
                },
            ]
            db.add(
                MonthlyBillRecord(
                    bill_id="bill-2026-07-mock1",
                    student_id="mock-1",
                    student_name="Momotaj Happy",
                    dept_id="SOD-2024-001",
                    month_year="2026-07",
                    total_hours=6.0,
                    total_amount=120.0,
                    status=BillStatusEnum.DRAFT.value,
                    items_json=json.dumps(july_items),
                )
            )
            db.add(
                MonthlyBillRecord(
                    bill_id="bill-2026-06-mock1",
                    student_id="mock-1",
                    student_name="Momotaj Happy",
                    dept_id="SOD-2024-001",
                    month_year="2026-06",
                    total_hours=5.0,
                    total_amount=95.0,
                    status=BillStatusEnum.APPROVED.value,
                    items_json=json.dumps(june_items),
                    submitted_at="2026-06-28T10:00:00+00:00",
                    verified_at="2026-06-29T11:30:00+00:00",
                    approved_at="2026-06-30T15:00:00+00:00",
                    notes="Approved for June stipend payout.",
                )
            )

            db.add_all([
                BillAuditRecord(
                    id="bill-audit-seed-1",
                    bill_id="bill-2026-06-mock1",
                    student_id="mock-1",
                    student_name="Momotaj Happy",
                    month_year="2026-06",
                    action="SUBMITTED",
                    performed_by="Momotaj Happy",
                    role="STUDENT",
                    amount=95.0,
                    notes="Submitted June 2026 duty hours.",
                    timestamp="2026-06-28T10:00:00+00:00",
                ),
                BillAuditRecord(
                    id="bill-audit-seed-2",
                    bill_id="bill-2026-06-mock1",
                    student_id="mock-1",
                    student_name="Momotaj Happy",
                    month_year="2026-06",
                    action="VERIFIED",
                    performed_by="Dr. Zaid Fahad",
                    role="FACULTY",
                    amount=95.0,
                    notes="Verified lab & exam hours.",
                    timestamp="2026-06-29T11:30:00+00:00",
                ),
                BillAuditRecord(
                    id="bill-audit-seed-3",
                    bill_id="bill-2026-06-mock1",
                    student_id="mock-1",
                    student_name="Momotaj Happy",
                    month_year="2026-06",
                    action="APPROVED",
                    performed_by="Prof. Charles Xavier",
                    role="DEPT_MGR",
                    amount=95.0,
                    notes="Approved for June stipend payout.",
                    timestamp="2026-06-30T15:00:00+00:00",
                ),
            ])
