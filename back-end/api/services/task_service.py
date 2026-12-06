import uuid
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import HTTPException, status

from api.db import DutyTaskRecord, ShiftSwapRecord, get_session
from api.models.task import (
    DutyTaskCreate,
    DutyTaskResponse,
    ShiftSwapResponse,
    TaskStatus,
)


def _to_task_response(r: DutyTaskRecord) -> DutyTaskResponse:
    return DutyTaskResponse(
        id=r.id,
        title=r.title,
        task_type=r.task_type,
        location=r.location,
        scheduled_date=r.scheduled_date,
        start_time=r.start_time,
        end_time=r.end_time,
        hourly_rate=r.hourly_rate,
        student_id=r.student_id,
        assigned_by=r.assigned_by,
        status=r.status,
        log_notes=r.log_notes,
        created_at=r.created_at,
    )


class TaskService:
    @staticmethod
    def _parse_time_minutes(t_str: str) -> int:
        parts = t_str.strip().split(":")
        return int(parts[0]) * 60 + int(parts[1])

    @staticmethod
    def check_schedule_conflict(
        student_id: Optional[str], scheduled_date: str, start_time: str, end_time: str
    ) -> Optional[str]:
        if not student_id:
            return None

        from api.services.schedule_service import ScheduleService

        schedule = ScheduleService.get_schedule(student_id)

        try:
            dt = datetime.strptime(scheduled_date, "%Y-%m-%d")
            day_map = {0: "MON", 1: "TUE", 2: "WED", 3: "THU", 4: "FRI", 5: "SAT", 6: "SUN"}
            task_day = day_map.get(dt.weekday(), "")
        except Exception:
            task_day = ""

        task_start_m = TaskService._parse_time_minutes(start_time)
        task_end_m = TaskService._parse_time_minutes(end_time)

        # Check course schedule overlap
        for course in schedule.courses:
            course_days = [d.strip().upper() for d in course.days.split(",")]
            if task_day in course_days and "-" in course.time:
                c_start_str, c_end_str = course.time.split("-")
                c_start_m = TaskService._parse_time_minutes(c_start_str)
                c_end_m = TaskService._parse_time_minutes(c_end_str)
                if (task_start_m < c_end_m) and (task_end_m > c_start_m):
                    return (
                        f"Schedule Conflict: Task time ({start_time}-{end_time}) overlaps with "
                        f"student lecture '{course.name}' ({course.time}) on {task_day}."
                    )

        # Check custom unavailable slots overlap
        if schedule.unavailable_slots:
            for slot in schedule.unavailable_slots:
                if slot.day.upper().strip() == task_day:
                    u_start_m = TaskService._parse_time_minutes(slot.start_time)
                    u_end_m = TaskService._parse_time_minutes(slot.end_time)
                    if (task_start_m < u_end_m) and (task_end_m > u_start_m):
                        return (
                            f"Schedule Conflict: Task time ({start_time}-{end_time}) overlaps with "
                            f"custom marked unavailable window '{slot.note}' ({slot.start_time}-{slot.end_time}) on {task_day}."
                        )

        return None

    @staticmethod
    def get_all_tasks(student_id: Optional[str] = None, status: Optional[str] = None) -> List[DutyTaskResponse]:
        with get_session() as db:
            query = db.query(DutyTaskRecord)
            if student_id:
                query = query.filter(DutyTaskRecord.student_id == student_id)
            if status:
                query = query.filter(DutyTaskRecord.status == status)
            return [_to_task_response(r) for r in query.all()]

    @staticmethod
    def get_task_by_id(task_id: str) -> Optional[DutyTaskResponse]:
        with get_session() as db:
            record = db.get(DutyTaskRecord, task_id)
            return _to_task_response(record) if record else None

    @staticmethod
    def create_task(task_in: DutyTaskCreate) -> DutyTaskResponse:
        conflict_msg = TaskService.check_schedule_conflict(
            task_in.student_id,
            task_in.scheduled_date,
            task_in.start_time,
            task_in.end_time,
        )
        if conflict_msg:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=conflict_msg)

        task_id = str(uuid.uuid4())
        created_at = datetime.now(timezone.utc).isoformat()
        task_type_val = task_in.task_type.value if hasattr(task_in.task_type, "value") else task_in.task_type

        with get_session() as db:
            record = DutyTaskRecord(
                id=task_id,
                title=task_in.title,
                task_type=task_type_val,
                location=task_in.location,
                scheduled_date=task_in.scheduled_date,
                start_time=task_in.start_time,
                end_time=task_in.end_time,
                hourly_rate=task_in.hourly_rate,
                student_id=task_in.student_id,
                assigned_by=task_in.assigned_by,
                status=TaskStatus.PENDING.value,
                log_notes=None,
                created_at=created_at,
            )
            db.add(record)
            db.flush()
            return _to_task_response(record)

    @staticmethod
    def delete_task(task_id: str) -> bool:
        with get_session() as db:
            record = db.get(DutyTaskRecord, task_id)
            if not record:
                return False
            db.delete(record)
            return True

    @staticmethod
    def update_task_status(
        task_id: str, new_status: TaskStatus, notes: Optional[str] = None
    ) -> Optional[DutyTaskResponse]:
        status_val = new_status.value if isinstance(new_status, TaskStatus) else new_status
        with get_session() as db:
            record = db.get(DutyTaskRecord, task_id)
            if not record:
                return None
            record.status = status_val
            if notes:
                record.log_notes = notes
            db.flush()
            return _to_task_response(record)

    @staticmethod
    def get_swaps() -> List[ShiftSwapResponse]:
        with get_session() as db:
            records = db.query(ShiftSwapRecord).all()
            return [
                ShiftSwapResponse(
                    swap_id=r.swap_id,
                    task_id=r.task_id,
                    requestor_id=r.requestor_id,
                    requestor_name=r.requestor_name,
                    target_role=r.target_role,
                    reason=r.reason,
                    status=r.status,
                    created_at=r.created_at,
                )
                for r in records
            ]
