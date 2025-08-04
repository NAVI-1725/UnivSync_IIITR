import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  BookOpen, 
  Calendar, 
  FileText, 
  CreditCard, 
  MapPin, 
  Utensils, 
  Award, 
  Clock, 
  Trophy, 
  TrendingUp, 
  GraduationCap,
  Shield,
  AlertTriangle
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStudentRanking } from '@/hooks/useStudentRanking';
import { useAuth } from '@/contexts/AuthContext';
import { useYearLogic } from '@/hooks/useYearLogic';
import { useAlumniRestrictions } from '@/hooks/useAlumniRestrictions';

const StudentDashboard = () => {
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const { myRanking, loading: rankingLoading } = useStudentRanking();
  const { getStudentYearDisplay, getStudentCurrentYear } = useYearLogic();
  const { 
    isAlumni, 
    getAlumniStatus, 
    checkAlumniAccess, 
    getRestrictedModules,
    getAllowedModules
  } = useAlumniRestrictions();

  const handleModuleClick = (path: string, requiresActiveStatus: boolean = false) => {
    if (requiresActiveStatus && !checkAlumniAccess()) {
      return;
    }
    navigate(path);
  };

  const alumniStatus = getAlumniStatus();
  const restrictedModules = getRestrictedModules();
  const allowedModules = getAllowedModules();

  const studentModules = [
    {
      title: 'My Courses',
      description: 'View enrolled courses and grades',
      icon: BookOpen,
      color: 'text-primary',
      bgColor: 'bg-primary/10',
      path: '/student/courses',
      stats: '6 Enrolled',
      restricted: false
    },
    {
      title: 'Course Registration',
      description: 'Register for new courses',
      icon: Award,
      color: 'text-success',
      bgColor: 'bg-success/10',
      path: '/student/registration',
      stats: isAlumni ? 'Restricted' : 'Open',
      restricted: restrictedModules.includes('course-registration')
    },
    {
      title: 'Leave Requests',
      description: 'Apply for leave and track status',
      icon: Calendar,
      color: 'text-info',
      bgColor: 'bg-info/10',
      path: '/student/leave',
      stats: isAlumni ? 'Restricted' : '2 Pending',
      restricted: restrictedModules.includes('leave-requests')
    },
    {
      title: 'Grievances',
      description: 'Submit and track grievances',
      icon: FileText,
      color: 'text-destructive',
      bgColor: 'bg-destructive/10',
      path: '/student/grievances',
      stats: isAlumni ? 'Restricted' : '1 Open',
      restricted: restrictedModules.includes('grievances')
    },
    {
      title: 'Fee Payment',
      description: 'View and pay academic fees',
      icon: CreditCard,
      color: 'text-warning',
      bgColor: 'bg-warning/10',
      path: '/student/fees',
      stats: isAlumni ? 'Restricted' : '₹45,000 Due',
      restricted: restrictedModules.includes('fee-management')
    },
    {
      title: 'Transcript',
      description: 'Download official transcripts',
      icon: Award,
      color: 'text-primary',
      bgColor: 'bg-accent',
      path: '/student/transcript',
      stats: 'Available',
      restricted: false
    },
    {
      title: 'Hostel',
      description: 'Hostel allocation and services',
      icon: MapPin,
      color: 'text-primary',
      bgColor: 'bg-primary/10',
      path: '/student/hostel',
      stats: isAlumni ? 'Restricted' : 'Room 201',
      restricted: restrictedModules.includes('hostel-management')
    },
    {
      title: 'Mess',
      description: 'Mess menu and attendance',
      icon: Utensils,
      color: 'text-warning',
      bgColor: 'bg-warning/10',
      path: '/student/mess',
      stats: isAlumni ? 'Restricted' : 'Active',
      restricted: restrictedModules.includes('mess-management')
    }
  ];

  return (
    <div className="space-y-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-2">Student Dashboard</h1>
        <div className="flex items-center gap-2 mb-2">
          <p className="text-muted-foreground">
            Welcome back, {userProfile?.full_name || 'Student'}
          </p>
          {userProfile?.branch && userProfile?.joining_year && !isAlumni && (
            <Badge variant="outline" className="text-sm">
              {getStudentYearDisplay(userProfile.joining_year, userProfile.branch)}
            </Badge>
          )}
          {alumniStatus && (
            <Badge variant={alumniStatus.variant} className="text-sm">
              {alumniStatus.badge}
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {isAlumni ? 'Alumni Portal - Limited Access' : 'Access your academic information and services'}
        </p>
        {alumniStatus && alumniStatus.description && (
          <p className="text-sm text-muted-foreground mt-1">{alumniStatus.description}</p>
        )}
      </div>

      {/* Alumni Notice */}
      {isAlumni && (
        <Card className="border-orange-200 bg-gradient-to-r from-orange-50 to-yellow-50 border-l-4 border-l-orange-500">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-orange-600" />
              Alumni Access Mode
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-start space-x-3">
              <Shield className="w-5 h-5 text-orange-600 mt-1 flex-shrink-0" />
              <div>
                <p className="text-sm text-orange-800 mb-2">
                  Congratulations on completing your academic journey! Your account now has alumni privileges.
                </p>
                <div className="space-y-1 text-sm text-orange-700">
                  <p>✅ <strong>Available:</strong> Transcripts, Certificates, Grade Records</p>
                  <p>❌ <strong>Restricted:</strong> Course Registration, Leave Requests, Fee Management, Hostel Services</p>
                </div>
                <p className="text-xs text-orange-600 mt-2">
                  For any academic record inquiries, please contact the Academic Office.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Should Graduate Warning */}
      {alumniStatus?.status === 'should_graduate' && !isAlumni && (
        <Card className="border-red-200 bg-gradient-to-r from-red-50 to-pink-50 border-l-4 border-l-red-500">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              Graduation Pending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-start space-x-3">
              <Clock className="w-5 h-5 text-red-600 mt-1 flex-shrink-0" />
              <div>
                <p className="text-sm text-red-800 mb-2">
                  You have completed more than 4 years of study. Please contact the Academic Office to complete your graduation process.
                </p>
                <p className="text-xs text-red-600">
                  Some academic services may be restricted until graduation is processed.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Upcoming Events/Notifications - Hide for Alumni */}
      {!isAlumni && (
        <Card className="bg-gradient-card border-l-4 border-l-primary">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              Upcoming Events
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm">Mid-term Exams</span>
                <span className="text-sm text-muted-foreground">March 15-22</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm">Course Registration Deadline</span>
                <span className="text-sm text-muted-foreground">March 10</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm">Fee Payment Due</span>
                <span className="text-sm text-destructive">March 5</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Alumni-only notifications */}
      {isAlumni && (
        <Card className="bg-gradient-card border-l-4 border-l-primary">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-primary" />
              Alumni Services
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm">Alumni Meet 2024</span>
                <span className="text-sm text-muted-foreground">Dec 25, 2024</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm">Transcript Services</span>
                <span className="text-sm text-muted-foreground">Available 24/7</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm">Alumni Directory</span>
                <span className="text-sm text-success">Active</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {studentModules.map((module) => {
          const IconComponent = module.icon;
          const isRestricted = module.restricted;
          
          return (
            <Card
              key={module.title}
              className={`hover:shadow-lg transition-all duration-200 cursor-pointer group ${
                isRestricted ? 'opacity-50 cursor-not-allowed' : ''
              }`}
              onClick={() => handleModuleClick(module.path, isRestricted)}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className={`p-2 rounded-lg ${module.bgColor} ${isRestricted ? 'opacity-50' : ''}`}>
                    <IconComponent className={`h-6 w-6 ${module.color}`} />
                  </div>
                  <span className={`text-sm ${isRestricted ? 'text-red-500' : 'text-muted-foreground'}`}>
                    {module.stats}
                  </span>
                </div>
                <CardTitle className={`text-lg transition-colors ${
                  isRestricted ? 'text-muted-foreground' : 'group-hover:text-primary'
                }`}>
                  {module.title}
                </CardTitle>
                <CardDescription className="text-sm">
                  {isRestricted ? 'Alumni access restricted' : module.description}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  variant={isRestricted ? "secondary" : "ghost"}
                  size="sm"
                  className={`w-full justify-start p-0 h-auto ${
                    isRestricted 
                      ? 'text-muted-foreground cursor-not-allowed' 
                      : 'text-primary hover:text-primary-foreground hover:bg-primary'
                  }`}
                  disabled={isRestricted}
                >
                  {isRestricted ? 'Restricted' : 'Access Module →'}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Academic Summary with Rankings - Hide for Alumni */}
      {!isAlumni && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mt-8">
          <Card className="glass-card border-l-4 border-l-primary">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Current CGPA</CardTitle>
              <Award className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">
                {myRanking?.cgpa || '8.45'}
              </div>
              <p className="text-xs text-muted-foreground">Current Year</p>
            </CardContent>
          </Card>
          
          <Card className="glass-card border-l-4 border-l-success">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Credits Completed</CardTitle>
              <BookOpen className="h-4 w-4 text-success" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">
                {myRanking?.total_credits || 145}/180
              </div>
              <p className="text-xs text-muted-foreground">35 credits remaining</p>
            </CardContent>
          </Card>
          
          <Card className="glass-card border-l-4 border-l-info">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Branch Rank</CardTitle>
              <Trophy className="h-4 w-4 text-info" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-info">
                {myRanking ? `#${myRanking.rank_in_branch}` : '#12'}
              </div>
              <p className="text-xs text-muted-foreground">
                of {myRanking?.total_students_branch || 120} students
              </p>
              <Badge variant="secondary" className="mt-1">
                <TrendingUp className="h-3 w-3 mr-1" />
                {myRanking?.branch || 'CSE'}
              </Badge>
            </CardContent>
          </Card>
          
          <Card className="glass-card border-l-4 border-l-warning">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Batch Rank</CardTitle>
              <Calendar className="h-4 w-4 text-warning" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-warning">
                {myRanking ? `#${myRanking.rank_in_batch}` : '#8'}
              </div>
              <p className="text-xs text-muted-foreground">
                of {myRanking?.total_students_batch || 60} in batch
              </p>
              <Badge variant="outline" className="mt-1">
                {userProfile?.branch && userProfile?.joining_year 
                  ? getStudentYearDisplay(userProfile.joining_year, userProfile.branch)
                  : `Year ${myRanking?.year || 3}`
                }
              </Badge>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Alumni Academic Summary */}
      {isAlumni && (
        <Card className="glass-card border border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-primary" />
              Academic Achievement Summary
            </CardTitle>
            <CardDescription>
              Your final academic record from graduation
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center p-4 rounded-lg bg-primary/5 border border-primary/10">
                <div className="text-3xl font-bold text-primary">{myRanking?.cgpa || '8.45'}</div>
                <div className="text-sm text-muted-foreground">Final CGPA</div>
                <div className="text-xs text-muted-foreground mt-1">
                  {userProfile?.graduation_year ? `Graduated ${userProfile.graduation_year}` : 'Alumni'}
                </div>
              </div>
              <div className="text-center p-4 rounded-lg bg-success/5 border border-success/10">
                <div className="text-3xl font-bold text-success">180</div>
                <div className="text-sm text-muted-foreground">Credits Earned</div>
                <div className="text-xs text-muted-foreground mt-1">
                  Complete Program
                </div>
              </div>
              <div className="text-center p-4 rounded-lg bg-info/5 border border-info/10">
                <div className="text-3xl font-bold text-info">
                  {userProfile?.branch?.toUpperCase() || 'CSE'}
                </div>
                <div className="text-sm text-muted-foreground">Specialization</div>
                <div className="text-xs text-muted-foreground mt-1">
                  Bachelor's Degree
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Ranking Details Card - Hide for Alumni */}
      {myRanking && !isAlumni && (
        <Card className="glass-card border border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-primary" />
              Your Academic Ranking
            </CardTitle>
            <CardDescription>
              Your position among peers based on CGPA performance
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center p-4 rounded-lg bg-primary/5 border border-primary/10">
                <div className="text-3xl font-bold text-primary">#{myRanking.rank_in_branch}</div>
                <div className="text-sm text-muted-foreground">Branch Rank</div>
                <div className="text-xs text-muted-foreground mt-1">
                  in {myRanking.branch.toUpperCase()}
                </div>
              </div>
              <div className="text-center p-4 rounded-lg bg-success/5 border border-success/10">
                <div className="text-3xl font-bold text-success">#{myRanking.rank_in_batch}</div>
                <div className="text-sm text-muted-foreground">Batch Rank</div>
                <div className="text-xs text-muted-foreground mt-1">
                  {userProfile?.branch && userProfile?.joining_year 
                    ? getStudentYearDisplay(userProfile.joining_year, userProfile.branch)
                    : `Year ${myRanking.year} - ${myRanking.branch.toUpperCase()}`
                  }
                </div>
              </div>
              <div className="text-center p-4 rounded-lg bg-info/5 border border-info/10">
                <div className="text-3xl font-bold text-info">#{myRanking.rank_in_year}</div>
                <div className="text-sm text-muted-foreground">Year Rank</div>
                <div className="text-xs text-muted-foreground mt-1">
                  Across all branches
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default StudentDashboard;