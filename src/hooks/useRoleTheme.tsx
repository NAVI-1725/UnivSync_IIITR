import { useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';

export const useRoleTheme = () => {
  const { userProfile } = useAuth();

  useEffect(() => {
    if (userProfile?.role) {
      // Remove existing role classes
      const body = document.body;
      body.className = body.className.replace(/role-\w+/g, '');
      
      // Add current role class with theme colors
      body.classList.add(`role-${userProfile.role}`);
      
      // Apply role-specific CSS variables for theme colors
      const root = document.documentElement;
      
      switch (userProfile.role) {
        case 'admin':
        case 'sub_admin':
          // Gold theme for admin roles
          root.style.setProperty('--role-primary', '217 119 6'); // Amber
          root.style.setProperty('--role-accent', '251 191 36'); // Light amber
          break;
        case 'hostel_warden':
          // Green theme for warden roles
          root.style.setProperty('--role-primary', '34 197 94'); // Green
          root.style.setProperty('--role-accent', '134 239 172'); // Light green
          break;
        case 'attender':
          // Orange theme for attender
          root.style.setProperty('--role-primary', '234 88 12'); // Orange
          root.style.setProperty('--role-accent', '251 146 60'); // Light orange
          break;
        case 'student':
          // Green theme for students
          root.style.setProperty('--role-primary', '34 197 94'); // Green
          root.style.setProperty('--role-accent', '134 239 172'); // Light green
          break;
        case 'faculty':
        case 'hod':
        case 'dean':
          // Blue theme for faculty
          root.style.setProperty('--role-primary', '37 99 235'); // Blue
          root.style.setProperty('--role-accent', '147 197 253'); // Light blue
          break;
        default:
          // Default theme
          root.style.setProperty('--role-primary', '99 102 241'); // Indigo
          root.style.setProperty('--role-accent', '165 180 252'); // Light indigo
      }
    }
  }, [userProfile?.role]);

  const getRoleColor = () => {
    switch (userProfile?.role) {
      case 'admin':
      case 'sub_admin':
        return 'gold';
      case 'hostel_warden':
        return 'green';
      case 'attender':
        return 'orange';
      case 'student':
        return 'green';
      case 'faculty':
      case 'hod':
      case 'dean':
        return 'blue';
      default:
        return 'indigo';
    }
  };

  return {
    role: userProfile?.role || 'student',
    roleColor: getRoleColor()
  };
};