import uuid
from datetime import datetime, timezone
from typing import Dict, List, Optional
from api.models.billing import (
    MonthlyBillResponse,
    BillItem,
    BillStatusEnum,
    BillAuditEntry,
)
from api.services.task_service import TaskService

_BILLS_DB: Dict[str, dict] = {}
_BILL_AUDIT_LOGS: List[dict] = []


def _record_audit(
    bill: dict,
    action: str,
    performed_by: str,
    role: str,
    notes: Optional[str] = None,
):
    _BILL_AUDIT_LOGS.append({
        "id": f"bill-audit-{uuid.uuid4().hex[:8]}",
        "bill_id": bill["bill_id"],
        "student_id": bill["student_id"],
        "student_name": bill["student_name"],
        "month_year": bill["month_year"],
        "action": action,
        "performed_by": performed_by,
        "role": role,
        "amount": float(bill.get("total_amount", 0.0)),
        "notes": notes,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    })


def _init_demo_bills():
    if _BILLS_DB:
        return

    july_draft = {
        "bill_id": "bill-2026-07-mock1",
        "student_id": "mock-1",
        "student_name": "Momotaj Happy",
        "dept_id": "SOD-2024-001",
        "month_year": "2026-07",
        "total_hours": 6.0,
        "total_amount": 120.0,
        "status": BillStatusEnum.DRAFT.value,
        "items": [
            {
                "task_id": "task-3",
                "title": "Quantum Research Data Analysis",
                "scheduled_date": "2026-07-26",
                "hours": 3.0,
                "hourly_rate": 22.00,
                "subtotal": 66.00
            },
            {
                "task_id": "task-demo-completed",
                "title": "Physics 101 Lab Assistant Duty",
                "scheduled_date": "2026-07-20",
                "hours": 3.0,
                "hourly_rate": 18.00,
                "subtotal": 54.00
            }
        ],
        "submitted_at": None,
        "verified_at": None,
        "approved_at": None,
        "rejection_reason": None,
        "notes": None
    }

    june_approved = {
        "bill_id": "bill-2026-06-mock1",
        "student_id": "mock-1",
        "student_name": "Momotaj Happy",
        "dept_id": "SOD-2024-001",
        "month_year": "2026-06",
        "total_hours": 5.0,
        "total_amount": 95.0,
        "status": BillStatusEnum.APPROVED.value,
        "items": [
            {
                "task_id": "task-june-1",
                "title": "Optics Lab Calibration",
                "scheduled_date": "2026-06-14",
                "hours": 2.0,
                "hourly_rate": 20.00,
                "subtotal": 40.00
            },
            {
                "task_id": "task-june-2",
                "title": "Physics Final Exam Invigilation",
                "scheduled_date": "2026-06-22",
                "hours": 3.0,
                "hourly_rate": 18.33,
                "subtotal": 55.00
            }
        ],
        "submitted_at": "2026-06-28T10:00:00+00:00",
        "verified_at": "2026-06-29T11:30:00+00:00",
        "approved_at": "2026-06-30T15:00:00+00:00",
        "rejection_reason": None,
        "notes": "Approved for June stipend payout."
    }

    _BILLS_DB[july_draft["bill_id"]] = july_draft
    _BILLS_DB[june_approved["bill_id"]] = june_approved

    _BILL_AUDIT_LOGS.extend([
        {
            "id": "bill-audit-seed-1",
            "bill_id": june_approved["bill_id"],
            "student_id": "mock-1",
            "student_name": "Momotaj Happy",
            "month_year": "2026-06",
            "action": "SUBMITTED",
            "performed_by": "Momotaj Happy",
            "role": "STUDENT",
            "amount": 95.0,
            "notes": "Submitted June 2026 duty hours.",
            "timestamp": "2026-06-28T10:00:00+00:00",
        },
        {
            "id": "bill-audit-seed-2",
            "bill_id": june_approved["bill_id"],
            "student_id": "mock-1",
            "student_name": "Momotaj Happy",
            "month_year": "2026-06",
            "action": "VERIFIED",
            "performed_by": "Dr. Zaid Fahad",
            "role": "FACULTY",
            "amount": 95.0,
            "notes": "Verified lab & exam hours.",
            "timestamp": "2026-06-29T11:30:00+00:00",
        },
        {
            "id": "bill-audit-seed-3",
            "bill_id": june_approved["bill_id"],
            "student_id": "mock-1",
            "student_name": "Momotaj Happy",
            "month_year": "2026-06",
            "action": "APPROVED",
            "performed_by": "Prof. Charles Xavier",
            "role": "DEPT_MGR",
            "amount": 95.0,
            "notes": "Approved for June stipend payout.",
            "timestamp": "2026-06-30T15:00:00+00:00",
        },
    ])


_init_demo_bills()


class BillingService:
    @staticmethod
    def _compute_task_hours(start_time: str, end_time: str) -> float:
        try:
            sh, sm = [int(p) for p in start_time.strip().split(":")]
            eh, em = [int(p) for p in end_time.strip().split(":")]
            diff_mins = (eh * 60 + em) - (sh * 60 + sm)
            if diff_mins > 0:
                return round(diff_mins / 60.0, 2)
        except Exception:
            pass
        return 3.0

    @staticmethod
    def _find_demo_bill_for_student(dept_id: str, month_year: str) -> Optional[dict]:
        if dept_id == "SOD-2024-001":
            return _BILLS_DB.get(f"bill-{month_year}-mock1")
        return None

    @staticmethod
    def get_or_create_current_bill(
        student_id: str,
        student_name: str,
        dept_id: str = "SOD-2024-001",
        month_year: str = "2026-07"
    ) -> MonthlyBillResponse:
        bill_id = f"bill-{month_year}-{student_id}"
        existing = _BILLS_DB.get(bill_id) or BillingService._find_demo_bill_for_student(dept_id, month_year)

        # Locked bills (SUBMITTED, VERIFIED, APPROVED) are returned as-is
        if existing and existing.get("status") in (
            BillStatusEnum.SUBMITTED.value,
            BillStatusEnum.VERIFIED.value,
            BillStatusEnum.APPROVED.value,
        ):
            return MonthlyBillResponse(**existing)

        # Gather COMPLETED tasks for this student (and mock-1 for demo student SOD-2024-001)
        all_completed = TaskService.get_all_tasks(status="COMPLETED")
        matched_tasks = [
            t for t in all_completed
            if t.scheduled_date.startswith(month_year)
            and (
                t.student_id == student_id
                or (dept_id == "SOD-2024-001" and t.student_id == "mock-1")
            )
        ]

        existing_hours = {
            item["task_id"]: item["hours"]
            for item in (existing.get("items", []) if existing else [])
        }

        items: List[BillItem] = []
        total_hrs = 0.0
        total_amt = 0.0

        for t in matched_tasks:
            hrs = existing_hours.get(t.id, BillingService._compute_task_hours(t.start_time, t.end_time))
            subtotal = round(hrs * t.hourly_rate, 2)
            total_hrs += hrs
            total_amt += subtotal
            items.append(
                BillItem(
                    task_id=t.id,
                    title=t.title,
                    scheduled_date=t.scheduled_date,
                    hours=hrs,
                    hourly_rate=t.hourly_rate,
                    subtotal=subtotal
                )
            )

        target_bill_id = existing["bill_id"] if existing else bill_id
        bill_data = {
            "bill_id": target_bill_id,
            "student_id": existing["student_id"] if existing else student_id,
            "student_name": student_name,
            "dept_id": dept_id,
            "month_year": month_year,
            "total_hours": round(total_hrs, 2),
            "total_amount": round(total_amt, 2),
            "status": existing.get("status", BillStatusEnum.DRAFT.value) if existing else BillStatusEnum.DRAFT.value,
            "items": [item.model_dump() for item in items],
            "submitted_at": existing.get("submitted_at") if existing else None,
            "verified_at": existing.get("verified_at") if existing else None,
            "approved_at": existing.get("approved_at") if existing else None,
            "rejection_reason": existing.get("rejection_reason") if existing else None,
            "notes": existing.get("notes") if existing else None,
        }

        if items or existing:
            _BILLS_DB[target_bill_id] = bill_data
        return MonthlyBillResponse(**bill_data)

    @staticmethod
    def submit_bill(
        student_id: str,
        student_name: str,
        dept_id: str = "SOD-2024-001",
        month_year: str = "2026-07",
        notes: Optional[str] = None,
        hour_overrides: Optional[Dict[str, float]] = None,
    ) -> MonthlyBillResponse:
        bill = BillingService.get_or_create_current_bill(student_id, student_name, dept_id, month_year)
        bill_id = bill.bill_id
        if bill_id not in _BILLS_DB:
            raise ValueError("Cannot submit an empty bill with no completed duties for this month.")
        record = _BILLS_DB[bill_id]

        if not record.get("items") or record.get("total_hours", 0) <= 0:
            raise ValueError("Cannot submit an empty bill with no completed duties for this month.")

        if record.get("status") not in (BillStatusEnum.DRAFT.value, BillStatusEnum.REJECTED.value):
            raise ValueError(f"Bill is already {record.get('status')} and cannot be resubmitted.")

        if hour_overrides:
            total_hrs = 0.0
            total_amt = 0.0
            for item in record["items"]:
                tid = item["task_id"]
                if tid in hour_overrides and hour_overrides[tid] > 0:
                    item["hours"] = round(float(hour_overrides[tid]), 2)
                item["subtotal"] = round(item["hours"] * item["hourly_rate"], 2)
                total_hrs += item["hours"]
                total_amt += item["subtotal"]
            record["total_hours"] = round(total_hrs, 2)
            record["total_amount"] = round(total_amt, 2)

        now_iso = datetime.now(timezone.utc).isoformat()
        record["status"] = BillStatusEnum.SUBMITTED.value
        record["submitted_at"] = now_iso
        record["rejection_reason"] = None
        if notes is not None and notes.strip():
            record["notes"] = notes.strip()

        _record_audit(
            record,
            action="SUBMITTED",
            performed_by=student_name,
            role="STUDENT",
            notes=notes.strip() if notes and notes.strip() else "Monthly duty bill submitted.",
        )

        return MonthlyBillResponse(**record)

    @staticmethod
    def get_student_bill_history(student_id: str, dept_id: Optional[str] = None) -> List[MonthlyBillResponse]:
        results = []
        for b in _BILLS_DB.values():
            is_match = b.get("student_id") == student_id or (
                dept_id == "SOD-2024-001" and b.get("student_id") == "mock-1"
            )
            if is_match:
                results.append(MonthlyBillResponse(**b))
        results.sort(key=lambda b: b.month_year, reverse=True)
        return results

    @staticmethod
    def get_all_bills(
        month_year: Optional[str] = None,
        status: Optional[str] = None,
    ) -> List[MonthlyBillResponse]:
        results = []
        for b in _BILLS_DB.values():
            if month_year and b.get("month_year") != month_year:
                continue
            if status and b.get("status") != status:
                continue
            results.append(MonthlyBillResponse(**b))
        results.sort(key=lambda b: (b.month_year, b.submitted_at or ""), reverse=True)
        return results

    @staticmethod
    def get_bills_by_status(status: BillStatusEnum) -> List[MonthlyBillResponse]:
        status_val = status.value if isinstance(status, BillStatusEnum) else status
        return BillingService.get_all_bills(status=status_val)

    @staticmethod
    def get_pending_bills(role: str, month_year: Optional[str] = None) -> List[MonthlyBillResponse]:
        results = []
        role_upper = role.upper()

        for b in _BILLS_DB.values():
            if month_year and b.get("month_year") != month_year:
                continue
            if role_upper == "FACULTY" and b.get("status") == BillStatusEnum.SUBMITTED.value:
                results.append(MonthlyBillResponse(**b))
            elif role_upper in ["DEPT_MGR", "LAB_MGR", "MANAGER", "ADMIN"] and b.get("status") == BillStatusEnum.VERIFIED.value:
                results.append(MonthlyBillResponse(**b))

        results.sort(key=lambda b: b.month_year, reverse=True)
        return results

    @staticmethod
    def verify_bill(
        bill_id: str,
        notes: Optional[str] = None,
        performed_by: str = "Faculty Member",
        role: str = "FACULTY",
    ) -> Optional[MonthlyBillResponse]:
        if bill_id not in _BILLS_DB:
            return None
        record = _BILLS_DB[bill_id]
        if record.get("status") != BillStatusEnum.SUBMITTED.value:
            raise ValueError(f"Only SUBMITTED bills can be verified (current status: {record.get('status')}).")

        record["status"] = BillStatusEnum.VERIFIED.value
        record["verified_at"] = datetime.now(timezone.utc).isoformat()
        if notes:
            record["notes"] = notes

        _record_audit(
            record,
            action="VERIFIED",
            performed_by=performed_by,
            role=role,
            notes=notes or "Duty hours verified.",
        )

        return MonthlyBillResponse(**record)

    @staticmethod
    def approve_bill(
        bill_id: str,
        notes: Optional[str] = None,
        performed_by: str = "Department Manager",
        role: str = "DEPT_MGR",
    ) -> Optional[MonthlyBillResponse]:
        if bill_id not in _BILLS_DB:
            return None
        record = _BILLS_DB[bill_id]
        if record.get("status") != BillStatusEnum.VERIFIED.value:
            raise ValueError(f"Only VERIFIED bills can be approved (current status: {record.get('status')}).")

        record["status"] = BillStatusEnum.APPROVED.value
        record["approved_at"] = datetime.now(timezone.utc).isoformat()
        if notes:
            record["notes"] = notes

        _record_audit(
            record,
            action="APPROVED",
            performed_by=performed_by,
            role=role,
            notes=notes or "Financial payout approved.",
        )

        return MonthlyBillResponse(**record)

    @staticmethod
    def reject_bill(
        bill_id: str,
        notes: Optional[str] = None,
        performed_by: str = "Reviewer",
        role: str = "FACULTY",
    ) -> Optional[MonthlyBillResponse]:
        if bill_id not in _BILLS_DB:
            return None
        record = _BILLS_DB[bill_id]
        if record.get("status") not in (BillStatusEnum.SUBMITTED.value, BillStatusEnum.VERIFIED.value):
            raise ValueError(f"Only SUBMITTED or VERIFIED bills can be rejected (current status: {record.get('status')}).")

        record["status"] = BillStatusEnum.REJECTED.value
        reason = notes or "Returned for revision."
        record["notes"] = reason
        record["rejection_reason"] = reason

        _record_audit(
            record,
            action="REJECTED",
            performed_by=performed_by,
            role=role,
            notes=reason,
        )

        return MonthlyBillResponse(**record)

    @staticmethod
    def get_audit_logs(
        student_id: Optional[str] = None,
        dept_id: Optional[str] = None,
        month_year: Optional[str] = None,
    ) -> List[BillAuditEntry]:
        results = []
        for entry in reversed(_BILL_AUDIT_LOGS):
            if month_year and entry.get("month_year") != month_year:
                continue
            if student_id:
                is_match = entry.get("student_id") == student_id or (
                    dept_id == "SOD-2024-001" and entry.get("student_id") == "mock-1"
                )
                if not is_match:
                    continue
            results.append(BillAuditEntry(**entry))
        return results
