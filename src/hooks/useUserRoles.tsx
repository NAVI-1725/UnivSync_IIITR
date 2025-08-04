import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

export interface UserRole {
  id: string;
  role: string;
  assigned_at: string;
  is_active: boolean;
}

export interface UserRolePermissions {
  roles: string[];
  isFacultyAdvisor: boolean;
  isHostelWarden: boolean;
  isHoD: boolean;
  isDean: boolean;
  isAttender: boolean;
  isAccountant: boolean;
  isMessWarden: boolean;
  hasRole: (role: string) => boolean;
  hasAnyRole: (roles: string[]) => boolean;
}

export const useUserRoles = () => {
  const { user } = useAuth();
  const [userRoles, setUserRoles] = useState<UserRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [permissions, setPermissions] = useState<UserRolePermissions>({
    roles: [],
    isFacultyAdvisor: false,
    isHostelWarden: false,
    isHoD: false,
    isDean: false,
    isAttender: false,
    isAccountant: false,
    isMessWarden: false,
    hasRole: () => false,
    hasAnyRole: () => false,
  });

  useEffect(() => {
    if (user) {
      fetchUserRoles();
    } else {
      setUserRoles([]);
      setLoading(false);
    }
  }, [user]);

  const fetchUserRoles = async () => {
    try {
      setLoading(true);
      
      const { data, error } = await supabase
        .from('user_role_assignments')
        .select('*')
        .eq('user_id', user?.id)
        .eq('is_active', true);

      if (error) throw error;

      const roles = data || [];
      setUserRoles(roles);
      
      // Generate permissions object
      const roleNames = roles.map(r => r.role);
      
  const newPermissions: UserRolePermissions = {
    roles: roleNames,
    isFacultyAdvisor: false, // Will be determined by faculty_advisor_assignments table
    isHostelWarden: roleNames.includes('hostel_warden'),
    isHoD: roleNames.includes('hod'),
    isDean: roleNames.includes('dean'),
    isAttender: roleNames.includes('attender'),
    isAccountant: roleNames.includes('staff'),
    isMessWarden: roleNames.includes('mess_warden'),
    hasRole: (role: string) => roleNames.includes(role as any),
    hasAnyRole: (checkRoles: string[]) => checkRoles.some(role => roleNames.includes(role as any)),
  };

      // Check if user is a faculty advisor by querying faculty_advisor_assignments
      if (roleNames.includes('faculty')) {
        try {
          const { data: faAssignment } = await supabase
            .from('faculty_advisor_assignments')
            .select('id')
            .eq('faculty_id', user?.id)
            .eq('is_active', true)
            .maybeSingle();
          
          newPermissions.isFacultyAdvisor = !!faAssignment;
        } catch (error) {
          console.warn('Error checking faculty advisor status:', error);
        }
      }
      
      setPermissions(newPermissions);
    } catch (error) {
      console.error('Error fetching user roles:', error);
    } finally {
      setLoading(false);
    }
  };

  const refreshRoles = () => {
    if (user) {
      fetchUserRoles();
    }
  };

  return {
    userRoles,
    permissions,
    loading,
    refreshRoles
  };
};