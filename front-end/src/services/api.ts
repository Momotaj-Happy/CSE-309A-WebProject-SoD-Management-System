import type { User, AuthResponse, UserLoginPayload, UserRegisterPayload, UpdateRolePayload } from '../types/user';
import type { DutyTask, ShiftSwap, TaskStatus } from '../types/task';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1'
).replace(/\/+$/, '');

// Interfaces for Schedule Engine
export interface Course {
  id: string;
  name: string;
  section: string;
  room: string;
  days: string;
  time: string;
}

export interface UnavailableSlot {
  id: string;
  day: string;
  start_time: string;
  end_time: string;
  note: string;
  created_at?: string;
}

export interface ScheduleResponse {
  success: boolean;
  courses: Course[];
  unavailable_slots?: UnavailableSlot[];
}

// Initial fallback mock databases
const MOCK_USERS: User[] = [
  {
    id: 'mock-1',
    dept_id: 'SOD-2024-001',
    email: 'student@sod.edu',
    full_name: 'Momotaj Happy',
    role: 'STUDENT',
    created_at: new Date().toISOString()
  },
  {
    id: 'mock-student-2',
    dept_id: 'SOD-2024-002',
    email: 'student2@sod.edu',
    full_name: 'Ariana Rahman',
    role: 'STUDENT',
    created_at: new Date().toISOString()
  },
  {
    id: 'mock-student-3',
    dept_id: 'SOD-2024-003',
    email: 'student3@sod.edu',
    full_name: 'Tanvir Hasan',
    role: 'STUDENT',
    created_at: new Date().toISOString()
  },
  {
    id: 'mock-2',
    dept_id: 'FAC-2024-101',
    email: 'faculty@sod.edu',
    full_name: 'Dr. Zaid Fahad',
    role: 'FACULTY',
    created_at: new Date().toISOString()
  },
  {
    id: 'mock-3',
    dept_id: 'LBM-2024-201',
    email: 'labmgr@sod.edu',
    full_name: 'Sarah Connor',
    role: 'LAB_MGR',
    created_at: new Date().toISOString()
  },
  {
    id: 'mock-4',
    dept_id: 'DPM-2024-301',
    email: 'deptmgr@sod.edu',
    full_name: 'Prof. Charles Xavier',
    role: 'DEPT_MGR',
    created_at: new Date().toISOString()
  }
];

const MOCK_TASKS: DutyTask[] = [
  {
    id: 'task-1',
    title: 'Physics 101 Mechanics Lab Prep',
    task_type: 'LAB',
    location: 'Science Bldg Lab 201',
    scheduled_date: '2026-07-24',
    start_time: '09:00',
    end_time: '12:00',
    hourly_rate: 18.50,
    student_id: 'mock-1',
    assigned_by: 'Dr. Zaid Fahad',
    status: 'PENDING',
    log_notes: 'Calibrate oscilloscopes and set up optics apparatus.',
    created_at: new Date().toISOString()
  },
  {
    id: 'task-2',
    title: 'Chemistry Midterm Exam Invigilation',
    task_type: 'EXAM',
    location: 'Auditorium Hall B',
    scheduled_date: '2026-07-25',
    start_time: '14:00',
    end_time: '17:00',
    hourly_rate: 20.00,
    student_id: 'mock-1',
    assigned_by: 'Prof. Charles Xavier',
    status: 'PENDING',
    log_notes: 'Distribute exam booklets and verify student ID cards.',
    created_at: new Date().toISOString()
  },
  {
    id: 'task-3',
    title: 'Quantum Research Data Analysis',
    task_type: 'FACULTY',
    location: 'Faculty Office 405',
    scheduled_date: '2026-07-26',
    start_time: '10:00',
    end_time: '13:00',
    hourly_rate: 22.00,
    student_id: 'mock-1',
    assigned_by: 'Dr. Zaid Fahad',
    status: 'COMPLETED',
    log_notes: 'Processed Python spectra dataset cleanly.',
    created_at: new Date().toISOString()
  }
];

const MOCK_SWAPS: ShiftSwap[] = [
  {
    swap_id: 'swap-1',
    task_id: 'task-1',
    requestor_id: 'mock-1',
    requestor_name: 'Momotaj Happy',
    target_role: 'STUDENT',
    reason: 'Academic schedule overlap with PHY202 lecture at 09:00 AM.',
    status: 'OPEN',
    created_at: new Date().toISOString()
  }
];

let MOCK_SAVED_SCHEDULE: ScheduleResponse = {
  success: true,
  courses: [
    {
      id: 'PHY101',
      name: 'General Physics I',
      section: '1',
      room: 'Lab201',
      days: 'MON,WED',
      time: '09:00 - 11:00'
    },
    {
      id: 'MAT201',
      name: 'Multivariable Calculus',
      section: '2',
      room: 'HallB',
      days: 'TUE,THU',
      time: '11:30 - 13:00'
    }
  ],
  unavailable_slots: [
    {
      id: 'slot-1',
      day: 'SUN',
      start_time: '10:00',
      end_time: '12:00',
      note: 'Departmental Study Circle'
    }
  ]
};

const MOCK_BILLS: any[] = [
  {
    bill_id: 'bill-2026-07-mock1',
    student_id: 'mock-1',
    student_name: 'Momotaj Happy',
    dept_id: 'SOD-2024-001',
    month_year: '2026-07',
    total_hours: 6.0,
    total_amount: 120.0,
    status: 'DRAFT',
    items: [
      {
        task_id: 'task-3',
        title: 'Quantum Research Data Analysis',
        scheduled_date: '2026-07-26',
        hours: 3.0,
        hourly_rate: 22.0,
        subtotal: 66.0
      },
      {
        task_id: 'task-demo-completed',
        title: 'Physics 101 Lab Assistant Duty',
        scheduled_date: '2026-07-20',
        hours: 3.0,
        hourly_rate: 18.0,
        subtotal: 54.0
      }
    ],
    submitted_at: null,
    verified_at: null,
    approved_at: null,
    rejection_reason: null,
    notes: null
  },
  {
    bill_id: 'bill-2026-06-mock1',
    student_id: 'mock-1',
    student_name: 'Momotaj Happy',
    dept_id: 'SOD-2024-001',
    month_year: '2026-06',
    total_hours: 5.0,
    total_amount: 95.0,
    status: 'APPROVED',
    items: [
      {
        task_id: 'task-june-1',
        title: 'Optics Lab Calibration',
        scheduled_date: '2026-06-14',
        hours: 2.0,
        hourly_rate: 20.0,
        subtotal: 40.0
      },
      {
        task_id: 'task-june-2',
        title: 'Physics Final Exam Invigilation',
        scheduled_date: '2026-06-22',
        hours: 3.0,
        hourly_rate: 18.33,
        subtotal: 55.0
      }
    ],
    submitted_at: '2026-06-28T10:00:00Z',
    verified_at: '2026-06-29T11:30:00Z',
    approved_at: '2026-06-30T15:00:00Z',
    rejection_reason: null,
    notes: 'Approved for June stipend payout.'
  }
];

const MOCK_BILL_AUDIT_LOGS: any[] = [
  {
    id: 'bill-audit-seed-3',
    bill_id: 'bill-2026-06-mock1',
    student_id: 'mock-1',
    student_name: 'Momotaj Happy',
    month_year: '2026-06',
    action: 'APPROVED',
    performed_by: 'Prof. Charles Xavier',
    role: 'DEPT_MGR',
    amount: 95.0,
    notes: 'Approved for June stipend payout.',
    timestamp: '2026-06-30T15:00:00Z'
  },
  {
    id: 'bill-audit-seed-2',
    bill_id: 'bill-2026-06-mock1',
    student_id: 'mock-1',
    student_name: 'Momotaj Happy',
    month_year: '2026-06',
    action: 'VERIFIED',
    performed_by: 'Dr. Zaid Fahad',
    role: 'FACULTY',
    amount: 95.0,
    notes: 'Verified lab & exam hours.',
    timestamp: '2026-06-29T11:30:00Z'
  },
  {
    id: 'bill-audit-seed-1',
    bill_id: 'bill-2026-06-mock1',
    student_id: 'mock-1',
    student_name: 'Momotaj Happy',
    month_year: '2026-06',
    action: 'SUBMITTED',
    performed_by: 'Momotaj Happy',
    role: 'STUDENT',
    amount: 95.0,
    notes: 'Submitted June 2026 duty hours.',
    timestamp: '2026-06-28T10:00:00Z'
  }
];

function recordMockBillAudit(
  bill: any,
  action: string,
  performedBy: string,
  role: string,
  notes?: string
) {
  MOCK_BILL_AUDIT_LOGS.unshift({
    id: `bill-audit-${Date.now()}`,
    bill_id: bill.bill_id,
    student_id: bill.student_id,
    student_name: bill.student_name,
    month_year: bill.month_year,
    action,
    performed_by: performedBy,
    role,
    amount: bill.total_amount,
    notes: notes || `${action} action recorded.`,
    timestamp: new Date().toISOString()
  });
}

class ApiClient {
  private getToken(): string | null {
    return localStorage.getItem('sod_auth_token');
  }

  private getHeaders(): HeadersInit {
    const token = this.getToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  }

  async login(payload: UserLoginPayload): Promise<AuthResponse> {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ detail: 'Authentication failed' }));
        throw new Error(errorData.detail || 'Login failed');
      }

      const data: AuthResponse = await response.json();
      localStorage.setItem('sod_auth_token', data.access_token);
      return data;
    } catch (err: any) {
      if (err.message && !err.message.includes('fetch')) throw err;
      const cleanIdent = payload.email_or_dept_id.toLowerCase().trim();
      const matched = MOCK_USERS.find(
        (u) => u.email.toLowerCase() === cleanIdent || u.dept_id.toLowerCase() === cleanIdent
      );
      if (matched && payload.password.length >= 6) {
        const mockToken = `mock-token-${matched.id}`;
        localStorage.setItem('sod_auth_token', mockToken);
        return { access_token: mockToken, token_type: 'bearer', user: matched };
      }
      throw new Error('Invalid credentials or server unreachable.');
    }
  }

  async register(payload: UserRegisterPayload): Promise<AuthResponse> {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ detail: 'Registration failed' }));
        throw new Error(errorData.detail || 'Registration failed');
      }

      const data: AuthResponse = await response.json();
      localStorage.setItem('sod_auth_token', data.access_token);
      return data;
    } catch (err: any) {
      if (err.message && !err.message.includes('fetch')) throw err;
      const newUser: User = {
        id: `mock-${Date.now()}`,
        dept_id: payload.dept_id,
        email: payload.email,
        full_name: payload.full_name,
        role: payload.role,
        created_at: new Date().toISOString()
      };
      MOCK_USERS.push(newUser);
      const mockToken = `mock-token-${newUser.id}`;
      localStorage.setItem('sod_auth_token', mockToken);
      return { access_token: mockToken, token_type: 'bearer', user: newUser };
    }
  }

  async getCurrentUser(): Promise<User> {
    try {
      const response = await fetch(`${API_BASE_URL}/users/me`, {
        method: 'GET',
        headers: this.getHeaders()
      });

      if (!response.ok) throw new Error('Session expired or invalid token');
      return await response.json();
    } catch (err: any) {
      const token = this.getToken();
      if (token && token.startsWith('mock-token-')) {
        const userId = token.replace('mock-token-', '');
        const matched = MOCK_USERS.find((u) => u.id === userId);
        if (matched) return matched;
      }
      throw err;
    }
  }

  async listUsers(role?: string, search?: string): Promise<User[]> {
    try {
      const params = new URLSearchParams();
      if (role) params.append('role', role);
      if (search) params.append('search', search);

      const url = `${API_BASE_URL}/users${params.toString() ? `?${params.toString()}` : ''}`;
      const response = await fetch(url, { method: 'GET', headers: this.getHeaders() });
      if (!response.ok) throw new Error('Failed to fetch user directory');
      return await response.json();
    } catch (err: any) {
      let results = [...MOCK_USERS];
      if (role) results = results.filter((u) => u.role === role);
      if (search) {
        const s = search.toLowerCase();
        results = results.filter(
          (u) =>
            u.full_name.toLowerCase().includes(s) ||
            u.email.toLowerCase().includes(s) ||
            u.dept_id.toLowerCase().includes(s)
        );
      }
      return results;
    }
  }

  async updateUserRole(payload: UpdateRolePayload): Promise<User> {
    try {
      const response = await fetch(`${API_BASE_URL}/admin/roles`, {
        method: 'PATCH',
        headers: this.getHeaders(),
        body: JSON.stringify(payload)
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({ detail: 'Role update failed' }));
        throw new Error(errData.detail || 'Permission denied or user not found');
      }
      return await response.json();
    } catch (err: any) {
      if (err.message && !err.message.includes('fetch')) throw err;
      const target = MOCK_USERS.find((u) => u.id === payload.user_id);
      if (target) {
        target.role = payload.role;
        return { ...target };
      }
      throw new Error('User not found');
    }
  }

  async deleteUser(userId: string): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/users/${userId}`, {
        method: 'DELETE',
        headers: this.getHeaders()
      });
      if (!response.ok) throw new Error('Failed to delete user');
    } catch (err: any) {
      if (err.message && !err.message.includes('fetch')) throw err;
      const index = MOCK_USERS.findIndex((u) => u.id === userId);
      if (index !== -1) MOCK_USERS.splice(index, 1);
    }
  }

  // Schedule Engine REST Methods
  async saveSchedule(courses: Course[]): Promise<ScheduleResponse> {
    try {
      const response = await fetch(`${API_BASE_URL}/schedule/save`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ courses })
      });
      if (!response.ok) throw new Error('Failed to save schedule');
      return await response.json();
    } catch (err: any) {
      MOCK_SAVED_SCHEDULE.courses = courses;
      return MOCK_SAVED_SCHEDULE;
    }
  }

  async getSchedule(): Promise<ScheduleResponse> {
    try {
      const response = await fetch(`${API_BASE_URL}/schedule/me`, {
        method: 'GET',
        headers: this.getHeaders()
      });
      if (!response.ok) throw new Error('Failed to fetch schedule');
      return await response.json();
    } catch (err: any) {
      return MOCK_SAVED_SCHEDULE;
    }
  }

  async getStudentSchedule(studentId: string): Promise<ScheduleResponse> {
    try {
      const response = await fetch(`${API_BASE_URL}/schedule/student/${studentId}`, {
        method: 'GET',
        headers: this.getHeaders()
      });
      if (!response.ok) throw new Error('Failed to fetch student schedule');
      return await response.json();
    } catch (err: any) {
      return MOCK_SAVED_SCHEDULE;
    }
  }

  async addUnavailableSlot(payload: { day: string; start_time: string; end_time: string; note?: string }): Promise<UnavailableSlot> {
    try {
      const response = await fetch(`${API_BASE_URL}/schedule/unavailable`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw new Error('Failed to add unavailable slot');
      return await response.json();
    } catch (err: any) {
      const newSlot: UnavailableSlot = {
        id: `slot-${Date.now()}`,
        day: payload.day.toUpperCase(),
        start_time: payload.start_time,
        end_time: payload.end_time,
        note: payload.note || 'Unavailable'
      };
      if (!MOCK_SAVED_SCHEDULE.unavailable_slots) MOCK_SAVED_SCHEDULE.unavailable_slots = [];
      MOCK_SAVED_SCHEDULE.unavailable_slots.push(newSlot);
      return newSlot;
    }
  }

  async deleteUnavailableSlot(slotId: string): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/schedule/unavailable/${slotId}`, {
        method: 'DELETE',
        headers: this.getHeaders()
      });
      if (!response.ok) throw new Error('Failed to delete unavailable slot');
    } catch (err: any) {
      if (MOCK_SAVED_SCHEDULE.unavailable_slots) {
        MOCK_SAVED_SCHEDULE.unavailable_slots = MOCK_SAVED_SCHEDULE.unavailable_slots.filter((s) => s.id !== slotId);
      }
    }
  }

  async updateCourse(courseId: string, payload: Partial<Course>): Promise<Course> {
    try {
      const response = await fetch(`${API_BASE_URL}/schedule/courses/${courseId}`, {
        method: 'PUT',
        headers: this.getHeaders(),
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw new Error('Failed to update course');
      return await response.json();
    } catch (err: any) {
      const target = MOCK_SAVED_SCHEDULE.courses.find((c) => c.id === courseId);
      if (target) {
        Object.assign(target, payload);
        return { ...target };
      }
      throw new Error('Course not found');
    }
  }

  async deleteCourse(courseId: string): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/schedule/courses/${courseId}`, {
        method: 'DELETE',
        headers: this.getHeaders()
      });
      if (!response.ok) throw new Error('Failed to delete course');
    } catch (err: any) {
      MOCK_SAVED_SCHEDULE.courses = MOCK_SAVED_SCHEDULE.courses.filter((c) => c.id !== courseId);
    }
  }

  // Duty Tasks & Dashboard API
  async listTasks(): Promise<DutyTask[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/tasks`, {
        method: 'GET',
        headers: this.getHeaders()
      });
      if (!response.ok) throw new Error('Failed to fetch tasks');
      return await response.json();
    } catch (err: any) {
      return [...MOCK_TASKS];
    }
  }

  async createTask(payload: any): Promise<DutyTask> {
    try {
      const response = await fetch(`${API_BASE_URL}/tasks`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(payload)
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({ detail: 'Failed to create task' }));
        throw new Error(errData.detail || 'Failed to create task');
      }
      return await response.json();
    } catch (err: any) {
      if (err.message && !err.message.includes('fetch')) throw err;
      const newTask: DutyTask = {
        id: `task-${Date.now()}`,
        title: payload.title,
        task_type: payload.task_type || 'LAB',
        location: payload.location,
        scheduled_date: payload.scheduled_date,
        start_time: payload.start_time,
        end_time: payload.end_time,
        hourly_rate: payload.hourly_rate || 18.5,
        student_id: payload.student_id || 'mock-1',
        assigned_by: payload.assigned_by || 'Faculty Member',
        status: 'PENDING',
        created_at: new Date().toISOString()
      };
      MOCK_TASKS.unshift(newTask);
      return newTask;
    }
  }

  async updateTaskStatus(taskId: string, status: TaskStatus, log_notes?: string): Promise<DutyTask> {
    try {
      const response = await fetch(`${API_BASE_URL}/tasks/${taskId}/status`, {
        method: 'PATCH',
        headers: this.getHeaders(),
        body: JSON.stringify({ status, log_notes })
      });
      if (!response.ok) throw new Error('Failed to update task status');
      return await response.json();
    } catch (err: any) {
      const task = MOCK_TASKS.find((t) => t.id === taskId);
      if (task) {
        task.status = status;
        if (log_notes) task.log_notes = log_notes;
        return { ...task };
      }
      throw new Error('Task not found');
    }
  }

  async createSwap(taskId: string, reason: string): Promise<ShiftSwap> {
    try {
      const response = await fetch(`${API_BASE_URL}/tasks/swaps`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ task_id: taskId, reason })
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({ detail: 'Failed to create shift swap' }));
        throw new Error(errData.detail || 'Failed to create shift swap');
      }
      return await response.json();
    } catch (err: any) {
      if (err.message && !err.message.includes('fetch')) throw err;
      const task = MOCK_TASKS.find((t) => t.id === taskId);
      if (task) task.status = 'SWAPPED';
      const newSwap: ShiftSwap = {
        swap_id: `swap-${Date.now()}`,
        task_id: taskId,
        requestor_id: 'mock-1',
        requestor_name: 'Momotaj Happy',
        target_role: 'STUDENT',
        reason,
        status: 'OPEN',
        created_at: new Date().toISOString()
      };
      MOCK_SWAPS.push(newSwap);
      return newSwap;
    }
  }

  async downloadDutyReportCsv(status?: string, taskType?: string): Promise<void> {
    let csvText = '';
    try {
      const params = new URLSearchParams();
      if (status) params.append('status', status);
      if (taskType) params.append('task_type', taskType);
      const url = `${API_BASE_URL}/export/report/csv${params.toString() ? `?${params.toString()}` : ''}`;
      const response = await fetch(url, {
        method: 'GET',
        headers: this.getHeaders()
      });
      if (!response.ok) throw new Error('Failed to download CSV report');
      csvText = await response.text();
    } catch {
      const headers = ['Task ID', 'Title', 'Type', 'Location', 'Scheduled Date', 'Start Time', 'End Time', 'Hourly Rate ($)', 'Student ID', 'Assigned By', 'Status'];
      const rows = MOCK_TASKS.map((t) =>
        [t.id, `"${t.title}"`, t.task_type, `"${t.location}"`, t.scheduled_date, t.start_time, t.end_time, t.hourly_rate, t.student_id || '', `"${t.assigned_by}"`, t.status].join(',')
      );
      csvText = [headers.join(','), ...rows].join('\n');
    }

    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = 'sod_duty_report.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
  }

  async listSwaps(): Promise<ShiftSwap[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/tasks/swaps`, {
        method: 'GET',
        headers: this.getHeaders()
      });
      if (!response.ok) throw new Error('Failed to fetch swaps');
      return await response.json();
    } catch (err: any) {
      return [...MOCK_SWAPS];
    }
  }

  async acceptSwap(swapId: string): Promise<ShiftSwap> {
    try {
      const response = await fetch(`${API_BASE_URL}/tasks/swaps/${swapId}/accept`, {
        method: 'POST',
        headers: this.getHeaders()
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({ detail: 'Failed to accept swap' }));
        throw new Error(errData.detail || 'Failed to accept swap');
      }
      return await response.json();
    } catch (err: any) {
      const target = MOCK_SWAPS.find((s) => s.swap_id === swapId);
      if (target) {
        target.status = 'ACCEPTED';
        return { ...target };
      }
      throw err;
    }
  }

  async cancelSwap(swapId: string): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/tasks/swaps/${swapId}`, {
        method: 'DELETE',
        headers: this.getHeaders()
      });
      if (!response.ok) throw new Error('Failed to cancel swap');
    } catch (err: any) {
      const index = MOCK_SWAPS.findIndex((s) => s.swap_id === swapId);
      if (index !== -1) MOCK_SWAPS.splice(index, 1);
    }
  }

  async getSwapAuditLog(): Promise<any[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/tasks/swaps/audit-log`, {
        method: 'GET',
        headers: this.getHeaders()
      });
      if (!response.ok) throw new Error('Failed to fetch swap audit log');
      return await response.json();
    } catch (err: any) {
      return [
        {
          id: 'audit-1',
          event_type: 'SWAP_CREATED',
          swap_id: 'swap-1',
          task_id: 'task-1',
          performed_by: 'Momotaj Happy',
          details: 'Shift swap requested for Physics 101 Mechanics Lab Prep',
          timestamp: new Date().toISOString()
        }
      ];
    }
  }

  async getCurrentBill(monthYear: string = '2026-07'): Promise<any> {
    try {
      const response = await fetch(`${API_BASE_URL}/bills/my-current?month_year=${monthYear}`, {
        method: 'GET',
        headers: this.getHeaders()
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({ detail: 'Failed to fetch current bill' }));
        throw new Error(errData.detail || 'Failed to fetch current bill');
      }
      return await response.json();
    } catch (err: any) {
      if (err.message && !err.message.includes('fetch')) throw err;
      const existing = MOCK_BILLS.find((b) => b.month_year === monthYear);
      if (existing) return { ...existing, items: [...existing.items] };
      return {
        bill_id: `bill-${monthYear}-mock1`,
        student_id: 'mock-1',
        student_name: 'Momotaj Happy',
        dept_id: 'SOD-2024-001',
        month_year: monthYear,
        total_hours: 0,
        total_amount: 0,
        status: 'DRAFT',
        items: [],
        submitted_at: null,
        verified_at: null,
        approved_at: null
      };
    }
  }

  async submitBill(
    monthYear: string = '2026-07',
    notes?: string,
    hourOverrides?: Record<string, number>
  ): Promise<any> {
    try {
      const response = await fetch(`${API_BASE_URL}/bills/submit`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({
          month_year: monthYear,
          notes,
          hour_overrides: hourOverrides
        })
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({ detail: 'Failed to submit bill' }));
        throw new Error(errData.detail || 'Failed to submit bill');
      }
      return await response.json();
    } catch (err: any) {
      if (err.message && !err.message.includes('fetch')) throw err;
      const target = MOCK_BILLS.find((b) => b.month_year === monthYear);
      if (!target || !target.items || target.items.length === 0) {
        throw new Error('Cannot submit an empty bill with no completed duties for this month.');
      }
      if (hourOverrides) {
        let totalHrs = 0;
        let totalAmt = 0;
        target.items = target.items.map((item: any) => {
          const hrs = hourOverrides[item.task_id] > 0 ? hourOverrides[item.task_id] : item.hours;
          const subtotal = Math.round(hrs * item.hourly_rate * 100) / 100;
          totalHrs += hrs;
          totalAmt += subtotal;
          return { ...item, hours: hrs, subtotal };
        });
        target.total_hours = Math.round(totalHrs * 100) / 100;
        target.total_amount = Math.round(totalAmt * 100) / 100;
      }
      target.status = 'SUBMITTED';
      target.submitted_at = new Date().toISOString();
      target.rejection_reason = null;
      if (notes && notes.trim()) target.notes = notes.trim();
      recordMockBillAudit(
        target,
        'SUBMITTED',
        target.student_name,
        'STUDENT',
        notes?.trim() || 'Monthly duty bill submitted.'
      );
      return { ...target, items: [...target.items] };
    }
  }

  async getStudentBillHistory(studentId: string): Promise<any[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/bills/student/${studentId}`, {
        method: 'GET',
        headers: this.getHeaders()
      });
      if (!response.ok) throw new Error('Failed to fetch bill history');
      return await response.json();
    } catch {
      return MOCK_BILLS.filter((b) => b.student_id === studentId || studentId === 'mock-1');
    }
  }

  async getBillHistory(monthYear?: string, status?: string): Promise<any[]> {
    try {
      const params = new URLSearchParams();
      if (monthYear) params.append('month_year', monthYear);
      if (status) params.append('status', status);
      const url = `${API_BASE_URL}/bills/history${params.toString() ? `?${params.toString()}` : ''}`;
      const response = await fetch(url, {
        method: 'GET',
        headers: this.getHeaders()
      });
      if (!response.ok) throw new Error('Failed to fetch bill history');
      return await response.json();
    } catch {
      return MOCK_BILLS.filter((b) => {
        if (monthYear && b.month_year !== monthYear) return false;
        if (status && b.status !== status) return false;
        return true;
      });
    }
  }

  async getBillAuditLog(monthYear?: string): Promise<any[]> {
    try {
      const params = new URLSearchParams();
      if (monthYear) params.append('month_year', monthYear);
      const url = `${API_BASE_URL}/bills/audit-log${params.toString() ? `?${params.toString()}` : ''}`;
      const response = await fetch(url, {
        method: 'GET',
        headers: this.getHeaders()
      });
      if (!response.ok) throw new Error('Failed to fetch bill audit log');
      return await response.json();
    } catch {
      return MOCK_BILL_AUDIT_LOGS.filter((e) => !monthYear || e.month_year === monthYear);
    }
  }

  async getPendingBills(monthYear?: string): Promise<any[]> {
    try {
      const params = new URLSearchParams();
      if (monthYear) params.append('month_year', monthYear);
      const url = `${API_BASE_URL}/bills/pending${params.toString() ? `?${params.toString()}` : ''}`;
      const response = await fetch(url, {
        method: 'GET',
        headers: this.getHeaders()
      });
      if (!response.ok) throw new Error('Failed to fetch pending bills');
      return await response.json();
    } catch {
      return MOCK_BILLS.filter(
        (b) =>
          (b.status === 'SUBMITTED' || b.status === 'VERIFIED') &&
          (!monthYear || b.month_year === monthYear)
      );
    }
  }

  async verifyBill(billId: string, notes?: string): Promise<any> {
    try {
      const response = await fetch(`${API_BASE_URL}/bills/${billId}/verify`, {
        method: 'PATCH',
        headers: this.getHeaders(),
        body: JSON.stringify({ action: 'VERIFY', notes })
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({ detail: 'Failed to verify bill' }));
        throw new Error(errData.detail || 'Failed to verify bill');
      }
      return await response.json();
    } catch (err: any) {
      if (err.message && !err.message.includes('fetch')) throw err;
      const target = MOCK_BILLS.find((b) => b.bill_id === billId);
      if (target) {
        target.status = 'VERIFIED';
        target.verified_at = new Date().toISOString();
        if (notes) target.notes = notes;
        recordMockBillAudit(target, 'VERIFIED', 'Dr. Zaid Fahad', 'FACULTY', notes);
        return { ...target };
      }
      return { bill_id: billId, status: 'VERIFIED', notes };
    }
  }

  async approveBill(billId: string, notes?: string): Promise<any> {
    try {
      const response = await fetch(`${API_BASE_URL}/bills/${billId}/approve`, {
        method: 'PATCH',
        headers: this.getHeaders(),
        body: JSON.stringify({ action: 'APPROVE', notes })
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({ detail: 'Failed to approve bill' }));
        throw new Error(errData.detail || 'Failed to approve bill');
      }
      return await response.json();
    } catch (err: any) {
      if (err.message && !err.message.includes('fetch')) throw err;
      const target = MOCK_BILLS.find((b) => b.bill_id === billId);
      if (target) {
        target.status = 'APPROVED';
        target.approved_at = new Date().toISOString();
        if (notes) target.notes = notes;
        recordMockBillAudit(target, 'APPROVED', 'Prof. Charles Xavier', 'DEPT_MGR', notes);
        return { ...target };
      }
      return { bill_id: billId, status: 'APPROVED', notes };
    }
  }

  async rejectBill(billId: string, notes?: string): Promise<any> {
    try {
      const response = await fetch(`${API_BASE_URL}/bills/${billId}/reject`, {
        method: 'PATCH',
        headers: this.getHeaders(),
        body: JSON.stringify({ action: 'REJECT', notes })
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({ detail: 'Failed to reject bill' }));
        throw new Error(errData.detail || 'Failed to reject bill');
      }
      return await response.json();
    } catch (err: any) {
      if (err.message && !err.message.includes('fetch')) throw err;
      const target = MOCK_BILLS.find((b) => b.bill_id === billId);
      if (target) {
        target.status = 'REJECTED';
        target.notes = notes || 'Returned for revision.';
        target.rejection_reason = target.notes;
        recordMockBillAudit(target, 'REJECTED', 'Reviewer', 'FACULTY', target.notes);
        return { ...target };
      }
      return { bill_id: billId, status: 'REJECTED', notes };
    }
  }
}

export const api = new ApiClient();

const SCHEDULE_API_URLS = [
  `${API_BASE_URL}/schedule/parse`,
];

export async function parseScheduleApi(rawText: string): Promise<ScheduleResponse> {
  const sanitizedText = rawText.replace(/\r/g, '').replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, '');
  let lastError: any = null;

  for (const url of SCHEDULE_API_URLS) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ raw_text: sanitizedText })
      });

      if (response.ok) {
        return await response.json();
      }
      const errData = await response.json().catch(() => ({ detail: 'Failed to parse text' }));
      lastError = new Error(errData.detail || 'Failed to parse text');
    } catch (err: any) {
      lastError = err;
    }
  }

  throw lastError || new Error('Failed to connect to schedule parser API');
}
