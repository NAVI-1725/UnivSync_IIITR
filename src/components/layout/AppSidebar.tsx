import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useFacultyRoles } from '@/hooks/useFacultyRoles';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { 
  LayoutDashboard, 
  Users, 
  BookOpen, 
  Calendar, 
  FileText, 
  CreditCard, 
  MapPin, 
  Utensils, 
  Settings, 
  Shield,
  BarChart3,
  GraduationCap,
  Award,
  FileCheck,
  ClipboardList,
  MessageSquare,
  XCircle,
  Target,
  Lock,
  ScrollText,
  Building
} from 'lucide-react';

export function AppSidebar() {
  const { state } = useSidebar();
  const { userProfile } = useAuth();
  const { hasRole, hasAnyRole } = useFacultyRoles();
  const location = useLocation();
  const currentPath = location.pathname;
  const collapsed = state === 'collapsed';

  const isActive = (path: string) => currentPath === path || currentPath.startsWith(path);

  // Define navigation items based on user role
  const getNavigationItems = () => {
    const role = userProfile?.role;
    
    const commonItems = [
      { 
        title: 'Dashboard', 
        url: '/dashboard', 
        icon: LayoutDashboard 
      }
    ];

    switch (role) {
      case 'admin':
      case 'sub_admin':
        return [
          ...commonItems,
            {
              group: 'Administration',
              items: [
                { title: 'User Management', url: '/admin/users', icon: Users },
                { title: 'Role Management', url: '/admin/roles', icon: Shield },
                { title: 'Permission Matrix', url: '/admin/permissions', icon: Lock },
                { title: 'Course Management', url: '/admin/courses', icon: BookOpen },
                { title: 'Registration Sessions', url: '/admin/registration-sessions', icon: Calendar },
                { title: 'System Reports', url: '/admin/reports', icon: BarChart3 },
                { title: 'Hostel Management', url: '/admin/hostels', icon: MapPin },
                { title: 'Fee Management', url: '/admin/fees', icon: CreditCard },
                { title: 'System Settings', url: '/admin/settings', icon: Settings }
              ]
            },
            {
              group: 'Academic',
              items: [
                { title: 'Course Status', url: '/admin/course-status', icon: BookOpen },
                { title: 'Grade Analytics', url: '/admin/grade-analytics', icon: Award },
                { title: 'Student Lifecycle', url: '/admin/student-lifecycle', icon: ScrollText },
                { title: 'Transcripts', url: '/admin/transcripts', icon: FileText },
                { title: 'Leave Management', url: '/admin/leave', icon: Calendar },
                { title: 'Leave Override', url: '/admin/leave-override', icon: Shield },
                { title: 'Grievances', url: '/admin/grievances', icon: FileText }
              ]
            },
            {
              group: 'Examinations',
              items: [
                { title: 'Exam Sessions', url: '/admin/exam-sessions', icon: Calendar },
                { title: 'Exam Management', url: '/admin/exams', icon: FileText },
                { title: 'Exam Venues', url: '/admin/exam-venues', icon: MapPin }
              ]
            }
        ];

      case 'faculty':
        // Dynamic faculty navigation based on roles
        const facultyGroups = [];
        
        // Basic Teaching modules (all faculty have these)
        if (hasRole('faculty')) {
          facultyGroups.push({
            group: 'Teaching',
            items: [
              { title: 'My Courses', url: '/faculty/courses', icon: BookOpen },
              { title: 'Attendance', url: '/faculty/attendance', icon: ClipboardList },
              { title: 'Grade Reports', url: '/faculty/grades', icon: BarChart3 },
              { title: 'My Leave Requests', url: '/faculty/my-leave', icon: Calendar }
            ]
          });
        }

        // Faculty Advisor specific modules
        if (hasRole('faculty')) { // Using faculty as proxy for now
          facultyGroups.push({
            group: 'Faculty Advisor',
            items: [
              { title: 'Course Approvals', url: '/faculty/approvals', icon: FileCheck },
              { title: 'Credit Limits', url: '/faculty/credit-limits', icon: Target },
              { title: 'Student Management', url: '/faculty/students', icon: Users },
              { title: 'Leave Review', url: '/faculty/leave-review', icon: Calendar }
            ]
          });
        }

        // Hostel Warden modules
        if (hasRole('hostel_warden')) {
          facultyGroups.push({
            group: 'Hostel Management',
            items: [
              { title: 'Room Management', url: '/warden/rooms', icon: MapPin },
              { title: 'Room Requests', url: '/warden/requests', icon: FileCheck },
              { title: 'Maintenance Issues', url: '/warden/issues', icon: Settings }
            ]
          });
        }

        // HOD modules
        if (hasRole('hod')) {
          facultyGroups.push({
            group: 'Department (HOD)',
            items: [
              { title: 'Faculty Management', url: '/hod/faculty', icon: Users },
              { title: 'Course Management', url: '/hod/courses', icon: BookOpen },
              { title: 'Student Overview', url: '/hod/students', icon: GraduationCap },
              { title: 'Leave Approvals', url: '/hod/leave-approvals', icon: Calendar },
              { title: 'Grievances', url: '/hod/grievances', icon: MessageSquare },
              { title: 'Reports', url: '/hod/reports', icon: BarChart3 }
            ]
          });
        }

        // Dean modules
        if (hasRole('dean')) {
          facultyGroups.push({
            group: 'Institution (Dean)',
            items: [
              { title: 'Final Leave Approvals', url: '/dean/leave-approvals', icon: Shield },
              { title: 'Department Analytics', url: '/dean/analytics', icon: BarChart3 },
              { title: 'Cross-Dept Reports', url: '/dean/reports', icon: ScrollText }
            ]
          });
        }

        return [...commonItems, ...facultyGroups];

      case 'student':
        return [
          ...commonItems,
          {
            group: 'Academic',
            items: [
              { title: 'My Courses', url: '/student/courses', icon: BookOpen },
              { title: 'Course Registration', url: '/student/registration', icon: Award },
              { title: 'Transcript', url: '/student/transcript', icon: GraduationCap }
            ]
          },
          {
            group: 'Examinations',
            items: [
              { title: 'Exam Registration', url: '/student/exam-registration', icon: FileCheck },
              { title: 'Hall Ticket', url: '/student/hall-ticket', icon: FileText }
            ]
          },
          {
            group: 'Services',
            items: [
              { title: 'Leave Requests', url: '/student/leave', icon: Calendar },
              { title: 'Grievances', url: '/student/grievances', icon: FileText },
              { title: 'Fee Payment', url: '/student/fees', icon: CreditCard },
              { title: 'Hostel Requests', url: '/student/hostel-requests', icon: MapPin },
              { title: 'Mess', url: '/student/mess', icon: Utensils }
            ]
          }
        ];

      case 'hostel_warden':
        return [
          ...commonItems,
          {
            group: 'Hostel Management',
            items: [
              { title: 'Room Management', url: '/warden/rooms', icon: MapPin },
              { title: 'Room Requests', url: '/warden/requests', icon: FileCheck },
              { title: 'Maintenance Issues', url: '/warden/issues', icon: Settings }
            ]
          }
        ];

      case 'attender':
        return [
          ...commonItems,
          {
            group: 'Maintenance',
            items: [
              { title: 'My Issues', url: '/attender/issues', icon: Settings }
            ]
          }
        ];

      case 'hod':
        return [
          ...commonItems,
          {
            group: 'Department',
            items: [
              { title: 'Faculty Management', url: '/hod/faculty', icon: Users },
              { title: 'Course Management', url: '/hod/courses', icon: BookOpen },
              { title: 'Student Overview', url: '/hod/students', icon: GraduationCap }
            ]
          },
          {
            group: 'Approvals',
            items: [
              { title: 'Course Approvals', url: '/hod/approvals', icon: FileCheck },
              { title: 'Leave Approvals', url: '/hod/leave-approvals', icon: Calendar },
              { title: 'Grievances', url: '/hod/grievances', icon: MessageSquare },
              { title: 'Reports', url: '/hod/reports', icon: BarChart3 }
            ]
          }
        ];

      case 'dean':
        return [
          ...commonItems,
          {
            group: 'Institution',
            items: [
              { title: 'Faculty Management', url: '/hod/faculty', icon: Users },
              { title: 'Course Management', url: '/hod/courses', icon: BookOpen },
              { title: 'Student Overview', url: '/hod/students', icon: GraduationCap }
            ]
          },
          {
            group: 'Approvals',
            items: [
              { title: 'Course Approvals', url: '/hod/approvals', icon: FileCheck },
              { title: 'Leave Approvals', url: '/dean/leave-approvals', icon: Calendar },
              { title: 'Grievances', url: '/hod/grievances', icon: MessageSquare },
              { title: 'Reports', url: '/hod/reports', icon: BarChart3 }
            ]
          }
        ];

      default:
        return commonItems;
    }
  };

  const navigationItems = getNavigationItems();

  const getNavClassName = ({ isActive }: { isActive: boolean }) =>
    isActive ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'hover:bg-sidebar-accent/50';

  return (
    <Sidebar className={collapsed ? 'w-14' : 'w-64'} collapsible="icon">
      <SidebarContent>
        {/* Logo/Brand */}
        <div className="p-4 border-b border-sidebar-border">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center shadow-glow">
              <GraduationCap className="w-5 h-5 text-primary-foreground" />
            </div>
            {!collapsed && (
              <div>
                <h2 className="text-lg font-semibold text-sidebar-foreground">IIIT Raichur ERP</h2>
                <p className="text-xs text-sidebar-foreground/60 uppercase tracking-wide">ERP System</p>
              </div>
            )}
          </div>
        </div>

        {/* Navigation */}
        {navigationItems.map((section, index) => {
          if ('group' in section) {
            return (
              <SidebarGroup key={section.group}>
                {!collapsed && <SidebarGroupLabel>{section.group}</SidebarGroupLabel>}
                <SidebarGroupContent>
                  <SidebarMenu>
                    {section.items.map((item) => (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton asChild>
                          <NavLink
                            to={item.url}
                            className={getNavClassName}
                          >
                            <item.icon className="w-4 h-4" />
                            {!collapsed && <span>{item.title}</span>}
                          </NavLink>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            );
          } else {
            return (
              <SidebarGroup key={index}>
                <SidebarGroupContent>
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton asChild>
                        <NavLink
                          to={section.url}
                          className={getNavClassName}
                        >
                          <section.icon className="w-4 h-4" />
                          {!collapsed && <span>{section.title}</span>}
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            );
          }
        })}
      </SidebarContent>
    </Sidebar>
  );
}