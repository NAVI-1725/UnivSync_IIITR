import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { BookOpen, Users, FileCheck, Calendar, ClipboardList, MessageSquare, BarChart3, Settings, Shield, MapPin, GraduationCap, Building, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useFacultyRoles } from '@/hooks/useFacultyRoles';
import { useAuth } from '@/contexts/AuthContext';
import { useYearLogic } from '@/hooks/useYearLogic';

const FacultyDashboard = () => {
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const { roles, responsibilities, loading, hasRole, getRoleColor, getRoleDisplayName } = useFacultyRoles();
  const { getStudentYearDisplay } = useYearLogic();

  // Define all possible modules with role requirements
  const allModules = [
    // Basic Faculty modules
    {
      title: 'My Courses',
      description: 'Courses you are teaching',
      icon: BookOpen,
      path: '/faculty/courses',
      stats: '4 Active',
      requiredRoles: ['faculty'],
      variant: 'blue'
    },
    {
      title: 'Attendance',
      description: 'Mark and track attendance',
      icon: ClipboardList,
      path: '/faculty/attendance',
      stats: 'Today',
      requiredRoles: ['faculty'],
      variant: 'red'
    },
    {
      title: 'My Leave Requests',
      description: 'Manage your leave applications',
      icon: Calendar,
      path: '/faculty/my-leave',
      stats: '2 Active',
      requiredRoles: ['faculty'],
      variant: 'green'
    },
    // Faculty Advisor modules
    {
      title: 'FA Dashboard',
      description: 'Faculty advisor responsibilities',
      icon: GraduationCap,
      path: '/faculty/advisor-dashboard',
      stats: 'Batch 2023',
      requiredRoles: ['faculty'], // Using faculty as proxy for FA
      variant: 'orange'
    },
    {
      title: 'Course Registration Approval',
      description: 'Approve student registrations',
      icon: FileCheck,
      path: '/faculty/approvals',
      stats: '12 Pending',
      requiredRoles: ['faculty'],
      variant: 'purple'
    },
    {
      title: 'Credit Limits',
      description: 'Set credit requirements',
      icon: BarChart3,
      path: '/faculty/credit-limits',
      stats: 'Configure',
      requiredRoles: ['faculty'],
      variant: 'indigo'
    },
    // Hostel Warden modules
    {
      title: 'Room Management',
      description: 'Manage hostel rooms',
      icon: MapPin,
      path: '/warden/rooms',
      stats: 'Block A',
      requiredRoles: ['hostel_warden'],
      variant: 'green'
    },
    {
      title: 'Room Requests',
      description: 'Handle room applications',
      icon: Building,
      path: '/warden/requests',
      stats: '8 Pending',
      requiredRoles: ['hostel_warden'],
      variant: 'green'
    },
    {
      title: 'Maintenance Issues',
      description: 'Oversee facility maintenance',
      icon: Settings,
      path: '/warden/issues',
      stats: '3 Open',
      requiredRoles: ['hostel_warden'],
      variant: 'yellow'
    },
    // HOD modules
    {
      title: 'Department Faculty',
      description: 'Manage department faculty',
      icon: Users,
      path: '/hod/faculty',
      stats: '15 Faculty',
      requiredRoles: ['hod'],
      variant: 'purple'
    },
    {
      title: 'Department Courses',
      description: 'Department course management',
      icon: BookOpen,
      path: '/hod/courses',
      stats: '25 Courses',
      requiredRoles: ['hod'],
      variant: 'purple'
    },
    {
      title: 'Department Leave Approvals',
      description: 'Approve departmental leaves',
      icon: Calendar,
      path: '/hod/leave-approvals',
      stats: '7 Pending',
      requiredRoles: ['hod'],
      variant: 'orange'
    },
    {
      title: 'Department Grievances',
      description: 'Handle department grievances',
      icon: MessageSquare,
      path: '/hod/grievances',
      stats: '4 Active',
      requiredRoles: ['hod'],
      variant: 'red'
    },
    // Dean modules
    {
      title: 'Final Leave Approvals',
      description: 'Institution-level approvals',
      icon: Shield,
      path: '/dean/leave-approvals',
      stats: '3 Critical',
      requiredRoles: ['dean'],
      variant: 'indigo'
    },
    {
      title: 'Department Analytics',
      description: 'Cross-department insights',
      icon: BarChart3,
      path: '/dean/analytics',
      stats: 'Reports',
      requiredRoles: ['dean'],
      variant: 'indigo'
    }
  ];

  // Filter modules based on user roles
  const availableModules = allModules.filter(module => 
    module.requiredRoles.some(role => hasRole(role))
  );

  // Generate quick actions based on roles
  const getQuickActions = () => {
    const actions = [];
    if (hasRole('faculty')) {
      actions.push({ label: 'Mark Attendance', path: '/faculty/attendance' });
      actions.push({ label: 'Update Grades', path: '/faculty/grades' });
    }
    if (hasRole('faculty')) { // FA proxy
      actions.push({ label: 'Review Approvals', path: '/faculty/approvals' });
    }
    if (hasRole('hostel_warden')) {
      actions.push({ label: 'Check Room Requests', path: '/warden/requests' });
    }
    if (hasRole('hod')) {
      actions.push({ label: 'Department Reports', path: '/hod/reports' });
    }
    return actions;
  };

  const getVariantClasses = (variant: string) => {
    const variants = {
      blue: { color: 'text-primary', bg: 'bg-primary/10' },
      red: { color: 'text-destructive', bg: 'bg-destructive/10' },
      green: { color: 'text-success', bg: 'bg-success/10' },
      orange: { color: 'text-warning', bg: 'bg-warning/10' },
      purple: { color: 'text-primary', bg: 'bg-primary/10' },
      indigo: { color: 'text-info', bg: 'bg-info/10' },
      yellow: { color: 'text-warning', bg: 'bg-warning/10' }
    };
    return variants[variant as keyof typeof variants] || variants.blue;
  };

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-2">Faculty Dashboard</h1>
        <div className="flex items-center gap-2 mb-2">
          <p className="text-muted-foreground">
            Welcome back, {userProfile?.full_name || 'Faculty Member'}
          </p>
          {userProfile?.branch && userProfile?.joining_year && (
            <Badge variant="outline" className="text-sm">
              {getStudentYearDisplay(userProfile.joining_year, userProfile.branch)}
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          Manage your academic responsibilities across your assigned roles
        </p>
      </div>

      {/* Role Summary - Enhanced with visibility indicators */}
      <Card className="bg-gradient-card border-l-4 border-l-primary">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            My Roles & Responsibilities
            {roles.length > 0 && (
              <Badge variant="secondary" className="ml-2">
                {roles.length} Active Role{roles.length > 1 ? 's' : ''}
              </Badge>
            )}
          </CardTitle>
          <CardDescription>Your current positions and duties across the institution</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Role Badges with enhanced information */}
          <div className="space-y-3">
            <h4 className="font-medium text-sm text-muted-foreground">Active Roles:</h4>
            <div className="flex flex-wrap gap-2">
              {roles.length > 0 ? roles.map((role) => (
                <Badge 
                  key={role} 
                  variant="secondary"
                  className="text-sm px-3 py-1 bg-primary/10 text-primary border border-primary/20"
                >
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  {getRoleDisplayName(role)}
                </Badge>
              )) : (
                <Badge variant="outline" className="text-sm px-3 py-1">
                  <AlertCircle className="h-3 w-3 mr-1" />
                  No additional roles assigned
                </Badge>
              )}
            </div>
          </div>

          {/* Enhanced Responsibilities with context */}
          {responsibilities?.responsibilities && responsibilities.responsibilities.length > 0 ? (
            <div className="space-y-3">
              <h4 className="font-medium text-sm text-muted-foreground">Current Responsibilities:</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {responsibilities.responsibilities.slice(0, 6).map((resp, index) => (
                  <div key={index} className="flex items-start gap-2 text-sm bg-muted/30 rounded-lg p-3">
                    <div className="w-1.5 h-1.5 bg-primary rounded-full mt-2 flex-shrink-0"></div>
                    <span className="text-foreground">{resp}</span>
                  </div>
                ))}
              </div>
              {responsibilities.responsibilities.length > 6 && (
                <p className="text-xs text-muted-foreground italic">
                  +{responsibilities.responsibilities.length - 6} more responsibilities...
                </p>
              )}
            </div>
          ) : (
            <div className="text-sm text-muted-foreground italic p-3 bg-muted/20 rounded-lg">
              <AlertCircle className="h-4 w-4 inline mr-2" />
              No specific role responsibilities defined. Contact admin for role assignments.
            </div>
          )}

          {/* Context Information */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-border/50">
            {responsibilities?.department && (
              <div className="text-center p-3 bg-primary/5 rounded-lg">
                <p className="text-xs text-muted-foreground">Department</p>
                <p className="font-medium text-sm">{responsibilities.department}</p>
              </div>
            )}
            {responsibilities?.hostelBlock && (
              <div className="text-center p-3 bg-success/5 rounded-lg">
                <p className="text-xs text-muted-foreground">Hostel Block</p>
                <p className="font-medium text-sm">{responsibilities.hostelBlock}</p>
              </div>
            )}
            {responsibilities?.batchYear && (
              <div className="text-center p-3 bg-info/5 rounded-lg">
                <p className="text-xs text-muted-foreground">Advisor Batch</p>
                <p className="font-medium text-sm">{responsibilities.batchYear}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Common tasks based on your roles</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {getQuickActions().map((action, index) => (
              <Button 
                key={index}
                variant="outline" 
                size="sm" 
                onClick={() => navigate(action.path)}
              >
                {action.label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Available Modules */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {availableModules.map((module) => {
          const IconComponent = module.icon;
          const { color, bg } = getVariantClasses(module.variant);
          
          return (
            <Card
              key={module.title}
              className="hover:shadow-lg transition-all duration-200 cursor-pointer group"
              onClick={() => navigate(module.path)}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className={`p-2 rounded-lg ${bg}`}>
                    <IconComponent className={`h-6 w-6 ${color}`} />
                  </div>
                  <span className="text-sm text-muted-foreground">{module.stats}</span>
                </div>
                <CardTitle className="text-lg group-hover:text-primary transition-colors">
                  {module.title}
                </CardTitle>
                <CardDescription className="text-sm">
                  {module.description}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start p-0 h-auto text-primary hover:text-primary-foreground hover:bg-primary"
                >
                  Access Module →
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Role-Based Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mt-8">
        {hasRole('faculty') && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Courses</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">4</div>
              <p className="text-xs text-muted-foreground">This academic year</p>
            </CardContent>
          </Card>
        )}
        
        {hasRole('faculty') && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Students</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">156</div>
              <p className="text-xs text-muted-foreground">Across courses</p>
            </CardContent>
          </Card>
        )}
        
        {hasRole('hostel_warden') && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Rooms Managed</CardTitle>
              <MapPin className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">48</div>
              <p className="text-xs text-muted-foreground">{responsibilities?.hostelBlock || 'Block A'}</p>
            </CardContent>
          </Card>
        )}
        
        {hasRole('hod') && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Department Faculty</CardTitle>
              <Shield className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">15</div>
              <p className="text-xs text-muted-foreground">{responsibilities?.department || 'Computer Science'}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default FacultyDashboard;