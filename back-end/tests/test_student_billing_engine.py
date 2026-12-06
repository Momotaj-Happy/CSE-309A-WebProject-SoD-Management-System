import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


def get_student_token():
    res = client.post(
        "/api/v1/auth/login",
        json={"email_or_dept_id": "student@sod.edu", "password": "Password123!"}
    )
    assert res.status_code == 200
    return res.json()["access_token"]


def test_get_current_bill():
    token = get_student_token()
    res = client.get(
        "/api/v1/bills/my-current?month_year=2026-07",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res.status_code == 200
    data = res.json()
    assert "bill_id" in data
    assert "total_hours" in data
    assert "total_amount" in data
    assert data["month_year"] == "2026-07"


def test_submit_monthly_bill():
    token = get_student_token()
    payload = {"month_year": "2026-07"}
    res = client.post(
        "/api/v1/bills/submit",
        headers={"Authorization": f"Bearer {token}"},
        json=payload
    )
    assert res.status_code == 201
    data = res.json()
    assert data["status"] == "SUBMITTED"
    assert data["submitted_at"] is not None


def test_student_bill_history():
    token = get_student_token()
    res = client.get(
        "/api/v1/bills/student/mock-1",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res.status_code == 200
    bills = res.json()
    assert isinstance(bills, list)
    assert len(bills) >= 1


def test_dynamic_bill_recalculation_and_hour_overrides():
    token = get_student_token()
    faculty_res = client.post(
        "/api/v1/auth/login",
        json={"email_or_dept_id": "faculty@sod.edu", "password": "Password123!"}
    )
    fac_headers = {"Authorization": f"Bearer {faculty_res.json()['access_token']}"}
    stu_headers = {"Authorization": f"Bearer {token}"}

    me_res = client.get("/api/v1/users/me", headers=stu_headers)
    student_id = me_res.json()["id"]

    # Create and complete a 2-hour task in 2026-08
    task_res = client.post(
        "/api/v1/tasks",
        json={
            "title": "August Lab Setup",
            "task_type": "LAB",
            "location": "Lab 202",
            "scheduled_date": "2026-08-12",
            "start_time": "14:00",
            "end_time": "16:00",
            "hourly_rate": 20.0,
            "student_id": student_id,
            "assigned_by": "Dr. Zaid Fahad",
        },
        headers=fac_headers,
    )
    assert task_res.status_code == 201
    task_id = task_res.json()["id"]

    # Draft bill before completion should have 0 items for 2026-08
    draft_before = client.get("/api/v1/bills/my-current?month_year=2026-08", headers=stu_headers)
    assert draft_before.status_code == 200
    assert len(draft_before.json()["items"]) == 0

    # Student completes the task
    done_res = client.patch(
        f"/api/v1/tasks/{task_id}/status",
        json={"status": "COMPLETED"},
        headers=stu_headers,
    )
    assert done_res.status_code == 200

    # Draft bill should dynamically recalculate to 2.0 hours ($40.00)
    draft_after = client.get("/api/v1/bills/my-current?month_year=2026-08", headers=stu_headers)
    assert draft_after.status_code == 200
    bill_data = draft_after.json()
    assert len(bill_data["items"]) == 1
    assert bill_data["total_hours"] == 2.0
    assert bill_data["total_amount"] == 40.0

    # Submit with edited hours (2.5 hrs -> $50.00) and notes
    submit_res = client.post(
        "/api/v1/bills/submit",
        headers=stu_headers,
        json={
            "month_year": "2026-08",
            "notes": "Extended cleanup by 30 mins",
            "hour_overrides": {task_id: 2.5},
        },
    )
    assert submit_res.status_code == 201
    sub_data = submit_res.json()
    assert sub_data["status"] == "SUBMITTED"
    assert sub_data["total_hours"] == 2.5
    assert sub_data["total_amount"] == 50.0
    assert sub_data["notes"] == "Extended cleanup by 30 mins"


if __name__ == "__main__":
    print("Running Student Monthly Billing unit tests...")
    test_get_current_bill()
    test_submit_monthly_bill()
    test_student_bill_history()
    print("STUDENT MONTHLY BILLING TESTS PASSED SUCCESSFULLY!")
