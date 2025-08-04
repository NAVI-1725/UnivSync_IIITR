import { supabase } from '@/integrations/supabase/client';

export interface CreateNotificationParams {
  user_id: string;
  title: string;
  message: string;
  type?: 'info' | 'success' | 'warning' | 'error' | 'leave_request' | 'grade_update' | 'attendance' | 'course' | 'system';
  action_url?: string;
  metadata?: any;
}

export class NotificationService {
  // Create a single notification
  static async createNotification(params: CreateNotificationParams) {
    try {
      const { data, error } = await supabase
        .from('notifications')
        .insert({
          user_id: params.user_id,
          title: params.title,
          message: params.message,
          type: params.type || 'info',
          action_url: params.action_url,
          metadata: params.metadata,
          read: false
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error creating notification:', error);
      throw error;
    }
  }

  // Create notifications for multiple users
  static async createBulkNotifications(userIds: string[], params: Omit<CreateNotificationParams, 'user_id'>) {
    try {
      const notifications = userIds.map(userId => ({
        user_id: userId,
        title: params.title,
        message: params.message,
        type: params.type || 'info',
        action_url: params.action_url,
        metadata: params.metadata,
        read: false
      }));

      const { data, error } = await supabase
        .from('notifications')
        .insert(notifications)
        .select();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error creating bulk notifications:', error);
      throw error;
    }
  }

  // Send notification to all users with specific roles
  static async notifyByRoles(roles: ('admin' | 'sub_admin' | 'faculty' | 'student' | 'hostel_warden' | 'attender' | 'hod' | 'dean' | 'staff' | 'mess_warden')[], params: Omit<CreateNotificationParams, 'user_id'>) {
    try {
      // Get all users with the specified roles
      const { data: users, error: usersError } = await supabase
        .from('profiles')
        .select('id')
        .in('role', roles)
        .eq('is_active', true);

      if (usersError) throw usersError;

      if (!users || users.length === 0) {
        console.warn('No users found with roles:', roles);
        return [];
      }

      const userIds = users.map(user => user.id);
      return await this.createBulkNotifications(userIds, params);
    } catch (error) {
      console.error('Error notifying by roles:', error);
      throw error;
    }
  }

  // Send notification to users in specific department/branch
  static async notifyByBranch(branch: ('cs' | 'ece' | 'ee' | 'me' | 'ce' | 'it' | 'bt' | 'ch'), params: Omit<CreateNotificationParams, 'user_id'>) {
    try {
      const { data: users, error: usersError } = await supabase
        .from('profiles')
        .select('id')
        .eq('branch', branch)
        .eq('is_active', true);

      if (usersError) throw usersError;

      if (!users || users.length === 0) {
        console.warn('No users found in branch:', branch);
        return [];
      }

      const userIds = users.map(user => user.id);
      return await this.createBulkNotifications(userIds, params);
    } catch (error) {
      console.error('Error notifying by branch:', error);
      throw error;
    }
  }

  // Send system-wide announcement
  static async sendSystemAnnouncement(params: Omit<CreateNotificationParams, 'user_id'>) {
    try {
      const { data: users, error: usersError } = await supabase
        .from('profiles')
        .select('id')
        .eq('is_active', true);

      if (usersError) throw usersError;

      if (!users || users.length === 0) {
        console.warn('No active users found for system announcement');
        return [];
      }

      const userIds = users.map(user => user.id);
      return await this.createBulkNotifications(userIds, {
        ...params,
        type: 'system'
      });
    } catch (error) {
      console.error('Error sending system announcement:', error);
      throw error;
    }
  }

  // Helper methods for common notification types
  static async notifyLeaveApproval(studentId: string, leaveType: string, status: 'approved' | 'rejected', comments?: string) {
    return await this.createNotification({
      user_id: studentId,
      title: `Leave Request ${status === 'approved' ? 'Approved' : 'Rejected'}`,
      message: `Your ${leaveType} leave request has been ${status}${comments ? `. ${comments}` : '.'}`,
      type: status === 'approved' ? 'success' : 'error',
      action_url: '/student/leave',
      metadata: { leave_type: leaveType, status, comments }
    });
  }

  static async notifyGradeUpdate(studentId: string, courseName: string, grade: string) {
    return await this.createNotification({
      user_id: studentId,
      title: 'Grade Updated',
      message: `Your grade for ${courseName} has been updated to ${grade}`,
      type: 'grade_update',
      action_url: '/student/grades',
      metadata: { course: courseName, grade }
    });
  }

  static async notifyAttendanceAlert(studentId: string, courseName: string, attendancePercentage: number) {
    return await this.createNotification({
      user_id: studentId,
      title: 'Attendance Alert',
      message: `Your attendance in ${courseName} is ${attendancePercentage}%. Please maintain minimum required attendance.`,
      type: attendancePercentage < 75 ? 'warning' : 'info',
      action_url: '/student/courses',
      metadata: { course: courseName, attendance: attendancePercentage }
    });
  }

  static async notifyFeeReminder(studentId: string, amount: number, dueDate: string) {
    return await this.createNotification({
      user_id: studentId,
      title: 'Fee Payment Reminder',
      message: `Fee payment of ₹${amount} is due on ${new Date(dueDate).toLocaleDateString()}`,
      type: 'warning',
      action_url: '/student/fees',
      metadata: { amount, due_date: dueDate }
    });
  }

  static async notifyMaintenanceUpdate(studentId: string, issueId: string, status: string) {
    return await this.createNotification({
      user_id: studentId,
      title: 'Maintenance Update',
      message: `Your maintenance request has been ${status}`,
      type: status === 'resolved' ? 'success' : 'info',
      action_url: '/student/hostel',
      metadata: { issue_id: issueId, status }
    });
  }
}