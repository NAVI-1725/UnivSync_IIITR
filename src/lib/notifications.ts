import { supabase } from '@/integrations/supabase/client';

interface NotificationOptions {
  userId: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  actionUrl?: string;
  metadata?: any;
  sendEmail?: boolean;
  emailSubject?: string;
  emailContent?: string;
}

export const sendNotification = async (options: NotificationOptions) => {
  try {
    const { data, error } = await supabase.functions.invoke('send-notification', {
      body: options
    });

    if (error) {
      console.error('Error sending notification:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Failed to send notification:', error);
    throw error;
  }
};

// Predefined notification types for common scenarios
export const NotificationTemplates = {
  roomAllocation: (userId: string, roomNumber: string, hostelName: string) => ({
    userId,
    title: 'Room Allocated',
    message: `You have been allocated room ${roomNumber} in ${hostelName}`,
    type: 'success' as const,
    actionUrl: '/student/hostel-management',
    sendEmail: true,
    emailSubject: 'Room Allocation Confirmation',
    emailContent: `Congratulations! You have been allocated room ${roomNumber} in ${hostelName}. Please login to your dashboard to view complete details.`
  }),

  courseAssignment: (userId: string, courseName: string, courseCode: string) => ({
    userId,
    title: 'Course Assigned',
    message: `You have been assigned to teach ${courseName} (${courseCode})`,
    type: 'info' as const,
    actionUrl: '/faculty/courses',
    sendEmail: true,
    emailSubject: 'New Course Assignment',
    emailContent: `You have been assigned to teach ${courseName} (${courseCode}). Please login to your dashboard to view course details and manage registrations.`
  }),

  registrationAvailable: (userId: string, sessionName: string, deadline: string) => ({
    userId,
    title: 'Registration Open',
    message: `Course registration for ${sessionName} is now open. Deadline: ${deadline}`,
    type: 'warning' as const,
    actionUrl: '/student/course-registration',
    sendEmail: true,
    emailSubject: 'Course Registration Now Open',
    emailContent: `Course registration for ${sessionName} is now available. Please complete your registration before ${deadline} to avoid any issues.`
  }),

  registrationSubmitted: (userId: string, sessionName: string) => ({
    userId,
    title: 'Registration Submitted',
    message: `Your course registration for ${sessionName} has been submitted successfully`,
    type: 'success' as const,
    actionUrl: '/student/course-registration',
    sendEmail: true,
    emailSubject: 'Course Registration Submitted',
    emailContent: `Your course registration for ${sessionName} has been submitted successfully and is under review.`
  }),

  registrationApproved: (userId: string, courseName: string, courseCode: string) => ({
    userId,
    title: 'Registration Approved',
    message: `Your registration for ${courseName} (${courseCode}) has been approved`,
    type: 'success' as const,
    actionUrl: '/student/courses',
    sendEmail: true,
    emailSubject: 'Course Registration Approved',
    emailContent: `Good news! Your registration for ${courseName} (${courseCode}) has been approved. You can now access course materials and attend classes.`
  }),

  registrationRejected: (userId: string, courseName: string, courseCode: string, reason: string) => ({
    userId,
    title: 'Registration Rejected',
    message: `Your registration for ${courseName} (${courseCode}) has been rejected. Reason: ${reason}`,
    type: 'error' as const,
    actionUrl: '/student/course-registration',
    sendEmail: true,
    emailSubject: 'Course Registration Rejected',
    emailContent: `Your registration for ${courseName} (${courseCode}) has been rejected. Reason: ${reason}. Please contact your academic advisor for assistance.`
  }),

  maintenanceEscalated: (userId: string, issueTitle: string, issueId: string) => ({
    userId,
    title: 'Maintenance Issue Escalated',
    message: `Maintenance issue "${issueTitle}" has been escalated to you for review`,
    type: 'warning' as const,
    actionUrl: `/warden/maintenance-issues?issue=${issueId}`,
    sendEmail: true,
    emailSubject: 'Maintenance Issue Escalated',
    emailContent: `A maintenance issue "${issueTitle}" has been escalated to your attention. Please review and take appropriate action.`
  }),

  grievanceSubmitted: (userId: string, grievanceTitle: string) => ({
    userId,
    title: 'Grievance Submitted',
    message: `Your grievance "${grievanceTitle}" has been submitted successfully`,
    type: 'info' as const,
    actionUrl: '/student/grievances',
    sendEmail: true,
    emailSubject: 'Grievance Submitted',
    emailContent: `Your grievance "${grievanceTitle}" has been submitted successfully and will be reviewed by the appropriate authorities.`
  }),

  leaveApproved: (userId: string, leaveType: string, startDate: string, endDate: string) => ({
    userId,
    title: 'Leave Approved',
    message: `Your ${leaveType} leave from ${startDate} to ${endDate} has been approved`,
    type: 'success' as const,
    actionUrl: '/student/leave',
    sendEmail: true,
    emailSubject: 'Leave Application Approved',
    emailContent: `Your ${leaveType} leave application from ${startDate} to ${endDate} has been approved. Please ensure you follow all institutional policies during your leave.`
  }),

  leaveRejected: (userId: string, leaveType: string, reason: string) => ({
    userId,
    title: 'Leave Rejected',
    message: `Your ${leaveType} leave has been rejected. Reason: ${reason}`,
    type: 'error' as const,
    actionUrl: '/student/leave',
    sendEmail: true,
    emailSubject: 'Leave Application Rejected',
    emailContent: `Your ${leaveType} leave application has been rejected. Reason: ${reason}. Please contact your supervisor for more information.`
  })
};