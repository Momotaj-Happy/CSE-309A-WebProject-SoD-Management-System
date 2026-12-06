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


def get_faculty_token():
    res = client.post(
        "/api/v1/auth/login",
        json={"email_or_dept_id": "faculty@sod.edu", "password": "Password123!"}
    )
    assert res.status_code == 200
    return res.json()["access_token"]


def test_parse_raw_schedule():
    raw_text = "PHY101 Mechanics 01 Room201 MON:09:00-11:00"
    res = client.post("/api/v1/schedule/parse", json={"raw_text": raw_text})
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert len(data["courses"]) >= 1


def test_parse_full_iras_table():
    raw_text = """Code	Name	Sec	Room	Time	Attendance*	Attendance %	Grade
CSE204	Digital Logic Design	1	MK5006	ST:11:20-12:50	20 / 30	66.67 %	Z
CSE204L	Labwork based on CSE 204	1	CENLAB2	S:13:00-14:30	20 / 30	66.67 %	Z
CSE210	Electronics I	2	BC6012	MW:13:00-14:30	14 / 29	48.28 %	W
CSE210L	Labwork based on CSE 210	1	CENLAB3	W:09:40-11:10	14 / 29	48.28 %	W
CSE309A	Web Programming	6	MK7006L	AR:14:40-16:10	16 / 21	76.19 %	Z
CSE451	Software Engineering	2	BC6013	M:18:30-21:30	10 / 11	90.91 %	Z"""

    res = client.post("/api/v1/schedule/parse", json={"raw_text": raw_text})
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert len(data["courses"]) == 6
    course_ids = [c["id"] for c in data["courses"]]
    assert "CSE204" in course_ids
    assert "CSE309A" in course_ids
    assert "CSE451" in course_ids


def test_parse_iras_format_variants():
    # 1. Condensed (no tabs/spaces between cells)
    condensed = """CodeNameSecRoomTimeAttendance*Attendance %Grade
CSE204Digital Logic Design1MK5006ST:11:20-12:5020 / 3066.67 %Z
CSE204LLabwork based on CSE 2041CENLAB2S:13:00-14:3020 / 3066.67 %Z
CSE309AWeb Programming6MK7006LAR:14:40-16:1016 / 2176.19 %Z"""
    res = client.post("/api/v1/schedule/parse", json={"raw_text": condensed})
    assert res.status_code == 200
    courses = res.json()["courses"]
    assert len(courses) == 3
    assert courses[0] == {
        "id": "CSE204",
        "name": "Digital Logic Design",
        "section": "1",
        "room": "MK5006",
        "days": "SUN, TUE",
        "time": "11:20 - 12:50",
    }
    assert courses[1]["id"] == "CSE204L"
    assert courses[1]["name"] == "Labwork based on CSE 204"
    assert courses[2]["id"] == "CSE309A"
    assert courses[2]["room"] == "MK7006L"
    assert courses[2]["days"] == "SAT, THU"

    # 2. Multi-line cells (one cell per line)
    multiline = """Code
Name
Sec
Room
Time
CSE204
Digital Logic Design
1
MK5006
ST:11:20-12:50
20 / 30
66.67 %
Z
CSE210
Electronics I
2
BC6012
MW:13:00-14:30"""
    res_ml = client.post("/api/v1/schedule/parse", json={"raw_text": multiline})
    assert res_ml.status_code == 200
    ml_courses = res_ml.json()["courses"]
    assert len(ml_courses) == 2
    assert ml_courses[0]["id"] == "CSE204"
    assert ml_courses[1]["id"] == "CSE210"
    assert ml_courses[1]["days"] == "MON, WED"

    # 3. Spaced course codes, hyphenated rooms, AM/PM times, header words in course title
    varied = """1\tCSE 204\tInformation Security\t1\tMK-5006\tST: 11:20 AM - 12:50 PM
2\tCSE 309A\tReal-Time Systems\t6\t3.0\tDMK-7006\tAR 1:00 PM - 2:30 PM"""
    res_var = client.post("/api/v1/schedule/parse", json={"raw_text": varied})
    assert res_var.status_code == 200
    v_courses = res_var.json()["courses"]
    assert len(v_courses) == 2
    assert v_courses[0]["id"] == "CSE204"
    assert v_courses[0]["name"] == "Information Security"
    assert v_courses[0]["room"] == "MK-5006"
    assert v_courses[0]["time"] == "11:20 - 12:50"
    assert v_courses[1]["id"] == "CSE309A"
    assert v_courses[1]["name"] == "Real-Time Systems"
    assert v_courses[1]["room"] == "DMK-7006"
    assert v_courses[1]["time"] == "13:00 - 14:30"

    # 4. Unrecognized text yields empty list
    res_bad = client.post("/api/v1/schedule/parse", json={"raw_text": "random text without schedule"})
    assert res_bad.status_code == 200
    assert res_bad.json()["courses"] == []


def test_save_and_get_schedule():
    token = get_student_token()
    courses_payload = {
        "courses": [
            {
                "id": "CSE309",
                "name": "Web Systems Engineering",
                "section": "1",
                "room": "Lab303",
                "days": "MON,WED",
                "time": "10:00 - 12:00"
            }
        ]
    }

    # Save schedule
    save_res = client.post(
        "/api/v1/schedule/save",
        headers={"Authorization": f"Bearer {token}"},
        json=courses_payload
    )
    assert save_res.status_code == 201
    save_data = save_res.json()
    assert save_data["success"] is True
    assert any(c["id"] == "CSE309" for c in save_data["courses"])

    # Get my schedule
    get_res = client.get(
        "/api/v1/schedule/me",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert get_res.status_code == 200
    get_data = get_res.json()
    assert any(c["id"] == "CSE309" for c in get_data["courses"])


def test_course_update_and_delete_crud():
    token = get_student_token()
    courses_payload = {
        "courses": [
            {
                "id": "CSE204",
                "name": "Digital Logic Design",
                "section": "1",
                "room": "MK5006",
                "days": "SUN, TUE",
                "time": "11:20 - 12:50"
            }
        ]
    }
    client.post("/api/v1/schedule/save", headers={"Authorization": f"Bearer {token}"}, json=courses_payload)

    # PUT Update Course
    update_res = client.put(
        "/api/v1/schedule/courses/CSE204",
        headers={"Authorization": f"Bearer {token}"},
        json={"room": "MK5007", "section": "2"}
    )
    assert update_res.status_code == 200
    updated_course = update_res.json()
    assert updated_course["room"] == "MK5007"
    assert updated_course["section"] == "2"

    # DELETE Course
    del_res = client.delete(
        "/api/v1/schedule/courses/CSE204",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert del_res.status_code == 204


def test_unavailable_slot_crud():
    token = get_student_token()
    slot_payload = {
        "day": "SAT",
        "start_time": "14:00",
        "end_time": "16:00",
        "note": "Lab Research Meeting"
    }

    # Create unavailable slot
    create_res = client.post(
        "/api/v1/schedule/unavailable",
        headers={"Authorization": f"Bearer {token}"},
        json=slot_payload
    )
    assert create_res.status_code == 201
    created_slot = create_res.json()
    assert created_slot["day"] == "SAT"
    assert created_slot["note"] == "Lab Research Meeting"
    slot_id = created_slot["id"]

    # Delete unavailable slot
    del_res = client.delete(
        f"/api/v1/schedule/unavailable/{slot_id}",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert del_res.status_code == 204


def test_faculty_inspect_student_schedule():
    fac_token = get_faculty_token()
    users = client.get("/api/v1/users?search=student@sod.edu", headers={"Authorization": f"Bearer {fac_token}"}).json()
    student_id = users[0]["id"]

    res = client.get(
        f"/api/v1/schedule/student/{student_id}",
        headers={"Authorization": f"Bearer {fac_token}"}
    )
    assert res.status_code == 200
    data = res.json()
    assert "courses" in data


if __name__ == "__main__":
    print("Running Schedule Engine unit tests...")
    test_parse_raw_schedule()
    test_parse_full_iras_table()
    test_save_and_get_schedule()
    test_course_update_and_delete_crud()
    test_unavailable_slot_crud()
    test_faculty_inspect_student_schedule()
    print("SCHEDULE ENGINE BACKEND TESTS PASSED SUCCESSFULLY!")
