export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instanciate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "12.2.12 (cd3cf9e)"
  }
  public: {
    Tables: {
      academic_calendar_files: {
        Row: {
          academic_year: string
          created_at: string | null
          description: string | null
          file_name: string
          file_size: number | null
          file_url: string
          id: string
          is_active: boolean | null
          updated_at: string | null
          uploaded_at: string | null
          uploaded_by: string
        }
        Insert: {
          academic_year: string
          created_at?: string | null
          description?: string | null
          file_name: string
          file_size?: number | null
          file_url: string
          id?: string
          is_active?: boolean | null
          updated_at?: string | null
          uploaded_at?: string | null
          uploaded_by: string
        }
        Update: {
          academic_year?: string
          created_at?: string | null
          description?: string | null
          file_name?: string
          file_size?: number | null
          file_url?: string
          id?: string
          is_active?: boolean | null
          updated_at?: string | null
          uploaded_at?: string | null
          uploaded_by?: string
        }
        Relationships: []
      }
      attendance_records: {
        Row: {
          course_id: string
          created_at: string
          date: string
          faculty_id: string
          id: string
          marked_at: string
          present: boolean
          student_id: string
          updated_at: string
        }
        Insert: {
          course_id: string
          created_at?: string
          date: string
          faculty_id: string
          id?: string
          marked_at?: string
          present?: boolean
          student_id: string
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          date?: string
          faculty_id?: string
          id?: string
          marked_at?: string
          present?: boolean
          student_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          created_at: string | null
          id: string
          ip_address: unknown | null
          new_values: Json | null
          old_values: Json | null
          record_id: string | null
          table_name: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string | null
          id?: string
          ip_address?: unknown | null
          new_values?: Json | null
          old_values?: Json | null
          record_id?: string | null
          table_name?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          id?: string
          ip_address?: unknown | null
          new_values?: Json | null
          old_values?: Json | null
          record_id?: string | null
          table_name?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      auto_attendance_log: {
        Row: {
          attendance_marked_at: string | null
          class_date: string
          course_id: string
          created_at: string
          faculty_notified_at: string | null
          id: string
          leave_request_id: string
          marked_by: string | null
          student_id: string
        }
        Insert: {
          attendance_marked_at?: string | null
          class_date: string
          course_id: string
          created_at?: string
          faculty_notified_at?: string | null
          id?: string
          leave_request_id: string
          marked_by?: string | null
          student_id: string
        }
        Update: {
          attendance_marked_at?: string | null
          class_date?: string
          course_id?: string
          created_at?: string
          faculty_notified_at?: string | null
          id?: string
          leave_request_id?: string
          marked_by?: string | null
          student_id?: string
        }
        Relationships: []
      }
      batch_lifecycle: {
        Row: {
          branch: Database["public"]["Enums"]["branch_type"]
          created_at: string
          finalized_at: string | null
          finalized_by: string | null
          graduated_students: number | null
          graduation_year: number | null
          id: string
          joining_year: number
          status: string
          total_students: number | null
          updated_at: string
        }
        Insert: {
          branch: Database["public"]["Enums"]["branch_type"]
          created_at?: string
          finalized_at?: string | null
          finalized_by?: string | null
          graduated_students?: number | null
          graduation_year?: number | null
          id?: string
          joining_year: number
          status?: string
          total_students?: number | null
          updated_at?: string
        }
        Update: {
          branch?: Database["public"]["Enums"]["branch_type"]
          created_at?: string
          finalized_at?: string | null
          finalized_by?: string | null
          graduated_students?: number | null
          graduation_year?: number | null
          id?: string
          joining_year?: number
          status?: string
          total_students?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      course_faculty_assignments: {
        Row: {
          assigned_at: string
          assigned_by: string
          course_id: string
          faculty_id: string
          id: string
          is_active: boolean
          role: string
        }
        Insert: {
          assigned_at?: string
          assigned_by: string
          course_id: string
          faculty_id: string
          id?: string
          is_active?: boolean
          role?: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string
          course_id?: string
          faculty_id?: string
          id?: string
          is_active?: boolean
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_faculty_assignments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_registration_sessions: {
        Row: {
          academic_year: number
          created_at: string
          created_by: string
          description: string | null
          end_date: string
          id: string
          instructions: string | null
          session_name: string
          start_date: string
          status: string
          target_joining_years: number[] | null
          updated_at: string
        }
        Insert: {
          academic_year?: number
          created_at?: string
          created_by: string
          description?: string | null
          end_date: string
          id?: string
          instructions?: string | null
          session_name: string
          start_date: string
          status?: string
          target_joining_years?: number[] | null
          updated_at?: string
        }
        Update: {
          academic_year?: number
          created_at?: string
          created_by?: string
          description?: string | null
          end_date?: string
          id?: string
          instructions?: string | null
          session_name?: string
          start_date?: string
          status?: string
          target_joining_years?: number[] | null
          updated_at?: string
        }
        Relationships: []
      }
      course_registrations: {
        Row: {
          admin_approved_at: string | null
          admin_approved_by: string | null
          course_id: string | null
          fa_approved_at: string | null
          fa_approved_by: string | null
          hod_approved_at: string | null
          hod_approved_by: string | null
          id: string
          joining_year: number | null
          registration_date: string | null
          rejection_reason: string | null
          session_id: string | null
          status: Database["public"]["Enums"]["registration_status"] | null
          student_id: string | null
        }
        Insert: {
          admin_approved_at?: string | null
          admin_approved_by?: string | null
          course_id?: string | null
          fa_approved_at?: string | null
          fa_approved_by?: string | null
          hod_approved_at?: string | null
          hod_approved_by?: string | null
          id?: string
          joining_year?: number | null
          registration_date?: string | null
          rejection_reason?: string | null
          session_id?: string | null
          status?: Database["public"]["Enums"]["registration_status"] | null
          student_id?: string | null
        }
        Update: {
          admin_approved_at?: string | null
          admin_approved_by?: string | null
          course_id?: string | null
          fa_approved_at?: string | null
          fa_approved_by?: string | null
          hod_approved_at?: string | null
          hod_approved_by?: string | null
          id?: string
          joining_year?: number | null
          registration_date?: string | null
          rejection_reason?: string | null
          session_id?: string | null
          status?: Database["public"]["Enums"]["registration_status"] | null
          student_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_registrations_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_registrations_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "registration_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_course_registrations_course"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          branch: Database["public"]["Enums"]["branch_type"] | null
          course_code: string
          course_name: string
          course_type: string | null
          created_at: string | null
          created_by: string | null
          credits: number
          fa_approved_at: string | null
          fa_approved_by: string | null
          faculty_id: string | null
          id: string
          is_active: boolean | null
          is_published: boolean | null
          status: string | null
          target_years: number[] | null
        }
        Insert: {
          branch?: Database["public"]["Enums"]["branch_type"] | null
          course_code: string
          course_name: string
          course_type?: string | null
          created_at?: string | null
          created_by?: string | null
          credits?: number
          fa_approved_at?: string | null
          fa_approved_by?: string | null
          faculty_id?: string | null
          id?: string
          is_active?: boolean | null
          is_published?: boolean | null
          status?: string | null
          target_years?: number[] | null
        }
        Update: {
          branch?: Database["public"]["Enums"]["branch_type"] | null
          course_code?: string
          course_name?: string
          course_type?: string | null
          created_at?: string | null
          created_by?: string | null
          credits?: number
          fa_approved_at?: string | null
          fa_approved_by?: string | null
          faculty_id?: string | null
          id?: string
          is_active?: boolean | null
          is_published?: boolean | null
          status?: string | null
          target_years?: number[] | null
        }
        Relationships: []
      }
      event_rsvps: {
        Row: {
          attendance_marked: boolean
          event_id: string
          id: string
          rsvp_time: string
          status: Database["public"]["Enums"]["rsvp_status"]
          user_id: string
        }
        Insert: {
          attendance_marked?: boolean
          event_id: string
          id?: string
          rsvp_time?: string
          status?: Database["public"]["Enums"]["rsvp_status"]
          user_id: string
        }
        Update: {
          attendance_marked?: boolean
          event_id?: string
          id?: string
          rsvp_time?: string
          status?: Database["public"]["Enums"]["rsvp_status"]
          user_id?: string
        }
        Relationships: []
      }
      events: {
        Row: {
          allow_rsvp: boolean
          banner_image_url: string | null
          category: Database["public"]["Enums"]["event_category"]
          created_at: string
          created_by: string
          description: string
          end_time: string | null
          external_link: string | null
          file_url: string | null
          id: string
          is_archived: boolean
          is_image_banner: boolean
          location: string | null
          rsvp_capacity: number | null
          rsvp_deadline: string | null
          show_on_homepage: boolean
          start_time: string | null
          title: string
          updated_at: string
        }
        Insert: {
          allow_rsvp?: boolean
          banner_image_url?: string | null
          category?: Database["public"]["Enums"]["event_category"]
          created_at?: string
          created_by: string
          description: string
          end_time?: string | null
          external_link?: string | null
          file_url?: string | null
          id?: string
          is_archived?: boolean
          is_image_banner?: boolean
          location?: string | null
          rsvp_capacity?: number | null
          rsvp_deadline?: string | null
          show_on_homepage?: boolean
          start_time?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          allow_rsvp?: boolean
          banner_image_url?: string | null
          category?: Database["public"]["Enums"]["event_category"]
          created_at?: string
          created_by?: string
          description?: string
          end_time?: string | null
          external_link?: string | null
          file_url?: string | null
          id?: string
          is_archived?: boolean
          is_image_banner?: boolean
          location?: string | null
          rsvp_capacity?: number | null
          rsvp_deadline?: string | null
          show_on_homepage?: boolean
          start_time?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      exam_registrations: {
        Row: {
          exams: Json
          fee_amount: number | null
          fee_paid: boolean
          id: string
          payment_reference: string | null
          registered_by: string | null
          registration_date: string
          remarks: string | null
          session_id: string
          status: string
          student_id: string
        }
        Insert: {
          exams?: Json
          fee_amount?: number | null
          fee_paid?: boolean
          id?: string
          payment_reference?: string | null
          registered_by?: string | null
          registration_date?: string
          remarks?: string | null
          session_id: string
          status?: string
          student_id: string
        }
        Update: {
          exams?: Json
          fee_amount?: number | null
          fee_paid?: boolean
          id?: string
          payment_reference?: string | null
          registered_by?: string | null
          registration_date?: string
          remarks?: string | null
          session_id?: string
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_exam_registrations_session_id"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "exam_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_sessions: {
        Row: {
          academic_year: number
          created_at: string
          created_by: string
          end_date: string
          hall_ticket_release_date: string | null
          id: string
          instructions: string | null
          registration_deadline: string
          session_name: string
          session_type: string
          start_date: string
          status: string
          target_joining_years: number[] | null
          updated_at: string
        }
        Insert: {
          academic_year?: number
          created_at?: string
          created_by: string
          end_date: string
          hall_ticket_release_date?: string | null
          id?: string
          instructions?: string | null
          registration_deadline: string
          session_name: string
          session_type?: string
          start_date: string
          status?: string
          target_joining_years?: number[] | null
          updated_at?: string
        }
        Update: {
          academic_year?: number
          created_at?: string
          created_by?: string
          end_date?: string
          hall_ticket_release_date?: string | null
          id?: string
          instructions?: string | null
          registration_deadline?: string
          session_name?: string
          session_type?: string
          start_date?: string
          status?: string
          target_joining_years?: number[] | null
          updated_at?: string
        }
        Relationships: []
      }
      exam_venues: {
        Row: {
          address: string
          contact_person: string | null
          contact_phone: string | null
          created_at: string
          created_by: string
          facilities: string[] | null
          id: string
          is_active: boolean
          rooms_count: number
          total_capacity: number
          updated_at: string
          venue_code: string
          venue_name: string
        }
        Insert: {
          address: string
          contact_person?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by: string
          facilities?: string[] | null
          id?: string
          is_active?: boolean
          rooms_count?: number
          total_capacity?: number
          updated_at?: string
          venue_code: string
          venue_name: string
        }
        Update: {
          address?: string
          contact_person?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string
          facilities?: string[] | null
          id?: string
          is_active?: boolean
          rooms_count?: number
          total_capacity?: number
          updated_at?: string
          venue_code?: string
          venue_name?: string
        }
        Relationships: []
      }
      exams: {
        Row: {
          course_id: string
          created_at: string
          created_by: string
          duration_minutes: number
          end_time: string
          exam_code: string
          exam_date: string
          exam_name: string
          exam_type: string
          id: string
          instructions: string | null
          materials_allowed: string[] | null
          max_students: number | null
          session_id: string
          start_time: string
          status: string
          updated_at: string
          venue_id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          created_by: string
          duration_minutes?: number
          end_time: string
          exam_code: string
          exam_date: string
          exam_name: string
          exam_type?: string
          id?: string
          instructions?: string | null
          materials_allowed?: string[] | null
          max_students?: number | null
          session_id: string
          start_time: string
          status?: string
          updated_at?: string
          venue_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          created_by?: string
          duration_minutes?: number
          end_time?: string
          exam_code?: string
          exam_date?: string
          exam_name?: string
          exam_type?: string
          id?: string
          instructions?: string | null
          materials_allowed?: string[] | null
          max_students?: number | null
          session_id?: string
          start_time?: string
          status?: string
          updated_at?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_exams_session_id"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "exam_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_exams_venue_id"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "exam_venues"
            referencedColumns: ["id"]
          },
        ]
      }
      faculty_advisor_assignments: {
        Row: {
          assigned_at: string
          assigned_by: string
          branch: Database["public"]["Enums"]["branch_type"]
          faculty_id: string
          id: string
          is_active: boolean
          joining_year: number
        }
        Insert: {
          assigned_at?: string
          assigned_by: string
          branch: Database["public"]["Enums"]["branch_type"]
          faculty_id: string
          id?: string
          is_active?: boolean
          joining_year: number
        }
        Update: {
          assigned_at?: string
          assigned_by?: string
          branch?: Database["public"]["Enums"]["branch_type"]
          faculty_id?: string
          id?: string
          is_active?: boolean
          joining_year?: number
        }
        Relationships: []
      }
      fee_components: {
        Row: {
          amount: number
          component_type: string
          created_at: string
          id: string
          is_mandatory: boolean
          structure_id: string
        }
        Insert: {
          amount: number
          component_type: string
          created_at?: string
          id?: string
          is_mandatory?: boolean
          structure_id: string
        }
        Update: {
          amount?: number
          component_type?: string
          created_at?: string
          id?: string
          is_mandatory?: boolean
          structure_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_components_structure_id_fkey"
            columns: ["structure_id"]
            isOneToOne: false
            referencedRelation: "fee_structures"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_payments: {
        Row: {
          amount: number
          assignment_id: string
          component: string
          created_at: string
          id: string
          payment_date: string
          payment_method: string
          recorded_by: string
          remarks: string | null
          student_id: string
          transaction_ref: string | null
        }
        Insert: {
          amount: number
          assignment_id: string
          component: string
          created_at?: string
          id?: string
          payment_date?: string
          payment_method?: string
          recorded_by: string
          remarks?: string | null
          student_id: string
          transaction_ref?: string | null
        }
        Update: {
          amount?: number
          assignment_id?: string
          component?: string
          created_at?: string
          id?: string
          payment_date?: string
          payment_method?: string
          recorded_by?: string
          remarks?: string | null
          student_id?: string
          transaction_ref?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fee_payments_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "student_fee_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_structures: {
        Row: {
          batch_year: number
          branch: Database["public"]["Enums"]["branch_type"]
          created_at: string
          created_by: string
          due_date: string
          grace_days: number
          id: string
          is_active: boolean
          program: string
          target_joining_years: number[] | null
          updated_at: string
        }
        Insert: {
          batch_year: number
          branch: Database["public"]["Enums"]["branch_type"]
          created_at?: string
          created_by: string
          due_date: string
          grace_days?: number
          id?: string
          is_active?: boolean
          program: string
          target_joining_years?: number[] | null
          updated_at?: string
        }
        Update: {
          batch_year?: number
          branch?: Database["public"]["Enums"]["branch_type"]
          created_at?: string
          created_by?: string
          due_date?: string
          grace_days?: number
          id?: string
          is_active?: boolean
          program?: string
          target_joining_years?: number[] | null
          updated_at?: string
        }
        Relationships: []
      }
      grade_audit_log: {
        Row: {
          change_reason: string | null
          change_type: string | null
          changed_by: string
          grade_id: string | null
          id: string
          new_grade: Database["public"]["Enums"]["grade_type"]
          new_grade_numeric: number
          notified: boolean | null
          previous_grade: Database["public"]["Enums"]["grade_type"] | null
          previous_grade_numeric: number | null
          timestamp: string | null
        }
        Insert: {
          change_reason?: string | null
          change_type?: string | null
          changed_by: string
          grade_id?: string | null
          id?: string
          new_grade: Database["public"]["Enums"]["grade_type"]
          new_grade_numeric: number
          notified?: boolean | null
          previous_grade?: Database["public"]["Enums"]["grade_type"] | null
          previous_grade_numeric?: number | null
          timestamp?: string | null
        }
        Update: {
          change_reason?: string | null
          change_type?: string | null
          changed_by?: string
          grade_id?: string | null
          id?: string
          new_grade?: Database["public"]["Enums"]["grade_type"]
          new_grade_numeric?: number
          notified?: boolean | null
          previous_grade?: Database["public"]["Enums"]["grade_type"] | null
          previous_grade_numeric?: number | null
          timestamp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grade_audit_log_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade_audit_log_grade_id_fkey"
            columns: ["grade_id"]
            isOneToOne: false
            referencedRelation: "grades"
            referencedColumns: ["id"]
          },
        ]
      }
      grade_value_map: {
        Row: {
          description: string | null
          grade: Database["public"]["Enums"]["grade_type"]
          grade_point: number
          numeric_value: number
        }
        Insert: {
          description?: string | null
          grade: Database["public"]["Enums"]["grade_type"]
          grade_point: number
          numeric_value: number
        }
        Update: {
          description?: string | null
          grade?: Database["public"]["Enums"]["grade_type"]
          grade_point?: number
          numeric_value?: number
        }
        Relationships: []
      }
      grades: {
        Row: {
          component_type: string | null
          course_id: string
          created_at: string | null
          faculty_id: string
          grade: Database["public"]["Enums"]["grade_type"]
          grade_numeric: number
          id: string
          is_final: boolean | null
          joining_year: number | null
          remarks: string | null
          semester: number
          student_id: string
          updated_at: string | null
          weightage: number | null
        }
        Insert: {
          component_type?: string | null
          course_id: string
          created_at?: string | null
          faculty_id: string
          grade: Database["public"]["Enums"]["grade_type"]
          grade_numeric: number
          id?: string
          is_final?: boolean | null
          joining_year?: number | null
          remarks?: string | null
          semester?: number
          student_id: string
          updated_at?: string | null
          weightage?: number | null
        }
        Update: {
          component_type?: string | null
          course_id?: string
          created_at?: string | null
          faculty_id?: string
          grade?: Database["public"]["Enums"]["grade_type"]
          grade_numeric?: number
          id?: string
          is_final?: boolean | null
          joining_year?: number | null
          remarks?: string | null
          semester?: number
          student_id?: string
          updated_at?: string | null
          weightage?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "grades_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      grievances: {
        Row: {
          assigned_to: string | null
          category: string
          created_at: string | null
          description: string
          id: string
          priority: string | null
          profile_id: string | null
          rejection_reason: string | null
          resolution_notes: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string | null
          title: string
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          assigned_to?: string | null
          category: string
          created_at?: string | null
          description: string
          id?: string
          priority?: string | null
          profile_id?: string | null
          rejection_reason?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string | null
          title: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          assigned_to?: string | null
          category?: string
          created_at?: string | null
          description?: string
          id?: string
          priority?: string | null
          profile_id?: string | null
          rejection_reason?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string | null
          title?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grievances_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      hall_tickets: {
        Row: {
          download_count: number
          generated_at: string
          generated_by: string
          id: string
          is_downloaded: boolean
          last_downloaded_at: string | null
          pdf_url: string | null
          session_id: string
          status: string
          student_id: string
          ticket_number: string
        }
        Insert: {
          download_count?: number
          generated_at?: string
          generated_by: string
          id?: string
          is_downloaded?: boolean
          last_downloaded_at?: string | null
          pdf_url?: string | null
          session_id: string
          status?: string
          student_id: string
          ticket_number: string
        }
        Update: {
          download_count?: number
          generated_at?: string
          generated_by?: string
          id?: string
          is_downloaded?: boolean
          last_downloaded_at?: string | null
          pdf_url?: string | null
          session_id?: string
          status?: string
          student_id?: string
          ticket_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_hall_tickets_session_id"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "exam_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      hod_assignments: {
        Row: {
          assigned_at: string
          assigned_by: string
          branch: Database["public"]["Enums"]["branch_type"]
          hod_id: string
          id: string
          is_active: boolean
        }
        Insert: {
          assigned_at?: string
          assigned_by: string
          branch: Database["public"]["Enums"]["branch_type"]
          hod_id: string
          id?: string
          is_active?: boolean
        }
        Update: {
          assigned_at?: string
          assigned_by?: string
          branch?: Database["public"]["Enums"]["branch_type"]
          hod_id?: string
          id?: string
          is_active?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "hod_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hod_assignments_hod_id_fkey"
            columns: ["hod_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      hostel_allocation_notifications: {
        Row: {
          created_at: string
          id: string
          message: string
          notification_type: string
          read_at: string | null
          sent_at: string
          session_id: string | null
          title: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          notification_type: string
          read_at?: string | null
          sent_at?: string
          session_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          notification_type?: string
          read_at?: string | null
          sent_at?: string
          session_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hostel_allocation_notifications_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "hostel_allocation_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      hostel_allocation_sessions: {
        Row: {
          auto_close_on_full: boolean | null
          created_at: string
          created_by: string
          current_allocations: number | null
          description: string | null
          id: string
          max_allocations: number | null
          published_at: string | null
          published_by: string | null
          registration_end_date: string | null
          registration_start_date: string | null
          session_name: string
          status: string
          target_branch: Database["public"]["Enums"]["branch_type"]
          target_gender: string
          target_year: number
          updated_at: string
        }
        Insert: {
          auto_close_on_full?: boolean | null
          created_at?: string
          created_by: string
          current_allocations?: number | null
          description?: string | null
          id?: string
          max_allocations?: number | null
          published_at?: string | null
          published_by?: string | null
          registration_end_date?: string | null
          registration_start_date?: string | null
          session_name: string
          status?: string
          target_branch: Database["public"]["Enums"]["branch_type"]
          target_gender: string
          target_year: number
          updated_at?: string
        }
        Update: {
          auto_close_on_full?: boolean | null
          created_at?: string
          created_by?: string
          current_allocations?: number | null
          description?: string | null
          id?: string
          max_allocations?: number | null
          published_at?: string | null
          published_by?: string | null
          registration_end_date?: string | null
          registration_start_date?: string | null
          session_name?: string
          status?: string
          target_branch?: Database["public"]["Enums"]["branch_type"]
          target_gender?: string
          target_year?: number
          updated_at?: string
        }
        Relationships: []
      }
      hostel_blocks: {
        Row: {
          created_at: string
          created_by: string
          gender_type: string
          id: string
          is_active: boolean
          name: string
          rooms_per_floor: number
          total_floors: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          gender_type?: string
          id?: string
          is_active?: boolean
          name: string
          rooms_per_floor?: number
          total_floors?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          gender_type?: string
          id?: string
          is_active?: boolean
          name?: string
          rooms_per_floor?: number
          total_floors?: number
          updated_at?: string
        }
        Relationships: []
      }
      hostel_bulk_upload_logs: {
        Row: {
          completed_at: string | null
          created_at: string
          error_details: Json | null
          failed_allocations: number
          file_name: string
          id: string
          session_id: string
          status: string
          successful_allocations: number
          total_rows: number
          upload_data: Json | null
          uploaded_by: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_details?: Json | null
          failed_allocations?: number
          file_name: string
          id?: string
          session_id: string
          status?: string
          successful_allocations?: number
          total_rows?: number
          upload_data?: Json | null
          uploaded_by: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_details?: Json | null
          failed_allocations?: number
          file_name?: string
          id?: string
          session_id?: string
          status?: string
          successful_allocations?: number
          total_rows?: number
          upload_data?: Json | null
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "hostel_bulk_upload_logs_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "hostel_allocation_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      hostel_rooms: {
        Row: {
          allocated_capacity: number | null
          capacity: number
          created_at: string
          current_occupancy: number
          floor_number: number
          hostel_block_id: string
          id: string
          is_available: boolean
          room_number: string
          room_type: string
          updated_at: string
        }
        Insert: {
          allocated_capacity?: number | null
          capacity?: number
          created_at?: string
          current_occupancy?: number
          floor_number: number
          hostel_block_id: string
          id?: string
          is_available?: boolean
          room_number: string
          room_type?: string
          updated_at?: string
        }
        Update: {
          allocated_capacity?: number | null
          capacity?: number
          created_at?: string
          current_occupancy?: number
          floor_number?: number
          hostel_block_id?: string
          id?: string
          is_available?: boolean
          room_number?: string
          room_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hostel_rooms_hostel_block_id_fkey"
            columns: ["hostel_block_id"]
            isOneToOne: false
            referencedRelation: "hostel_blocks"
            referencedColumns: ["id"]
          },
        ]
      }
      hostel_staff_assignments: {
        Row: {
          assigned_at: string
          assigned_by: string
          hostel_block_id: string
          id: string
          is_active: boolean
          is_head_warden: boolean
          role_type: string
          staff_id: string
        }
        Insert: {
          assigned_at?: string
          assigned_by: string
          hostel_block_id: string
          id?: string
          is_active?: boolean
          is_head_warden?: boolean
          role_type: string
          staff_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string
          hostel_block_id?: string
          id?: string
          is_active?: boolean
          is_head_warden?: boolean
          role_type?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hostel_staff_assignments_hostel_block_id_fkey"
            columns: ["hostel_block_id"]
            isOneToOne: false
            referencedRelation: "hostel_blocks"
            referencedColumns: ["id"]
          },
        ]
      }
      hostel_warden_assignments: {
        Row: {
          assigned_at: string
          assigned_by: string
          hostel_block_id: string
          id: string
          is_active: boolean
          warden_id: string
        }
        Insert: {
          assigned_at?: string
          assigned_by: string
          hostel_block_id: string
          id?: string
          is_active?: boolean
          warden_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string
          hostel_block_id?: string
          id?: string
          is_active?: boolean
          warden_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hostel_warden_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hostel_warden_assignments_hostel_block_id_fkey"
            columns: ["hostel_block_id"]
            isOneToOne: false
            referencedRelation: "hostel_blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hostel_warden_assignments_warden_id_fkey"
            columns: ["warden_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      late_fee_rules: {
        Row: {
          amount: number
          created_at: string
          id: string
          max_days: number | null
          rule_type: string
          structure_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          max_days?: number | null
          rule_type: string
          structure_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          max_days?: number | null
          rule_type?: string
          structure_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "late_fee_rules_structure_id_fkey"
            columns: ["structure_id"]
            isOneToOne: false
            referencedRelation: "fee_structures"
            referencedColumns: ["id"]
          },
        ]
      }
      leave_balances: {
        Row: {
          academic_year: number
          id: string
          last_updated: string
          leave_type: string
          remaining_days: number
          total_allocated: number
          used_days: number
          user_id: string
        }
        Insert: {
          academic_year?: number
          id?: string
          last_updated?: string
          leave_type: string
          remaining_days?: number
          total_allocated?: number
          used_days?: number
          user_id: string
        }
        Update: {
          academic_year?: number
          id?: string
          last_updated?: string
          leave_type?: string
          remaining_days?: number
          total_allocated?: number
          used_days?: number
          user_id?: string
        }
        Relationships: []
      }
      leave_documents: {
        Row: {
          document_type: string
          file_name: string
          file_url: string
          id: string
          is_verified: boolean | null
          leave_request_id: string
          uploaded_at: string
          uploaded_by: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          document_type: string
          file_name: string
          file_url: string
          id?: string
          is_verified?: boolean | null
          leave_request_id: string
          uploaded_at?: string
          uploaded_by: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          document_type?: string
          file_name?: string
          file_url?: string
          id?: string
          is_verified?: boolean | null
          leave_request_id?: string
          uploaded_at?: string
          uploaded_by?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      leave_policies: {
        Row: {
          approver_role: Database["public"]["Enums"]["user_role"]
          created_at: string
          created_by: string
          id: string
          is_active: boolean | null
          is_transferable: boolean | null
          leave_type: string
          max_days_per_month: number | null
          max_days_per_year: number
          requires_document: boolean | null
          role_type: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        Insert: {
          approver_role: Database["public"]["Enums"]["user_role"]
          created_at?: string
          created_by: string
          id?: string
          is_active?: boolean | null
          is_transferable?: boolean | null
          leave_type: string
          max_days_per_month?: number | null
          max_days_per_year?: number
          requires_document?: boolean | null
          role_type: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          approver_role?: Database["public"]["Enums"]["user_role"]
          created_at?: string
          created_by?: string
          id?: string
          is_active?: boolean | null
          is_transferable?: boolean | null
          leave_type?: string
          max_days_per_month?: number | null
          max_days_per_year?: number
          requires_document?: boolean | null
          role_type?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: []
      }
      leave_request_history: {
        Row: {
          approved_by: string | null
          comments: string | null
          created_at: string | null
          id: string
          leave_request_id: string | null
          status: string
        }
        Insert: {
          approved_by?: string | null
          comments?: string | null
          created_at?: string | null
          id?: string
          leave_request_id?: string | null
          status: string
        }
        Update: {
          approved_by?: string | null
          comments?: string | null
          created_at?: string | null
          id?: string
          leave_request_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "leave_request_history_leave_request_id_fkey"
            columns: ["leave_request_id"]
            isOneToOne: false
            referencedRelation: "leave_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      leave_requests: {
        Row: {
          approver_level: number | null
          attender_notified: boolean | null
          auto_attendance_applied: boolean | null
          created_at: string | null
          current_approver_role: Database["public"]["Enums"]["user_role"] | null
          document_due_date: string | null
          document_required: boolean | null
          document_uploaded: boolean | null
          end_date: string
          hostel_warden_notified: boolean | null
          id: string
          leave_balance_updated: boolean | null
          leave_category: string | null
          leave_type: string
          reason: string
          start_date: string
          status: string | null
          user_id: string | null
        }
        Insert: {
          approver_level?: number | null
          attender_notified?: boolean | null
          auto_attendance_applied?: boolean | null
          created_at?: string | null
          current_approver_role?:
            | Database["public"]["Enums"]["user_role"]
            | null
          document_due_date?: string | null
          document_required?: boolean | null
          document_uploaded?: boolean | null
          end_date: string
          hostel_warden_notified?: boolean | null
          id?: string
          leave_balance_updated?: boolean | null
          leave_category?: string | null
          leave_type: string
          reason: string
          start_date: string
          status?: string | null
          user_id?: string | null
        }
        Update: {
          approver_level?: number | null
          attender_notified?: boolean | null
          auto_attendance_applied?: boolean | null
          created_at?: string | null
          current_approver_role?:
            | Database["public"]["Enums"]["user_role"]
            | null
          document_due_date?: string | null
          document_required?: boolean | null
          document_uploaded?: boolean | null
          end_date?: string
          hostel_warden_notified?: boolean | null
          id?: string
          leave_balance_updated?: boolean | null
          leave_category?: string | null
          leave_type?: string
          reason?: string
          start_date?: string
          status?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      maintenance_issues: {
        Row: {
          assigned_to: string | null
          attachments: string[] | null
          created_at: string
          description: string
          escalated_at: string | null
          id: string
          issue_type: string
          priority: string
          reported_by: string
          resolution_notes: string | null
          resolved_at: string | null
          room_id: string
          status: string
          student_confirmed_at: string | null
          title: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          attachments?: string[] | null
          created_at?: string
          description: string
          escalated_at?: string | null
          id?: string
          issue_type: string
          priority?: string
          reported_by: string
          resolution_notes?: string | null
          resolved_at?: string | null
          room_id: string
          status?: string
          student_confirmed_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          attachments?: string[] | null
          created_at?: string
          description?: string
          escalated_at?: string | null
          id?: string
          issue_type?: string
          priority?: string
          reported_by?: string
          resolution_notes?: string | null
          resolved_at?: string | null
          room_id?: string
          status?: string
          student_confirmed_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_issues_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "hostel_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          action_url: string | null
          created_at: string
          id: string
          message: string
          metadata: Json | null
          read: boolean
          title: string
          type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          action_url?: string | null
          created_at?: string
          id?: string
          message: string
          metadata?: Json | null
          read?: boolean
          title: string
          type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          action_url?: string | null
          created_at?: string
          id?: string
          message?: string
          metadata?: Json | null
          read?: boolean
          title?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      penalty_waiver_requests: {
        Row: {
          admin_response: string | null
          assignment_id: string
          created_at: string
          id: string
          penalty_after: number | null
          penalty_before: number
          processed_at: string | null
          processed_by: string | null
          reason: string
          status: string
          student_id: string
          supporting_document_url: string | null
        }
        Insert: {
          admin_response?: string | null
          assignment_id: string
          created_at?: string
          id?: string
          penalty_after?: number | null
          penalty_before: number
          processed_at?: string | null
          processed_by?: string | null
          reason: string
          status?: string
          student_id: string
          supporting_document_url?: string | null
        }
        Update: {
          admin_response?: string | null
          assignment_id?: string
          created_at?: string
          id?: string
          penalty_after?: number | null
          penalty_before?: number
          processed_at?: string | null
          processed_by?: string | null
          reason?: string
          status?: string
          student_id?: string
          supporting_document_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "penalty_waiver_requests_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "student_fee_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          academic_status: string | null
          address: string | null
          branch: Database["public"]["Enums"]["branch_type"] | null
          created_at: string | null
          email: string
          full_name: string
          gender: string | null
          graduation_year: number | null
          id: string
          is_active: boolean | null
          is_alumni: boolean
          joining_year: number | null
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string | null
          user_id_custom: string
          year: number | null
        }
        Insert: {
          academic_status?: string | null
          address?: string | null
          branch?: Database["public"]["Enums"]["branch_type"] | null
          created_at?: string | null
          email: string
          full_name: string
          gender?: string | null
          graduation_year?: number | null
          id: string
          is_active?: boolean | null
          is_alumni?: boolean
          joining_year?: number | null
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string | null
          user_id_custom: string
          year?: number | null
        }
        Update: {
          academic_status?: string | null
          address?: string | null
          branch?: Database["public"]["Enums"]["branch_type"] | null
          created_at?: string | null
          email?: string
          full_name?: string
          gender?: string | null
          graduation_year?: number | null
          id?: string
          is_active?: boolean | null
          is_alumni?: boolean
          joining_year?: number | null
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string | null
          user_id_custom?: string
          year?: number | null
        }
        Relationships: []
      }
      registration_sessions: {
        Row: {
          academic_year: number
          branches: Database["public"]["Enums"]["branch_type"][]
          created_at: string
          created_by: string
          deadline: string
          id: string
          is_active: boolean
          session_name: string
          status: string
          target_joining_years: number[] | null
          updated_at: string
          withdrawal_deadline: string | null
        }
        Insert: {
          academic_year?: number
          branches: Database["public"]["Enums"]["branch_type"][]
          created_at?: string
          created_by: string
          deadline: string
          id?: string
          is_active?: boolean
          session_name: string
          status?: string
          target_joining_years?: number[] | null
          updated_at?: string
          withdrawal_deadline?: string | null
        }
        Update: {
          academic_year?: number
          branches?: Database["public"]["Enums"]["branch_type"][]
          created_at?: string
          created_by?: string
          deadline?: string
          id?: string
          is_active?: boolean
          session_name?: string
          status?: string
          target_joining_years?: number[] | null
          updated_at?: string
          withdrawal_deadline?: string | null
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          can_delete: boolean
          can_edit: boolean
          can_export: boolean
          can_view: boolean
          created_at: string
          created_by: string | null
          feature: string
          id: string
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        Insert: {
          can_delete?: boolean
          can_edit?: boolean
          can_export?: boolean
          can_view?: boolean
          created_at?: string
          created_by?: string | null
          feature: string
          id?: string
          role: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          can_delete?: boolean
          can_edit?: boolean
          can_export?: boolean
          can_view?: boolean
          created_at?: string
          created_by?: string | null
          feature?: string
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: []
      }
      room_allocations: {
        Row: {
          allocated_at: string
          allocated_by: string
          allocation_type: string
          bed_number: number | null
          id: string
          notes: string | null
          room_id: string
          session_id: string | null
          status: string
          student_id: string
          valid_until: string | null
        }
        Insert: {
          allocated_at?: string
          allocated_by: string
          allocation_type?: string
          bed_number?: number | null
          id?: string
          notes?: string | null
          room_id: string
          session_id?: string | null
          status?: string
          student_id: string
          valid_until?: string | null
        }
        Update: {
          allocated_at?: string
          allocated_by?: string
          allocation_type?: string
          bed_number?: number | null
          id?: string
          notes?: string | null
          room_id?: string
          session_id?: string | null
          status?: string
          student_id?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "room_allocations_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "hostel_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_allocations_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "hostel_allocation_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      room_requests: {
        Row: {
          academic_year: number
          current_room_id: string | null
          id: string
          preferred_roommates: string[] | null
          priority_rooms: string[] | null
          processed_at: string | null
          processed_by: string | null
          reason: string | null
          rejection_reason: string | null
          request_type: string
          status: string
          student_id: string
          submitted_at: string
        }
        Insert: {
          academic_year?: number
          current_room_id?: string | null
          id?: string
          preferred_roommates?: string[] | null
          priority_rooms?: string[] | null
          processed_at?: string | null
          processed_by?: string | null
          reason?: string | null
          rejection_reason?: string | null
          request_type: string
          status?: string
          student_id: string
          submitted_at?: string
        }
        Update: {
          academic_year?: number
          current_room_id?: string | null
          id?: string
          preferred_roommates?: string[] | null
          priority_rooms?: string[] | null
          processed_at?: string | null
          processed_by?: string | null
          reason?: string | null
          rejection_reason?: string | null
          request_type?: string
          status?: string
          student_id?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_requests_current_room_id_fkey"
            columns: ["current_room_id"]
            isOneToOne: false
            referencedRelation: "hostel_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      seat_allocations: {
        Row: {
          allocated_at: string
          allocated_by: string
          column_number: string | null
          exam_id: string
          id: string
          room_number: string
          row_number: string | null
          seat_number: string
          status: string
          student_id: string
          venue_id: string
        }
        Insert: {
          allocated_at?: string
          allocated_by: string
          column_number?: string | null
          exam_id: string
          id?: string
          room_number: string
          row_number?: string | null
          seat_number: string
          status?: string
          student_id: string
          venue_id: string
        }
        Update: {
          allocated_at?: string
          allocated_by?: string
          column_number?: string | null
          exam_id?: string
          id?: string
          room_number?: string
          row_number?: string | null
          seat_number?: string
          status?: string
          student_id?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_seat_allocations_exam_id"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_seat_allocations_venue_id"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "exam_venues"
            referencedColumns: ["id"]
          },
        ]
      }
      session_course_proposals: {
        Row: {
          assigned_faculty: string[] | null
          course_id: string
          course_type: string
          created_at: string
          fa_approved_at: string | null
          fa_approved_by: string | null
          id: string
          max_enrollment: number | null
          proposed_by: string
          rejection_reason: string | null
          session_id: string
          status: string
          updated_at: string
        }
        Insert: {
          assigned_faculty?: string[] | null
          course_id: string
          course_type?: string
          created_at?: string
          fa_approved_at?: string | null
          fa_approved_by?: string | null
          id?: string
          max_enrollment?: number | null
          proposed_by: string
          rejection_reason?: string | null
          session_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          assigned_faculty?: string[] | null
          course_id?: string
          course_type?: string
          created_at?: string
          fa_approved_at?: string | null
          fa_approved_by?: string | null
          id?: string
          max_enrollment?: number | null
          proposed_by?: string
          rejection_reason?: string | null
          session_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_course_proposals_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_course_proposals_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "registration_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_courses: {
        Row: {
          assigned_faculty: string[]
          course_id: string
          course_type: string
          created_at: string
          id: string
          max_enrollment: number | null
          proposal_id: string | null
          session_id: string
        }
        Insert: {
          assigned_faculty?: string[]
          course_id: string
          course_type?: string
          created_at?: string
          id?: string
          max_enrollment?: number | null
          proposal_id?: string | null
          session_id: string
        }
        Update: {
          assigned_faculty?: string[]
          course_id?: string
          course_type?: string
          created_at?: string
          id?: string
          max_enrollment?: number | null
          proposal_id?: string | null
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_courses_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_courses_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "registration_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_credit_limits: {
        Row: {
          id: string
          is_active: boolean
          max_total_credits: number
          min_branch_credits: number
          min_free_elective_credits: number
          min_liberal_arts_credits: number
          min_total_credits: number
          session_id: string
          set_at: string
          set_by: string
        }
        Insert: {
          id?: string
          is_active?: boolean
          max_total_credits?: number
          min_branch_credits?: number
          min_free_elective_credits?: number
          min_liberal_arts_credits?: number
          min_total_credits?: number
          session_id: string
          set_at?: string
          set_by: string
        }
        Update: {
          id?: string
          is_active?: boolean
          max_total_credits?: number
          min_branch_credits?: number
          min_free_elective_credits?: number
          min_liberal_arts_credits?: number
          min_total_credits?: number
          session_id?: string
          set_at?: string
          set_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_credit_limits_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "registration_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_hostel_blocks: {
        Row: {
          created_at: string
          hostel_block_id: string
          id: string
          is_active: boolean
          session_id: string
        }
        Insert: {
          created_at?: string
          hostel_block_id: string
          id?: string
          is_active?: boolean
          session_id: string
        }
        Update: {
          created_at?: string
          hostel_block_id?: string
          id?: string
          is_active?: boolean
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_hostel_blocks_hostel_block_id_fkey"
            columns: ["hostel_block_id"]
            isOneToOne: false
            referencedRelation: "hostel_blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_hostel_blocks_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "hostel_allocation_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      student_fee_assignments: {
        Row: {
          assigned_at: string
          assigned_by: string
          id: string
          include_hostel: boolean
          include_mess: boolean
          paid_amount: number
          penalty_amount: number
          profile_id: string | null
          status: string
          structure_id: string
          student_id: string
          total_amount: number
          updated_at: string
        }
        Insert: {
          assigned_at?: string
          assigned_by: string
          id?: string
          include_hostel?: boolean
          include_mess?: boolean
          paid_amount?: number
          penalty_amount?: number
          profile_id?: string | null
          status?: string
          structure_id: string
          student_id: string
          total_amount: number
          updated_at?: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string
          id?: string
          include_hostel?: boolean
          include_mess?: boolean
          paid_amount?: number
          penalty_amount?: number
          profile_id?: string | null
          status?: string
          structure_id?: string
          student_id?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_fee_assignments_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_fee_assignments_structure_id_fkey"
            columns: ["structure_id"]
            isOneToOne: false
            referencedRelation: "fee_structures"
            referencedColumns: ["id"]
          },
        ]
      }
      system_settings: {
        Row: {
          description: string | null
          id: string
          key: string
          updated_at: string | null
          updated_by: string | null
          value: Json
        }
        Insert: {
          description?: string | null
          id?: string
          key: string
          updated_at?: string | null
          updated_by?: string | null
          value: Json
        }
        Update: {
          description?: string | null
          id?: string
          key?: string
          updated_at?: string | null
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      user_role_assignments: {
        Row: {
          assigned_at: string | null
          assigned_by: string | null
          id: string
          is_active: boolean | null
          role: Database["public"]["Enums"]["user_role"]
          user_id: string | null
        }
        Insert: {
          assigned_at?: string | null
          assigned_by?: string | null
          id?: string
          is_active?: boolean | null
          role: Database["public"]["Enums"]["user_role"]
          user_id?: string | null
        }
        Update: {
          assigned_at?: string | null
          assigned_by?: string | null
          id?: string
          is_active?: boolean | null
          role?: Database["public"]["Enums"]["user_role"]
          user_id?: string | null
        }
        Relationships: []
      }
      withdrawal_requests: {
        Row: {
          course_id: string
          created_at: string
          id: string
          reason: string
          remarks: string | null
          requested_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          student_id: string
          updated_at: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          reason: string
          remarks?: string | null
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          student_id: string
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          reason?: string
          remarks?: string | null
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      allocate_room_to_student: {
        Args: {
          p_session_id: string
          p_student_id: string
          p_room_id: string
          p_allocation_type?: string
        }
        Returns: Json
      }
      assign_fee_to_student: {
        Args: {
          p_student_id: string
          p_structure_id: string
          p_include_hostel?: boolean
          p_include_mess?: boolean
          p_assigned_by?: string
        }
        Returns: string
      }
      auto_allocate_seats: {
        Args: { p_exam_id: string }
        Returns: number
      }
      bulk_create_rooms: {
        Args: {
          p_hostel_block_id: string
          p_floors: number
          p_rooms_per_floor: number
          p_capacity?: number
        }
        Returns: number
      }
      calculate_penalty: {
        Args: { assignment_id: string }
        Returns: number
      }
      escalate_maintenance_issues: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      generate_hall_ticket_number: {
        Args: { p_session_id: string; p_student_id: string }
        Returns: string
      }
      generate_user_id: {
        Args: {
          p_role: Database["public"]["Enums"]["user_role"]
          p_branch?: Database["public"]["Enums"]["branch_type"]
          p_year?: number
        }
        Returns: string
      }
      get_available_rooms_for_session: {
        Args: { p_session_id: string }
        Returns: {
          room_id: string
          room_number: string
          hostel_name: string
          capacity: number
          allocated: number
          available: number
        }[]
      }
      get_faculty_advisor_for_student: {
        Args: { p_student_id: string }
        Returns: string
      }
      get_grade_numeric_value: {
        Args: { grade_input: Database["public"]["Enums"]["grade_type"] }
        Returns: number
      }
      get_graduation_eligible_batches: {
        Args: Record<PropertyKey, never>
        Returns: {
          branch: Database["public"]["Enums"]["branch_type"]
          joining_year: number
          student_count: number
          should_graduate: boolean
          current_year: number
        }[]
      }
      get_student_current_year: {
        Args: { p_joining_year: number; p_current_academic_year?: number }
        Returns: number
      }
      get_student_final_grade: {
        Args: { p_student_id: string; p_course_id: string }
        Returns: {
          final_grade: Database["public"]["Enums"]["grade_type"]
          final_numeric: number
          grade_count: number
          faculty_grades: Json
        }[]
      }
      get_student_year_display: {
        Args: {
          p_joining_year: number
          p_branch: Database["public"]["Enums"]["branch_type"]
          p_current_academic_year?: number
        }
        Returns: string
      }
      get_user_leave_balance: {
        Args: { p_user_id: string; p_leave_type: string }
        Returns: number
      }
      get_user_roles: {
        Args: { check_user_id?: string }
        Returns: string[]
      }
      has_additional_role: {
        Args: { user_id_param: string; role_type: string }
        Returns: boolean
      }
      has_role: {
        Args: { check_user_id: string; required_role: string }
        Returns: boolean
      }
      initialize_leave_balances: {
        Args: {
          p_user_id: string
          p_role: Database["public"]["Enums"]["user_role"]
        }
        Returns: undefined
      }
      is_room_available: {
        Args: { p_room_id: string; p_session_id: string }
        Returns: boolean
      }
      log_action: {
        Args: {
          p_action: string
          p_table_name?: string
          p_record_id?: string
          p_old_values?: Json
          p_new_values?: Json
        }
        Returns: undefined
      }
      mark_batch_graduated: {
        Args: {
          p_branch: Database["public"]["Enums"]["branch_type"]
          p_joining_year: number
          p_graduation_year?: number
        }
        Returns: Json
      }
      notify_students_for_allocation_session: {
        Args: { p_session_id: string }
        Returns: number
      }
      should_graduate_student: {
        Args: { p_joining_year: number; p_current_academic_year?: number }
        Returns: boolean
      }
      update_leave_balance: {
        Args: { p_leave_request_id: string }
        Returns: undefined
      }
      update_room_occupancy_batch: {
        Args: { allocation_data: Json[] }
        Returns: undefined
      }
      validate_leave_request: {
        Args: {
          p_user_id: string
          p_leave_type: string
          p_start_date: string
          p_end_date: string
        }
        Returns: Json
      }
    }
    Enums: {
      branch_type: "cs" | "ece" | "ee" | "me" | "ce" | "it" | "bt" | "ch"
      event_category: "academic" | "placement" | "fest" | "circular" | "general"
      grade_type:
        | "A+"
        | "A"
        | "A-"
        | "B+"
        | "B"
        | "B-"
        | "C+"
        | "C"
        | "C-"
        | "D+"
        | "D"
        | "F"
      registration_status:
        | "pending"
        | "fa_approved"
        | "hod_approved"
        | "admin_approved"
        | "rejected"
        | "withdrawn"
      rsvp_status: "attending" | "not_attending" | "maybe"
      user_role:
        | "student"
        | "faculty"
        | "staff"
        | "hostel_warden"
        | "mess_warden"
        | "hod"
        | "dean"
        | "sub_admin"
        | "admin"
        | "attender"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      branch_type: ["cs", "ece", "ee", "me", "ce", "it", "bt", "ch"],
      event_category: ["academic", "placement", "fest", "circular", "general"],
      grade_type: [
        "A+",
        "A",
        "A-",
        "B+",
        "B",
        "B-",
        "C+",
        "C",
        "C-",
        "D+",
        "D",
        "F",
      ],
      registration_status: [
        "pending",
        "fa_approved",
        "hod_approved",
        "admin_approved",
        "rejected",
        "withdrawn",
      ],
      rsvp_status: ["attending", "not_attending", "maybe"],
      user_role: [
        "student",
        "faculty",
        "staff",
        "hostel_warden",
        "mess_warden",
        "hod",
        "dean",
        "sub_admin",
        "admin",
        "attender",
      ],
    },
  },
} as const
