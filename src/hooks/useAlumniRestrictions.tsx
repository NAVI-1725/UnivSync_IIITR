import { useAuth } from '@/contexts/AuthContext';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/hooks/use-toast';

interface AlumniData {
  is_alumni: boolean;
  graduation_year: number | null;
  academic_status: string;
  joining_year: number | null;
  current_year: number;
}

export const useAlumniRestrictions = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [alumniData, setAlumniData] = useState<AlumniData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userProfile && userProfile.role === 'student') {
      const isAlumni = userProfile.is_alumni || false;
      const graduationYear = userProfile.graduation_year || null;
      const academicStatus = userProfile.academic_status || 'active';
      const joiningYear = userProfile.joining_year;
      
      // Calculate current year
      const currentYear = new Date().getFullYear() - (joiningYear || 2025) + 1;
      
      setAlumniData({
        is_alumni: isAlumni,
        graduation_year: graduationYear,
        academic_status: academicStatus,
        joining_year: joiningYear,
        current_year: currentYear
      });
    }
    setLoading(false);
  }, [userProfile]);

  const checkAlumniAccess = (allowedForAlumni: boolean = false) => {
    if (!alumniData) return true;
    
    if (alumniData.is_alumni && !allowedForAlumni) {
      toast({
        title: "Access Restricted",
        description: "This feature is not available for alumni. You can only access transcripts and certificates.",
        variant: "destructive",
      });
      return false;
    }
    return true;
  };

  const redirectIfAlumni = (allowedForAlumni: boolean = false) => {
    if (!checkAlumniAccess(allowedForAlumni)) {
      navigate('/student/transcript');
      return false;
    }
    return true;
  };

  const getAlumniStatus = () => {
    if (!alumniData) return null;
    
    if (alumniData.is_alumni) {
      return {
        status: 'alumni',
        badge: '🎓 Alumni',
        description: `Graduated in ${alumniData.graduation_year || 'N/A'}`,
        variant: 'default' as const
      };
    }
    
    if (alumniData.current_year > 4) {
      return {
        status: 'should_graduate',
        badge: '⚠️ Should Graduate',
        description: `Year ${alumniData.current_year} - Contact Admin`,
        variant: 'destructive' as const
      };
    }
    
    return {
      status: 'active',
      badge: `📚 Year ${alumniData.current_year}`,
      description: `Joined in ${alumniData.joining_year}`,
      variant: 'secondary' as const
    };
  };

  const getRestrictedModules = () => {
    if (!alumniData?.is_alumni) return [];
    
    return [
      'course-registration',
      'leave-requests',
      'exam-registration',
      'hostel-management',
      'fee-management',
      'grievances',
      'mess-management'
    ];
  };

  const getAllowedModules = () => {
    if (!alumniData?.is_alumni) return null;
    
    return [
      'transcript',
      'grades',
      'hall-ticket',
      'profile',
      'notifications'
    ];
  };

  return {
    alumniData,
    loading,
    isAlumni: alumniData?.is_alumni || false,
    academicStatus: alumniData?.academic_status || 'active',
    checkAlumniAccess,
    redirectIfAlumni,
    getAlumniStatus,
    getRestrictedModules,
    getAllowedModules
  };
};