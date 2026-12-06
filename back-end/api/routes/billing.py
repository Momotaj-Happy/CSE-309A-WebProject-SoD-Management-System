from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from api.models.billing import (
    MonthlyBillResponse,
    BillSubmitPayload,
    BillActionPayload,
    BillStatusEnum,
    BillAuditEntry,
)
from api.models.user import UserRole
from api.services.billing_service import BillingService
from api.services.auth_service import get_current_token_payload, get_current_user

router = APIRouter(prefix="/bills", tags=["Monthly Financial Billing & Approval Pipeline"])


@router.get("/my-current", response_model=MonthlyBillResponse)
def get_current_bill(
    month_year: str = Query("2026-07", description="Month and year (e.g. 2026-07)"),
    payload: dict = Depends(get_current_token_payload)
):
    """Retrieves current student's calculated monthly bill draft or active submission."""
    student_id = payload.get("sub", "mock-1")
    student_name = payload.get("full_name", "Momotaj Happy")
    dept_id = payload.get("dept_id", "SOD-2024-001")

    return BillingService.get_or_create_current_bill(
        student_id=student_id,
        student_name=student_name,
        dept_id=dept_id,
        month_year=month_year
    )


@router.post("/submit", response_model=MonthlyBillResponse, status_code=status.HTTP_201_CREATED)
def submit_monthly_bill(
    submit_payload: BillSubmitPayload,
    payload: dict = Depends(get_current_token_payload)
):
    """Submits draft or rejected monthly bill for faculty verification."""
    student_id = payload.get("sub", "mock-1")
    student_name = payload.get("full_name", "Momotaj Happy")
    dept_id = payload.get("dept_id", "SOD-2024-001")

    try:
        return BillingService.submit_bill(
            student_id=student_id,
            student_name=student_name,
            dept_id=dept_id,
            month_year=submit_payload.month_year,
            notes=submit_payload.notes,
            hour_overrides=submit_payload.hour_overrides
        )
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(ve))


@router.get("/history", response_model=List[MonthlyBillResponse])
def get_bill_history(
    month_year: Optional[str] = Query(None, description="Optional month filter (e.g. 2026-07)"),
    bill_status: Optional[str] = Query(None, alias="status", description="Optional status filter"),
    user: dict = Depends(get_current_user)
):
    """Retrieves bill history scoped to the caller's role."""
    if user.get("role") == UserRole.STUDENT:
        history = BillingService.get_student_bill_history(
            student_id=user["id"],
            dept_id=user.get("dept_id")
        )
        if month_year:
            history = [b for b in history if b.month_year == month_year]
        if bill_status:
            history = [b for b in history if b.status == bill_status]
        return history

    return BillingService.get_all_bills(month_year=month_year, status=bill_status)


@router.get("/audit-log", response_model=List[BillAuditEntry])
def get_bill_audit_log(
    month_year: Optional[str] = Query(None, description="Optional month filter (e.g. 2026-07)"),
    user: dict = Depends(get_current_user)
):
    """Retrieves bill audit trail entries scoped to the caller's role."""
    if user.get("role") == UserRole.STUDENT:
        return BillingService.get_audit_logs(
            student_id=user["id"],
            dept_id=user.get("dept_id"),
            month_year=month_year
        )
    return BillingService.get_audit_logs(month_year=month_year)


@router.get("/student/{student_id}", response_model=List[MonthlyBillResponse])
def get_student_bill_history(
    student_id: str,
    payload: dict = Depends(get_current_token_payload)
):
    """Reads bill history for a specific student."""
    return BillingService.get_student_bill_history(student_id)


@router.get("/pending-verification", response_model=List[MonthlyBillResponse])
def get_pending_verification_bills(payload: dict = Depends(get_current_token_payload)):
    """Lists submitted bills pending faculty verification."""
    return BillingService.get_bills_by_status(BillStatusEnum.SUBMITTED)


@router.get("/pending-approval", response_model=List[MonthlyBillResponse])
def get_pending_approval_bills(payload: dict = Depends(get_current_token_payload)):
    """Lists verified bills pending department manager approval."""
    return BillingService.get_bills_by_status(BillStatusEnum.VERIFIED)


@router.get("/pending", response_model=List[MonthlyBillResponse])
def get_pending_bills(
    month_year: Optional[str] = Query(None, description="Optional month filter (e.g. 2026-07)"),
    user: dict = Depends(get_current_user)
):
    """Retrieves pending bills awaiting verification or approval based on caller's role."""
    return BillingService.get_pending_bills(
        role=user.get("role", "STUDENT"),
        month_year=month_year
    )


@router.patch("/{bill_id}/verify", response_model=MonthlyBillResponse)
def verify_student_bill(
    bill_id: str,
    payload: Optional[BillActionPayload] = None,
    user: dict = Depends(get_current_user)
):
    """Faculty action: Verifies a student's submitted monthly bill (SUBMITTED -> VERIFIED)."""
    if user.get("role") not in (UserRole.FACULTY, UserRole.LAB_MGR, UserRole.DEPT_MGR):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only Faculty or Managers can verify bills.")
    try:
        notes = payload.notes if payload else None
        verified = BillingService.verify_bill(
            bill_id,
            notes=notes,
            performed_by=user.get("full_name", "Faculty Member"),
            role=user.get("role", "FACULTY"),
        )
        if not verified:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bill not found")
        return verified
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(ve))


@router.patch("/{bill_id}/approve", response_model=MonthlyBillResponse)
def approve_student_bill(
    bill_id: str,
    payload: Optional[BillActionPayload] = None,
    user: dict = Depends(get_current_user)
):
    """Department Manager action: Grants final financial approval for a verified bill (VERIFIED -> APPROVED)."""
    if user.get("role") not in (UserRole.LAB_MGR, UserRole.DEPT_MGR):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only Managers can approve bills for payout.")
    try:
        notes = payload.notes if payload else None
        approved = BillingService.approve_bill(
            bill_id,
            notes=notes,
            performed_by=user.get("full_name", "Department Manager"),
            role=user.get("role", "DEPT_MGR"),
        )
        if not approved:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bill not found")
        return approved
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(ve))


@router.patch("/{bill_id}/reject", response_model=MonthlyBillResponse)
def reject_student_bill(
    bill_id: str,
    payload: Optional[BillActionPayload] = None,
    user: dict = Depends(get_current_user)
):
    """Rejects/sends back a student bill submission with review feedback notes."""
    if user.get("role") not in (UserRole.FACULTY, UserRole.LAB_MGR, UserRole.DEPT_MGR):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only Faculty or Managers can reject bills.")
    try:
        notes = payload.notes if payload else None
        rejected = BillingService.reject_bill(
            bill_id,
            notes=notes,
            performed_by=user.get("full_name", "Reviewer"),
            role=user.get("role", "FACULTY"),
        )
        if not rejected:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bill not found")
        return rejected
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(ve))
