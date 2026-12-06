import sys
from pathlib import Path
sys.path.append(str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


def get_auth_headers(email="student@sod.edu"):
    res = client.post(
        "/api/v1/auth/login",
        json={"email_or_dept_id": email, "password": "Password123!"}
    )
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _create_completed_duty_for_student(student_headers, faculty_headers, scheduled_date: str, title: str):
    me_res = client.get("/api/v1/users/me", headers=student_headers)
    assert me_res.status_code == 200
    student_id = me_res.json()["id"]

    task_res = client.post(
        "/api/v1/tasks",
        json={
            "title": title,
            "task_type": "LAB",
            "location": "Lab 202",
            "scheduled_date": scheduled_date,
            "start_time": "14:00",
            "end_time": "16:00",
            "hourly_rate": 20.0,
            "student_id": student_id,
            "assigned_by": "Dr. Zaid Fahad",
        },
        headers=faculty_headers,
    )
    assert task_res.status_code == 201, task_res.text
    task_id = task_res.json()["id"]

    done_res = client.patch(
        f"/api/v1/tasks/{task_id}/status",
        json={"status": "COMPLETED"},
        headers=student_headers,
    )
    assert done_res.status_code == 200, done_res.text
    return task_id


def test_student_billing_lifecycle():
    student_headers = get_auth_headers("student@sod.edu")
    faculty_headers = get_auth_headers("faculty@sod.edu")
    manager_headers = get_auth_headers("deptmgr@sod.edu")

    _create_completed_duty_for_student(
        student_headers, faculty_headers, "2026-10-14", "October Quantum Lab"
    )

    # 1. Student reads current bill
    res_cur = client.get("/api/v1/bills/my-current?month_year=2026-10", headers=student_headers)
    assert res_cur.status_code == 200
    bill = res_cur.json()
    assert bill["total_hours"] == 2.0
    assert bill["total_amount"] == 40.0

    # 2. Student submits monthly bill
    res_sub = client.post(
        "/api/v1/bills/submit",
        headers=student_headers,
        json={"month_year": "2026-10", "notes": "Completed quantum lab research hours."}
    )
    assert res_sub.status_code == 201
    sub_data = res_sub.json()
    assert sub_data["status"] == "SUBMITTED"
    bill_id = sub_data["bill_id"]

    # 3. Faculty reads pending bills
    res_pend_fac = client.get("/api/v1/bills/pending", headers=faculty_headers)
    assert res_pend_fac.status_code == 200
    pending_fac = res_pend_fac.json()
    assert any(b["bill_id"] == bill_id for b in pending_fac)

    # 4. Faculty verifies bill
    res_ver = client.patch(
        f"/api/v1/bills/{bill_id}/verify",
        headers=faculty_headers,
        json={"action": "VERIFY", "notes": "Task log notes verified."}
    )
    assert res_ver.status_code == 200
    ver_data = res_ver.json()
    assert ver_data["status"] == "VERIFIED"

    # 5. Manager approves bill
    res_app = client.patch(
        f"/api/v1/bills/{bill_id}/approve",
        headers=manager_headers,
        json={"action": "APPROVE", "notes": "Approved for departmental payout."}
    )
    assert res_app.status_code == 200
    app_data = res_app.json()
    assert app_data["status"] == "APPROVED"


def test_bill_reject_resubmit_and_audit_trail():
    student_headers = get_auth_headers("student@sod.edu")
    faculty_headers = get_auth_headers("faculty@sod.edu")
    manager_headers = get_auth_headers("deptmgr@sod.edu")

    # Empty month with no completed duties cannot be submitted and is not persisted in history
    empty_res = client.post(
        "/api/v1/bills/submit",
        headers=student_headers,
        json={"month_year": "2026-12", "notes": "Empty bill"},
    )
    assert empty_res.status_code == 400

    _create_completed_duty_for_student(
        student_headers, faculty_headers, "2026-09-16", "September Electronics Lab"
    )

    # Submit September 2026 bill
    sub_res = client.post(
        "/api/v1/bills/submit",
        headers=student_headers,
        json={"month_year": "2026-09", "notes": "Initial September submission"},
    )
    assert sub_res.status_code == 201
    bill_id = sub_res.json()["bill_id"]

    # Student cannot verify or approve
    assert client.patch(f"/api/v1/bills/{bill_id}/verify", headers=student_headers).status_code == 403
    assert client.patch(f"/api/v1/bills/{bill_id}/approve", headers=faculty_headers).status_code == 403

    # Faculty rejects bill
    rej_res = client.patch(
        f"/api/v1/bills/{bill_id}/reject",
        headers=faculty_headers,
        json={"action": "REJECT", "notes": "Please clarify lab hours"},
    )
    assert rej_res.status_code == 200
    assert rej_res.json()["status"] == "REJECTED"

    # Student resubmits bill
    resub_res = client.post(
        "/api/v1/bills/submit",
        headers=student_headers,
        json={"month_year": "2026-09", "notes": "Updated lab hours"},
    )
    assert resub_res.status_code == 201
    assert resub_res.json()["status"] == "SUBMITTED"

    # History & audit trail visible to student and managers
    stu_hist = client.get("/api/v1/bills/history?month_year=2026-09", headers=student_headers)
    assert stu_hist.status_code == 200
    assert any(b["bill_id"] == bill_id for b in stu_hist.json())

    audit_res = client.get("/api/v1/bills/audit-log?month_year=2026-09", headers=manager_headers)
    assert audit_res.status_code == 200
    actions = [e["action"] for e in audit_res.json() if e["bill_id"] == bill_id]
    assert "SUBMITTED" in actions
    assert "REJECTED" in actions
