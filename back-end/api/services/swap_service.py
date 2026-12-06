import uuid
from datetime import datetime, timezone
from typing import List, Optional

from api.db import DutyTaskRecord, ShiftSwapRecord, SwapAuditRecord, get_session
from api.models.swap import (
    AuditLogEntry,
    ShiftSwapResponse,
    SwapRequestCreate,
    SwapStatusEnum,
)
from api.models.task import TaskStatus


def _to_swap_response(r: ShiftSwapRecord) -> ShiftSwapResponse:
    return ShiftSwapResponse(
        swap_id=r.swap_id,
        task_id=r.task_id,
        requestor_id=r.requestor_id,
        requestor_name=r.requestor_name,
        target_role=r.target_role,
        reason=r.reason,
        status=r.status,
        acceptor_id=r.acceptor_id,
        acceptor_name=r.acceptor_name,
        created_at=r.created_at,
    )


class SwapService:
    @staticmethod
    def create_swap(requestor_id: str, requestor_name: str, payload: SwapRequestCreate) -> ShiftSwapResponse:
        swap_id = f"swap-{uuid.uuid4().hex[:8]}"
        now_str = datetime.now(timezone.utc).isoformat()
        reason_clean = payload.reason.strip()

        with get_session() as db:
            task = db.get(DutyTaskRecord, payload.task_id)
            if task:
                task.status = TaskStatus.SWAPPED.value

            swap = ShiftSwapRecord(
                swap_id=swap_id,
                task_id=payload.task_id,
                requestor_id=requestor_id,
                requestor_name=requestor_name,
                target_role="STUDENT",
                reason=reason_clean,
                status=SwapStatusEnum.OPEN.value,
                created_at=now_str,
            )
            db.add(swap)
            db.add(
                SwapAuditRecord(
                    id=str(uuid.uuid4()),
                    event_type="SWAP_CREATED",
                    swap_id=swap_id,
                    task_id=payload.task_id,
                    performed_by=requestor_name,
                    details=f"Created shift swap request: '{reason_clean}'",
                    timestamp=now_str,
                )
            )
            db.flush()
            return _to_swap_response(swap)

    @staticmethod
    def list_swaps(status_filter: Optional[str] = None) -> List[ShiftSwapResponse]:
        with get_session() as db:
            query = db.query(ShiftSwapRecord)
            if status_filter:
                query = query.filter(ShiftSwapRecord.status == status_filter)
            return [_to_swap_response(r) for r in query.all()]

    @staticmethod
    def get_swap(swap_id: str) -> Optional[ShiftSwapResponse]:
        with get_session() as db:
            record = db.get(ShiftSwapRecord, swap_id)
            return _to_swap_response(record) if record else None

    @staticmethod
    def accept_swap(swap_id: str, acceptor_id: str, acceptor_name: str) -> Optional[ShiftSwapResponse]:
        with get_session() as db:
            swap = db.get(ShiftSwapRecord, swap_id)
            if not swap or swap.status != SwapStatusEnum.OPEN.value:
                return None

            if swap.requestor_id == acceptor_id:
                raise ValueError("You cannot accept your own shift swap request")

            now_str = datetime.now(timezone.utc).isoformat()
            swap.status = SwapStatusEnum.ACCEPTED.value
            swap.acceptor_id = acceptor_id
            swap.acceptor_name = acceptor_name

            task = db.get(DutyTaskRecord, swap.task_id)
            if task:
                task.student_id = acceptor_id
                task.status = TaskStatus.PENDING.value

            db.add(
                SwapAuditRecord(
                    id=str(uuid.uuid4()),
                    event_type="SWAP_ACCEPTED",
                    swap_id=swap_id,
                    task_id=swap.task_id,
                    performed_by=acceptor_name,
                    details=f"Accepted shift swap from {swap.requestor_name}",
                    timestamp=now_str,
                )
            )
            db.flush()
            return _to_swap_response(swap)

    @staticmethod
    def cancel_swap(swap_id: str, user_id: str) -> bool:
        with get_session() as db:
            swap = db.get(ShiftSwapRecord, swap_id)
            if not swap or swap.status != SwapStatusEnum.OPEN.value:
                return False

            if swap.requestor_id != user_id:
                raise PermissionError("Only the swap requestor can cancel this request")

            now_str = datetime.now(timezone.utc).isoformat()
            swap.status = SwapStatusEnum.CANCELLED.value

            task = db.get(DutyTaskRecord, swap.task_id)
            if task and task.status == TaskStatus.SWAPPED.value:
                task.status = TaskStatus.PENDING.value

            db.add(
                SwapAuditRecord(
                    id=str(uuid.uuid4()),
                    event_type="SWAP_CANCELLED",
                    swap_id=swap_id,
                    task_id=swap.task_id,
                    performed_by=swap.requestor_name,
                    details="Shift swap request withdrawn",
                    timestamp=now_str,
                )
            )
            return True

    @staticmethod
    def get_audit_logs() -> List[AuditLogEntry]:
        with get_session() as db:
            records = db.query(SwapAuditRecord).all()
            return [
                AuditLogEntry(
                    id=r.id,
                    event_type=r.event_type,
                    swap_id=r.swap_id,
                    task_id=r.task_id,
                    performed_by=r.performed_by,
                    details=r.details,
                    timestamp=r.timestamp,
                )
                for r in reversed(records)
            ]
