import json
import uuid
from datetime import datetime, timezone
from typing import Dict, List, Optional

from api.db import BillAuditRecord, MonthlyBillRecord, get_session
from api.models.billing import (
    BillAuditEntry,
    BillItem,
    BillStatusEnum,
    MonthlyBillResponse,
)
from api.services.task_service import TaskService


def _to_bill_response(r: MonthlyBillRecord) -> MonthlyBillResponse:
    items = [BillItem(**i) for i in json.loads(r.items_json or "[]")]
    return MonthlyBillResponse(
        bill_id=r.bill_id,
        student_id=r.student_id,
        student_name=r.student_name,
        dept_id=r.dept_id,
        month_year=r.month_year,
        total_hours=r.total_hours,
        total_amount=r.total_amount,
        status=r.status,
        items=items,
        submitted_at=r.submitted_at,
        verified_at=r.verified_at,
        approved_at=r.approved_at,
        rejection_reason=r.rejection_reason,
        notes=r.notes,
    )


def _record_audit(
    db,
    record: MonthlyBillRecord,
    action: str,
    performed_by: str,
    role: str,
    notes: Optional[str] = None,
) -> None:
    db.add(
        BillAuditRecord(
            id=f"bill-audit-{uuid.uuid4().hex[:8]}",
            bill_id=record.bill_id,
            student_id=record.student_id,
            student_name=record.student_name,
            month_year=record.month_year,
            action=action,
            performed_by=performed_by,
            role=role,
            amount=float(record.total_amount or 0.0),
            notes=notes,
            timestamp=datetime.now(timezone.utc).isoformat(),
        )
    )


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
    def get_or_create_current_bill(
        student_id: str,
        student_name: str,
        dept_id: str = "SOD-2024-001",
        month_year: str = "2026-07",
    ) -> MonthlyBillResponse:
        bill_id = f"bill-{month_year}-{student_id}"

        with get_session() as db:
            existing = db.get(MonthlyBillRecord, bill_id)
            if not existing and dept_id == "SOD-2024-001":
                existing = db.get(MonthlyBillRecord, f"bill-{month_year}-mock1")

            if existing and existing.status in (
                BillStatusEnum.SUBMITTED.value,
                BillStatusEnum.VERIFIED.value,
                BillStatusEnum.APPROVED.value,
            ):
                return _to_bill_response(existing)

            existing_items = json.loads(existing.items_json or "[]") if existing else []
            existing_hours = {item["task_id"]: item["hours"] for item in existing_items}

            all_completed = TaskService.get_all_tasks(status="COMPLETED")
            matched_tasks = [
                t
                for t in all_completed
                if t.scheduled_date.startswith(month_year)
                and (
                    t.student_id == student_id
                    or (dept_id == "SOD-2024-001" and t.student_id == "mock-1")
                )
            ]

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
                        subtotal=subtotal,
                    )
                )

            # Also include any seeded items not backed by a task row (e.g. task-demo-completed)
            seen_ids = {i.task_id for i in items}
            for raw_item in existing_items:
                if raw_item["task_id"] not in seen_ids:
                    bi = BillItem(**raw_item)
                    items.append(bi)
                    total_hrs += bi.hours
                    total_amt += bi.subtotal

            if not items and not existing:
                return MonthlyBillResponse(
                    bill_id=bill_id,
                    student_id=student_id,
                    student_name=student_name,
                    dept_id=dept_id,
                    month_year=month_year,
                    total_hours=0.0,
                    total_amount=0.0,
                    status=BillStatusEnum.DRAFT,
                    items=[],
                )

            serialized_items = json.dumps([i.model_dump() for i in items])
            if existing:
                existing.total_hours = round(total_hrs, 2)
                existing.total_amount = round(total_amt, 2)
                existing.items_json = serialized_items
                db.flush()
                return _to_bill_response(existing)

            record = MonthlyBillRecord(
                bill_id=bill_id,
                student_id=student_id,
                student_name=student_name,
                dept_id=dept_id,
                month_year=month_year,
                total_hours=round(total_hrs, 2),
                total_amount=round(total_amt, 2),
                status=BillStatusEnum.DRAFT.value,
                items_json=serialized_items,
            )
            db.add(record)
            db.flush()
            return _to_bill_response(record)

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

        with get_session() as db:
            record = db.get(MonthlyBillRecord, bill.bill_id)
            if not record:
                raise ValueError("Cannot submit an empty bill with no completed duties for this month.")

            items = json.loads(record.items_json or "[]")
            if not items or record.total_hours <= 0:
                raise ValueError("Cannot submit an empty bill with no completed duties for this month.")

            if record.status not in (BillStatusEnum.DRAFT.value, BillStatusEnum.REJECTED.value):
                raise ValueError(f"Bill is already {record.status} and cannot be resubmitted.")

            if hour_overrides:
                total_hrs = 0.0
                total_amt = 0.0
                for item in items:
                    tid = item["task_id"]
                    if tid in hour_overrides and hour_overrides[tid] > 0:
                        item["hours"] = round(float(hour_overrides[tid]), 2)
                    item["subtotal"] = round(item["hours"] * item["hourly_rate"], 2)
                    total_hrs += item["hours"]
                    total_amt += item["subtotal"]
                record.total_hours = round(total_hrs, 2)
                record.total_amount = round(total_amt, 2)
                record.items_json = json.dumps(items)

            record.status = BillStatusEnum.SUBMITTED.value
            record.submitted_at = datetime.now(timezone.utc).isoformat()
            record.rejection_reason = None
            if notes is not None and notes.strip():
                record.notes = notes.strip()

            _record_audit(
                db,
                record,
                action="SUBMITTED",
                performed_by=student_name,
                role="STUDENT",
                notes=notes.strip() if notes and notes.strip() else "Monthly duty bill submitted.",
            )
            db.flush()
            return _to_bill_response(record)

    @staticmethod
    def get_student_bill_history(student_id: str, dept_id: Optional[str] = None) -> List[MonthlyBillResponse]:
        with get_session() as db:
            records = db.query(MonthlyBillRecord).all()
            results = []
            for r in records:
                is_match = r.student_id == student_id or (
                    dept_id == "SOD-2024-001" and r.student_id == "mock-1"
                )
                if is_match:
                    results.append(_to_bill_response(r))
            results.sort(key=lambda b: b.month_year, reverse=True)
            return results

    @staticmethod
    def get_all_bills(
        month_year: Optional[str] = None,
        status: Optional[str] = None,
    ) -> List[MonthlyBillResponse]:
        with get_session() as db:
            query = db.query(MonthlyBillRecord)
            if month_year:
                query = query.filter(MonthlyBillRecord.month_year == month_year)
            if status:
                query = query.filter(MonthlyBillRecord.status == status)
            results = [_to_bill_response(r) for r in query.all()]
            results.sort(key=lambda b: (b.month_year, b.submitted_at or ""), reverse=True)
            return results

    @staticmethod
    def get_bills_by_status(status: BillStatusEnum) -> List[MonthlyBillResponse]:
        status_val = status.value if isinstance(status, BillStatusEnum) else status
        return BillingService.get_all_bills(status=status_val)

    @staticmethod
    def get_pending_bills(role: str, month_year: Optional[str] = None) -> List[MonthlyBillResponse]:
        role_upper = role.upper()
        target_status = None
        if role_upper == "FACULTY":
            target_status = BillStatusEnum.SUBMITTED.value
        elif role_upper in ["DEPT_MGR", "LAB_MGR", "MANAGER", "ADMIN"]:
            target_status = BillStatusEnum.VERIFIED.value
        if not target_status:
            return []
        return BillingService.get_all_bills(month_year=month_year, status=target_status)

    @staticmethod
    def verify_bill(
        bill_id: str,
        notes: Optional[str] = None,
        performed_by: str = "Faculty Member",
        role: str = "FACULTY",
    ) -> Optional[MonthlyBillResponse]:
        with get_session() as db:
            record = db.get(MonthlyBillRecord, bill_id)
            if not record:
                return None
            if record.status != BillStatusEnum.SUBMITTED.value:
                raise ValueError(f"Only SUBMITTED bills can be verified (current status: {record.status}).")

            record.status = BillStatusEnum.VERIFIED.value
            record.verified_at = datetime.now(timezone.utc).isoformat()
            if notes:
                record.notes = notes

            _record_audit(
                db,
                record,
                action="VERIFIED",
                performed_by=performed_by,
                role=role,
                notes=notes or "Duty hours verified.",
            )
            db.flush()
            return _to_bill_response(record)

    @staticmethod
    def approve_bill(
        bill_id: str,
        notes: Optional[str] = None,
        performed_by: str = "Department Manager",
        role: str = "DEPT_MGR",
    ) -> Optional[MonthlyBillResponse]:
        with get_session() as db:
            record = db.get(MonthlyBillRecord, bill_id)
            if not record:
                return None
            if record.status != BillStatusEnum.VERIFIED.value:
                raise ValueError(f"Only VERIFIED bills can be approved (current status: {record.status}).")

            record.status = BillStatusEnum.APPROVED.value
            record.approved_at = datetime.now(timezone.utc).isoformat()
            if notes:
                record.notes = notes

            _record_audit(
                db,
                record,
                action="APPROVED",
                performed_by=performed_by,
                role=role,
                notes=notes or "Financial payout approved.",
            )
            db.flush()
            return _to_bill_response(record)

    @staticmethod
    def reject_bill(
        bill_id: str,
        notes: Optional[str] = None,
        performed_by: str = "Reviewer",
        role: str = "FACULTY",
    ) -> Optional[MonthlyBillResponse]:
        with get_session() as db:
            record = db.get(MonthlyBillRecord, bill_id)
            if not record:
                return None
            if record.status not in (BillStatusEnum.SUBMITTED.value, BillStatusEnum.VERIFIED.value):
                raise ValueError(f"Only SUBMITTED or VERIFIED bills can be rejected (current status: {record.status}).")

            reason = notes or "Returned for revision."
            record.status = BillStatusEnum.REJECTED.value
            record.notes = reason
            record.rejection_reason = reason

            _record_audit(
                db,
                record,
                action="REJECTED",
                performed_by=performed_by,
                role=role,
                notes=reason,
            )
            db.flush()
            return _to_bill_response(record)

    @staticmethod
    def get_audit_logs(
        student_id: Optional[str] = None,
        dept_id: Optional[str] = None,
        month_year: Optional[str] = None,
    ) -> List[BillAuditEntry]:
        with get_session() as db:
            query = db.query(BillAuditRecord)
            if month_year:
                query = query.filter(BillAuditRecord.month_year == month_year)
            records = query.all()
            results = []
            for r in reversed(records):
                if student_id:
                    is_match = r.student_id == student_id or (
                        dept_id == "SOD-2024-001" and r.student_id == "mock-1"
                    )
                    if not is_match:
                        continue
                results.append(
                    BillAuditEntry(
                        id=r.id,
                        bill_id=r.bill_id,
                        student_id=r.student_id,
                        student_name=r.student_name,
                        month_year=r.month_year,
                        action=r.action,
                        performed_by=r.performed_by,
                        role=r.role,
                        amount=r.amount,
                        notes=r.notes,
                        timestamp=r.timestamp,
                    )
                )
            return results
