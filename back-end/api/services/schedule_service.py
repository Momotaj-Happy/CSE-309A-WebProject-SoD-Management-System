import json
import uuid
from datetime import datetime, timezone
from typing import List, Optional

from api.db import ScheduleRecord, get_session
from api.models.schedule import (
    CourseItem,
    CourseUpdate,
    ScheduleResponse,
    UnavailableSlotCreate,
    UnavailableSlotResponse,
)


class ScheduleService:
    @staticmethod
    def get_schedule(student_id: str) -> ScheduleResponse:
        with get_session() as db:
            record = db.get(ScheduleRecord, student_id)
            if not record:
                return ScheduleResponse(success=True, courses=[], unavailable_slots=[])
            courses = [CourseItem(**c) for c in json.loads(record.courses_json or "[]")]
            slots = [UnavailableSlotResponse(**s) for s in json.loads(record.unavailable_slots_json or "[]")]
            return ScheduleResponse(success=True, courses=courses, unavailable_slots=slots)

    @staticmethod
    def save_schedule(student_id: str, courses: List[CourseItem]) -> ScheduleResponse:
        with get_session() as db:
            record = db.get(ScheduleRecord, student_id)
            serialized = json.dumps([c.model_dump() for c in courses])
            if not record:
                record = ScheduleRecord(
                    student_id=student_id,
                    courses_json=serialized,
                    unavailable_slots_json="[]",
                )
                db.add(record)
            else:
                record.courses_json = serialized
        return ScheduleService.get_schedule(student_id)

    @staticmethod
    def update_course(student_id: str, course_id: str, payload: CourseUpdate) -> Optional[CourseItem]:
        with get_session() as db:
            record = db.get(ScheduleRecord, student_id)
            if not record:
                return None
            courses = json.loads(record.courses_json or "[]")
            for c in courses:
                if c["id"] == course_id:
                    if payload.name is not None:
                        c["name"] = payload.name.strip()
                    if payload.section is not None:
                        c["section"] = payload.section.strip()
                    if payload.room is not None:
                        c["room"] = payload.room.strip()
                    if payload.days is not None:
                        c["days"] = payload.days.strip()
                    if payload.time is not None:
                        c["time"] = payload.time.strip()
                    record.courses_json = json.dumps(courses)
                    return CourseItem(**c)
            return None

    @staticmethod
    def delete_course(student_id: str, course_id: str) -> bool:
        with get_session() as db:
            record = db.get(ScheduleRecord, student_id)
            if not record:
                return False
            courses = json.loads(record.courses_json or "[]")
            filtered = [c for c in courses if c["id"] != course_id]
            if len(filtered) == len(courses):
                return False
            record.courses_json = json.dumps(filtered)
            return True

    @staticmethod
    def add_unavailable_slot(student_id: str, payload: UnavailableSlotCreate) -> UnavailableSlotResponse:
        slot_id = str(uuid.uuid4())
        created_at = datetime.now(timezone.utc).isoformat()
        new_slot = UnavailableSlotResponse(
            id=slot_id,
            day=payload.day.upper().strip(),
            start_time=payload.start_time.strip(),
            end_time=payload.end_time.strip(),
            note=payload.note or "Unavailable",
            created_at=created_at,
        )
        with get_session() as db:
            record = db.get(ScheduleRecord, student_id)
            if not record:
                record = ScheduleRecord(
                    student_id=student_id,
                    courses_json="[]",
                    unavailable_slots_json=json.dumps([new_slot.model_dump()]),
                )
                db.add(record)
            else:
                slots = json.loads(record.unavailable_slots_json or "[]")
                slots.append(new_slot.model_dump())
                record.unavailable_slots_json = json.dumps(slots)
        return new_slot

    @staticmethod
    def delete_unavailable_slot(student_id: str, slot_id: str) -> bool:
        with get_session() as db:
            record = db.get(ScheduleRecord, student_id)
            if not record:
                return False
            slots = json.loads(record.unavailable_slots_json or "[]")
            filtered = [s for s in slots if s["id"] != slot_id]
            if len(filtered) == len(slots):
                return False
            record.unavailable_slots_json = json.dumps(filtered)
            return True
