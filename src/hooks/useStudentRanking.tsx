import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface StudentRank {
  student_id: string;
  full_name: string;
  user_id_custom: string;
  branch: string;
  year: number;
  cgpa: number;
  total_credits: number;
  rank_in_branch: number;
  rank_in_batch: number;
  rank_in_year: number;
  total_students_branch: number;
  total_students_batch: number;
  total_students_year: number;
}

export const useStudentRanking = () => {
  const { user, userProfile } = useAuth();
  const [myRanking, setMyRanking] = useState<StudentRank | null>(null);
  const [topPerformers, setTopPerformers] = useState<StudentRank[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculateCGPA = async (studentId: string) => {
    const { data: grades, error } = await supabase
      .from('grades')
      .select(`
        grade_numeric,
        courses!inner(credits)
      `)
      .eq('student_id', studentId)
      .eq('is_final', true);

    if (error || !grades) return { cgpa: 0, totalCredits: 0 };

    let totalGradePoints = 0;
    let totalCredits = 0;

    grades.forEach(grade => {
      const credits = grade.courses?.credits || 0;
      totalGradePoints += grade.grade_numeric * credits;
      totalCredits += credits;
    });

    const cgpa = totalCredits > 0 ? totalGradePoints / totalCredits : 0;
    return { cgpa: Math.round(cgpa * 100) / 100, totalCredits };
  };

  const fetchStudentRankings = async () => {
    if (!user || !userProfile) return;

    setLoading(true);
    setError(null);

    try {
      // Get all students with basic info
      const { data: students, error: studentsError } = await supabase
        .from('profiles')
        .select('id, full_name, user_id_custom, branch, year')
        .eq('role', 'student')
        .eq('is_active', true);

      if (studentsError) throw studentsError;

      // Calculate CGPA for each student
      const studentRankings: StudentRank[] = [];
      
      for (const student of students || []) {
        const { cgpa, totalCredits } = await calculateCGPA(student.id);
        
        studentRankings.push({
          student_id: student.id,
          full_name: student.full_name,
          user_id_custom: student.user_id_custom,
          branch: student.branch,
          year: student.year,
          cgpa,
          total_credits: totalCredits,
          rank_in_branch: 0,
          rank_in_batch: 0,
          rank_in_year: 0,
          total_students_branch: 0,
          total_students_batch: 0,
          total_students_year: 0,
        });
      }

      // Sort by CGPA (descending)
      studentRankings.sort((a, b) => b.cgpa - a.cgpa);

      // Calculate ranks
      const currentStudentBranch = userProfile.branch;
      const currentStudentYear = userProfile.year;

      // Branch rankings
      const branchStudents = studentRankings.filter(s => s.branch === currentStudentBranch);
      branchStudents.forEach((student, index) => {
        const studentIndex = studentRankings.findIndex(s => s.student_id === student.student_id);
        studentRankings[studentIndex].rank_in_branch = index + 1;
        studentRankings[studentIndex].total_students_branch = branchStudents.length;
      });

      // Batch rankings (branch + year)
      const batchStudents = studentRankings.filter(s => 
        s.branch === currentStudentBranch && s.year === currentStudentYear
      );
      batchStudents.forEach((student, index) => {
        const studentIndex = studentRankings.findIndex(s => s.student_id === student.student_id);
        studentRankings[studentIndex].rank_in_batch = index + 1;
        studentRankings[studentIndex].total_students_batch = batchStudents.length;
      });

      // Year rankings
      const yearStudents = studentRankings.filter(s => s.year === currentStudentYear);
      yearStudents.forEach((student, index) => {
        const studentIndex = studentRankings.findIndex(s => s.student_id === student.student_id);
        studentRankings[studentIndex].rank_in_year = index + 1;
        studentRankings[studentIndex].total_students_year = yearStudents.length;
      });

      // Find current student's ranking
      const myRank = studentRankings.find(s => s.student_id === user.id);
      setMyRanking(myRank || null);

      // Set top 10 performers
      setTopPerformers(studentRankings.slice(0, 10));

    } catch (err) {
      console.error('Error fetching rankings:', err);
      setError('Failed to fetch student rankings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && userProfile?.role === 'student') {
      fetchStudentRankings();
    }
  }, [user, userProfile]);

  return {
    myRanking,
    topPerformers,
    loading,
    error,
    refetch: fetchStudentRankings
  };
};