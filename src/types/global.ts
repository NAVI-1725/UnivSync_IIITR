// Global type definitions for year-based ERP system

export interface Course {
  id: string;
  course_code: string;
  course_name: string;
  credits: number;
  branch: "cs" | "ece" | "ee" | "me" | "ce" | "it" | "bt" | "ch";
  target_years: number[];
  faculty_id: string;
  is_active: boolean;
  created_at: string;
}

export interface ExamSession {
  id: string;
  session_name: string;
  session_type: string;
  academic_year: number;
  start_date: string;
  end_date: string;
  registration_deadline: string;
  hall_ticket_release_date?: string;
  status: string;
  instructions?: string;
  target_joining_years: number[];
  created_at: string;
}

export interface FeeStructure {
  id: string;
  program: string;
  branch: string;
  batch_year: number;
  due_date: string;
  grace_days: number;
  is_active: boolean;
  created_at: string;
  fee_components?: FeeComponent[];
}

export interface FeeComponent {
  id: string;
  structure_id: string;
  component_type: string;
  amount: number;
  is_mandatory: boolean;
}

export interface FeeAssignment {
  id: string;
  student_id: string;
  structure_id: string;
  total_amount: number;
  paid_amount: number;
  penalty_amount: number;
  status: string;
  include_hostel: boolean;
  include_mess: boolean;
  assigned_at: string;
  fee_structures?: {
    program: string;
    due_date: string;
    grace_days: number;
    batch_year: number;
    target_joining_years: number[];
    fee_components?: FeeComponent[];
  };
  profiles?: {
    full_name: string;
    user_id_custom: string;
    branch: string;
    joining_year: number;
  };
}

export interface RegistrationSession {
  id: string;
  session_name: string;
  academic_year: number;
  target_joining_years: number[];
  branches: string[];
  deadline: string;
  withdrawal_deadline: string;
  status: string;
  is_active: boolean;
  created_at: string;
}

export interface HallTicket {
  id: string;
  student_id: string;
  session_id: string;
  ticket_number: string;
  status: string;
  generated_at: string;
  generated_by: string;
  is_downloaded: boolean;
  download_count: number;
  last_downloaded_at?: string;
  pdf_url?: string;
  exam_sessions: {
    session_name: string;
    start_date: string;
    end_date: string;
    academic_year: number;
    target_joining_years: number[];
  };
}

export interface CourseProposal {
  id: string;
  course_id: string;
  proposed_by: string;
  session_id: string;
  course_type: string;
  status: string;
  fa_approved_by?: string;
  fa_approved_at?: string;
  hod_approved_by?: string;
  hod_approved_at?: string;
  max_enrollment: number;
  assigned_faculty: string[];
  created_at: string;
  registration_sessions: {
    session_name: string;
    target_joining_years: number[];
    branches: string[];
  };
}

export interface StudentProfile {
  id: string;
  user_id_custom: string;
  full_name: string;
  email: string;
  role: string;
  branch: string;
  joining_year: number;
  phone?: string;
  created_at: string;
}

// Year-based utility types
export type AcademicYear = 1 | 2 | 3 | 4;
export type BranchType = "cs" | "ece" | "ee" | "me" | "ce" | "it" | "bt" | "ch";

export interface YearBasedFilter {
  joiningYear?: number;
  branch?: BranchType;
  targetYear?: AcademicYear;
}