import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export const useYearLogic = () => {
  const [currentAcademicYear, setCurrentAcademicYear] = useState<number>(2025);

  useEffect(() => {
    fetchCurrentAcademicYear();
  }, []);

  const fetchCurrentAcademicYear = async () => {
    try {
      const { data, error } = await supabase
        .from('system_settings')
        .select('value')
        .eq('key', 'current_academic_year')
        .single();
      
      if (error) throw error;
      setCurrentAcademicYear(parseInt(data.value.toString()));
    } catch (error) {
      console.error('Error fetching current academic year:', error);
      // Default to 2025 if error
      setCurrentAcademicYear(2025);
    }
  };

  const getStudentCurrentYear = (joiningYear: number, currentYear?: number): number => {
    const academicYear = currentYear || currentAcademicYear;
    return Math.max(1, Math.min(4, academicYear - joiningYear + 1));
  };

  const getStudentYearDisplay = (joiningYear: number, branch: string, currentYear?: number): string => {
    const year = getStudentCurrentYear(joiningYear, currentYear);
    const yearSuffix = year === 1 ? '1st Year' : 
                     year === 2 ? '2nd Year' : 
                     year === 3 ? '3rd Year' : 
                     year === 4 ? '4th Year' : 
                     `${year}th Year`;
    
    return `${yearSuffix} - ${branch.toUpperCase()}`;
  };

  const getYearBatch = (joiningYear: number, branch: string): string => {
    return `${branch.toUpperCase()}-${joiningYear}`;
  };

  const isCurrentYear = (joiningYear: number, targetYear: number): boolean => {
    const currentYear = getStudentCurrentYear(joiningYear);
    return currentYear === targetYear;
  };

  return {
    currentAcademicYear,
    getStudentCurrentYear,
    getStudentYearDisplay,
    getYearBatch,
    isCurrentYear,
    setCurrentAcademicYear
  };
};