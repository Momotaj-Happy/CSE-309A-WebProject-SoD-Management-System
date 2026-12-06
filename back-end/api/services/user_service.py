import uuid
from datetime import datetime, timezone
from typing import List, Optional

from api.db import UserRecord, get_session
from api.models.user import UserCreate, UserResponse, UserRole
from api.services.auth_service import hash_password


def _to_user_dict(record: UserRecord) -> dict:
    return {
        "id": record.id,
        "dept_id": record.dept_id,
        "email": record.email,
        "password_hash": record.password_hash,
        "full_name": record.full_name,
        "role": record.role,
        "created_at": record.created_at,
    }


def _to_user_response(record: UserRecord) -> UserResponse:
    return UserResponse(
        id=record.id,
        dept_id=record.dept_id,
        email=record.email,
        full_name=record.full_name,
        role=record.role,
        created_at=record.created_at,
    )


class UserService:
    @staticmethod
    def get_by_id(user_id: str) -> Optional[UserResponse]:
        with get_session() as db:
            record = db.get(UserRecord, user_id)
            return _to_user_response(record) if record else None

    @staticmethod
    def get_by_email(email: str) -> Optional[dict]:
        email_clean = email.lower().strip()
        with get_session() as db:
            record = db.query(UserRecord).filter(UserRecord.email == email_clean).first()
            return _to_user_dict(record) if record else None

    @staticmethod
    def get_by_dept_id(dept_id: str) -> Optional[dict]:
        dept_clean = dept_id.upper().strip()
        with get_session() as db:
            record = db.query(UserRecord).filter(UserRecord.dept_id == dept_clean).first()
            return _to_user_dict(record) if record else None

    @staticmethod
    def get_all(role_filter: Optional[str] = None, search: Optional[str] = None) -> List[UserResponse]:
        with get_session() as db:
            query = db.query(UserRecord)
            if role_filter:
                query = query.filter(UserRecord.role == role_filter)
            records = query.all()
            results = []
            s = search.lower() if search else None
            for r in records:
                if s and not (
                    s in r.full_name.lower()
                    or s in r.email.lower()
                    or s in r.dept_id.lower()
                ):
                    continue
                results.append(_to_user_response(r))
            return results

    @staticmethod
    def create_user(user_create: UserCreate) -> UserResponse:
        user_id = str(uuid.uuid4())
        created_at = datetime.now(timezone.utc).isoformat()
        role_val = user_create.role.value if isinstance(user_create.role, UserRole) else user_create.role

        with get_session() as db:
            record = UserRecord(
                id=user_id,
                dept_id=user_create.dept_id.upper().strip(),
                email=user_create.email.lower().strip(),
                password_hash=hash_password(user_create.password),
                full_name=user_create.full_name.strip(),
                role=role_val,
                created_at=created_at,
            )
            db.add(record)
            db.flush()
            return _to_user_response(record)

    @staticmethod
    def update_role(user_id: str, new_role: UserRole) -> Optional[UserResponse]:
        role_val = new_role.value if isinstance(new_role, UserRole) else new_role
        with get_session() as db:
            record = db.get(UserRecord, user_id)
            if not record:
                return None
            record.role = role_val
            db.flush()
            return _to_user_response(record)

    @staticmethod
    def delete_user(user_id: str) -> bool:
        with get_session() as db:
            record = db.get(UserRecord, user_id)
            if not record:
                return False
            db.delete(record)
            return True
