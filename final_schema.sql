-- SUPERSYNC ERP - Complete Database Schema Export
-- Generated: December 2024
-- Database: PostgreSQL with Supabase Extensions
-- Tables: 36 | Functions: 24 | RLS Policies: 72

-- =====================================================
-- CORE SYSTEM CONFIGURATION
-- =====================================================

-- System settings for application configuration
-- Contains: ID counters, academic calendar, institution info, grading scale
-- Usage: Application-wide configuration management

-- Grade value mapping for academic scoring
-- Contains: Grade letters (A+ to F) with numeric values and grade points
-- Usage: GPA calculation and grade standardization

-- =====================================================
-- USER MANAGEMENT & AUTHENTICATION
-- =====================================================

-- User profiles with role-based access
-- Contains: Custom IDs, personal info, branch/year assignments
-- RLS: Users see own profile, admins see all
-- Triggers: Auto-create on user registration

-- User role assignments for multi-role support
-- Contains: Role assignments with audit trail
-- Functions: has_role(), get_user_roles() for permission checking

-- =====================================================
-- ACADEMIC MANAGEMENT
-- =====================================================

-- Courses with branch and semester mapping
-- Contains: Course codes, credits, faculty assignments
-- RLS: Public read for active courses, faculty/admin write

-- Grades with faculty input and student access
-- Contains: Component-wise grades, weightage, finalization status
-- Functions: Grade calculation, audit logging, notification triggers
-- RLS: Students see own grades, faculty manage assigned courses

-- Attendance tracking with real-time updates
-- Contains: Daily attendance records with faculty marking
-- RLS: Students view own, faculty manage assigned courses

-- Registration sessions for course enrollment
-- Contains: Time-bound registration periods with branch filtering
-- Session courses for available course listings during registration

-- =====================================================
-- LEAVE MANAGEMENT SYSTEM
-- =====================================================

-- Leave policies by role with approval workflows
-- Contains: Leave types, limits, document requirements, approver hierarchy
-- Functions: Policy validation, balance initialization

-- Leave requests with multi-level approval
-- Contains: Request details, status tracking, document attachments
-- Workflow: Student → Faculty → HOD → Dean (configurable)

-- Leave balances with automatic tracking
-- Contains: Annual allocations, used days, remaining balance
-- Functions: Auto-initialization, balance updates on approval

-- Leave documents for supporting evidence
-- Contains: File uploads with verification status
-- Storage: Integrated with Supabase Storage buckets

-- =====================================================
-- FINANCIAL MANAGEMENT (FEES)
-- =====================================================

-- Fee structures by program/branch/semester
-- Contains: Academic fee frameworks with due dates and grace periods
-- Components: Academic, hostel, mess, library, development fees

-- Student fee assignments with payment tracking
-- Contains: Individual fee assignments with payment status
-- Functions: Penalty calculation, status updates, payment processing

-- Fee payments with transaction records
-- Contains: Payment history with method and reference tracking
-- Triggers: Auto-update assignment status on payment

-- Late fee rules with configurable penalties
-- Contains: Per-day or flat penalty structures
-- Functions: Automatic penalty calculation based on overdue days

-- Penalty waiver requests with admin approval
-- Contains: Student waiver requests with supporting documents
-- Workflow: Student request → Admin review → Approval/rejection

-- =====================================================
-- HOSTEL MANAGEMENT
-- =====================================================

-- Hostel infrastructure with block management
-- Contains: Hostel blocks with floor/room configuration
-- Gender-based segregation with warden assignments

-- Room inventory with occupancy tracking
-- Contains: Room details, capacity, availability status
-- Functions: Bulk room creation, occupancy management

-- Room allocations with student assignments
-- Contains: Student-room mapping with validity periods
-- Triggers: Auto-update room occupancy on allocation changes

-- Room requests for student housing
-- Contains: Housing requests with preferences and status tracking
-- Types: New allocation, room change, roommate preferences

-- Maintenance issues with escalation workflow
-- Contains: Issue reporting with priority and resolution tracking
-- Escalation: Attender → Warden → Head (time-based)

-- =====================================================
-- GRIEVANCE MANAGEMENT
-- =====================================================

-- Student grievances with file attachments
-- Contains: Grievance submissions with category and priority
-- File support: Document uploads for evidence
-- Status tracking: Submitted → Under Review → Resolved

-- =====================================================
-- EVENT MANAGEMENT
-- =====================================================

-- Campus events with RSVP functionality
-- Contains: Event details, capacity management, homepage display
-- Categories: Academic, cultural, technical, sports
-- RSVP tracking with attendance marking

-- Event RSVPs with attendance management
-- Contains: User registrations with status tracking
-- Integration: Calendar sync, notification system

-- =====================================================
-- AUDIT & LOGGING
-- =====================================================

-- Comprehensive audit logs for all operations
-- Contains: User actions, data changes, timestamp tracking
-- Coverage: Leave, grades, fees, grievances, user management

-- Grade audit logs with change tracking
-- Contains: Grade change history with previous/new values
-- Notification integration for stakeholder alerts

-- =====================================================
-- NOTIFICATION SYSTEM
-- =====================================================

-- In-app notifications with email integration
-- Contains: User notifications with action URLs
-- Types: Info, success, warning, error
-- Email integration: Configurable email notifications

-- =====================================================
-- KEY DATABASE FUNCTIONS
-- =====================================================

-- User Management Functions:
-- - generate_user_id(): Auto-generate role-based custom IDs
-- - handle_new_user(): Profile creation on user registration
-- - has_role(), get_user_roles(): Permission checking

-- Leave Management Functions:
-- - validate_leave_request(): Policy compliance checking
-- - update_leave_balance(): Balance tracking on approval
-- - initialize_leave_balances(): Auto-setup for new faculty/staff

-- Fee Management Functions:
-- - assign_fee_to_student(): Create fee assignments
-- - calculate_penalty(): Late fee calculation
-- - update_assignment_status(): Payment status tracking

-- Grade Management Functions:
-- - get_grade_numeric_value(): Grade to numeric conversion
-- - get_student_final_grade(): Weighted average calculation
-- - audit_grade_change(): Change tracking and notifications

-- Hostel Management Functions:
-- - bulk_create_rooms(): Mass room generation
-- - handle_room_allocation_changes(): Occupancy tracking
-- - escalate_maintenance_issues(): Time-based escalation

-- =====================================================
-- ROW LEVEL SECURITY (RLS) SUMMARY
-- =====================================================

-- Comprehensive RLS implementation across all tables:
-- - Profile access: Users see own data, admins see all
-- - Academic data: Students see own, faculty see assigned courses
-- - Financial data: Students see own fees, admins manage all
-- - Leave data: Users manage own requests, approvers see relevant
-- - Hostel data: Students see own allocations, wardens manage blocks
-- - Grievances: Users see own submissions, admins handle all
-- - Events: Public read, admin write
-- - Audit logs: Admin access only

-- Security Functions:
-- All functions use SECURITY DEFINER with search_path = public
-- RLS policies leverage has_role() function for permission checking
-- Audit trails maintain data integrity and compliance

-- =====================================================
-- PRODUCTION DEPLOYMENT NOTES
-- =====================================================

-- 1. Authentication Configuration:
--    - Email confirmation: Configurable
--    - Password requirements: 8+ chars, special characters
--    - OTP expiry: 5 minutes recommended
--    - Multi-factor authentication: Available

-- 2. Storage Configuration:
--    - leave-documents bucket: Private access
--    - event-files bucket: Public access
--    - File upload limits: Configurable per bucket

-- 3. Email Integration:
--    - SMTP configuration required for notifications
--    - Template customization for institutional branding
--    - Delivery tracking and bounce handling

-- 4. Backup Strategy:
--    - Daily automated backups recommended
--    - Point-in-time recovery available
--    - Cross-region replication for disaster recovery

-- 5. Performance Optimization:
--    - Indexes on frequently queried columns
--    - Connection pooling configured
--    - Query optimization for large datasets

-- 6. Monitoring & Maintenance:
--    - Database performance monitoring
--    - Error tracking and alerting
--    - Regular security audits

-- =====================================================
-- END OF SCHEMA EXPORT
-- =====================================================