import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

export interface FacultyRoleData {
  role: string;
  department?: string;
  hostel_block?: string;
  batch_year?: string;
  designation?: string;
  is_active: boolean;
}

export interface FacultyResponsibilities {
  roles: string[];
  department?: string;
  hostelBlock?: string;
  batchYear?: string;
  responsibilities: string[];
}

export const useFacultyRoles = () => {
  const { user, userProfile } = useAuth();
  const [roles, setRoles] = useState<string[]>([]);
  const [roleData, setRoleData] = useState<FacultyRoleData[]>([]);
  const [responsibilities, setResponsibilities] = useState<FacultyResponsibilities | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user && userProfile?.role === 'faculty') {
      fetchFacultyRoles();
    } else {
      setLoading(false);
    }
  }, [user, userProfile]);

  const fetchFacultyRoles = async () => {
    try {
      setLoading(true);
      
      // Fetch all role assignments for this faculty
      const { data: roleAssignments, error } = await supabase
        .from('user_role_assignments')
        .select('*')
        .eq('user_id', user?.id)
        .eq('is_active', true);

      if (error) throw error;

      const assignedRoles = roleAssignments?.map(r => r.role) || [];
      
      // Create faculty role data with proper role information
      const facultyRoleData: FacultyRoleData[] = [];
      
      for (const assignment of roleAssignments || []) {
        const baseRole: FacultyRoleData = {
          role: assignment.role,
          department: undefined,
          hostel_block: undefined,
          batch_year: undefined,
          designation: undefined,
          is_active: assignment.is_active
        };
        
        // Get additional role details based on role type
        if (assignment.role === 'hod') {
          // For HoD, we could fetch department from profiles or separate table
          baseRole.department = 'Computer Science'; // Default for now
        } else if (assignment.role === 'hostel_warden') {
          // For hostel warden, we could fetch hostel block assignment
          baseRole.hostel_block = 'Block A'; // Default for now
        } else if (assignment.role === 'faculty') {
          // Check if this faculty is also a faculty advisor
          try {
            const { data: faAssignment } = await supabase
              .from('faculty_advisor_assignments')
              .select('branch, joining_year')
              .eq('faculty_id', user?.id)
              .eq('is_active', true)
              .maybeSingle();
            
            if (faAssignment) {
              baseRole.batch_year = faAssignment.joining_year?.toString();
              baseRole.department = faAssignment.branch;
            }
          } catch (error) {
            console.warn('Error fetching faculty advisor details:', error);
          }
        }
        
        facultyRoleData.push(baseRole);
      }

      setRoles(assignedRoles);
      setRoleData(facultyRoleData);
      
      // Generate responsibilities summary
      const resp = generateResponsibilities(facultyRoleData);
      setResponsibilities(resp);
    } catch (error) {
      console.error('Error fetching faculty roles:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateResponsibilities = (data: FacultyRoleData[]): FacultyResponsibilities => {
    const roles = data.map(d => d.role);
    const responsibilities: string[] = [];
    let department = '';
    let hostelBlock = '';
    let batchYear = '';

    data.forEach(roleData => {
      switch (roleData.role) {
        case 'faculty':
          responsibilities.push('Teaching assigned courses');
          responsibilities.push('Managing student attendance');
          responsibilities.push('Handling academic queries');
          
          // Check if this faculty is also a faculty advisor
          if (roleData.batch_year && roleData.department) {
            responsibilities.push(`Faculty Advisor for ${roleData.department} - Batch ${roleData.batch_year}`);
            responsibilities.push('Course registration approvals');
            responsibilities.push('Student academic guidance');
            batchYear = roleData.batch_year;
            department = roleData.department;
          }
          break;
        case 'hostel_warden':
          responsibilities.push(`Hostel Warden for Block ${roleData.hostel_block || 'assigned block'}`);
          responsibilities.push('Room allocation management');
          responsibilities.push('Maintenance issue oversight');
          hostelBlock = roleData.hostel_block || '';
          break;
        case 'hod':
          responsibilities.push(`Head of Department - ${roleData.department || 'assigned department'}`);
          responsibilities.push('Department-level leave approvals');
          responsibilities.push('Faculty and course management');
          responsibilities.push('Department grievance resolution');
          department = roleData.department || '';
          break;
        case 'dean':
          responsibilities.push('Institution-level decision making');
          responsibilities.push('Final leave approvals');
          responsibilities.push('Cross-department coordination');
          responsibilities.push('Strategic academic planning');
          break;
      }
    });

    return {
      roles,
      department,
      hostelBlock,
      batchYear,
      responsibilities: [...new Set(responsibilities)] // Remove duplicates
    };
  };

  const hasRole = (role: string): boolean => {
    return roles.includes(role);
  };

  const hasAnyRole = (checkRoles: string[]): boolean => {
    return checkRoles.some(role => roles.includes(role));
  };

  const getRoleColor = (role: string): string => {
    const colors: Record<string, string> = {
      'faculty': 'blue',
      'faculty_advisor': 'orange',
      'hostel_warden': 'green',
      'hod': 'purple',
      'dean': 'indigo'
    };
    return colors[role] || 'gray';
  };

  const getRoleDisplayName = (role: string): string => {
    const names: Record<string, string> = {
      'faculty': 'Faculty Advisor',
      'faculty_advisor': 'Faculty Advisor',
      'hostel_warden': 'Hostel Warden',
      'hod': 'Head of Department',
      'dean': 'Dean'
    };
    return names[role] || role;
  };

  return {
    roles,
    roleData,
    responsibilities,
    loading,
    hasRole,
    hasAnyRole,
    getRoleColor,
    getRoleDisplayName,
    refetchRoles: fetchFacultyRoles
  };
};