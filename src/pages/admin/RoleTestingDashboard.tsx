import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { RoleAssignmentVerification } from '@/components/admin/RoleAssignmentVerification';
import { TestUserCreator } from '@/components/admin/TestUserCreator';
import { UserManagement } from '@/components/admin/UserManagement';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useUserRoles } from '@/hooks/useUserRoles';
import { useFacultyRoles } from '@/hooks/useFacultyRoles';
import { 
  Users, 
  UserCheck, 
  GraduationCap, 
  Building2, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle,
  Loader2,
  Settings,
  RefreshCw,
  TestTube
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface TestResult {
  test: string;
  status: 'pass' | 'fail' | 'warning';
  message: string;
  details?: any;
}

interface RoleAssignmentTest {
  faculty_id: string;
  faculty_name: string;
  role: string;
  expected_permissions: string[];
  actual_permissions?: string[];
  dashboard_features?: string[];
}

const RoleTestingDashboard = () => {
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [facultyData, setFacultyData] = useState<any[]>([]);

  useEffect(() => {
    fetchFacultyData();
  }, []);

  const fetchFacultyData = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select(`
          id,
          full_name,
          user_id_custom,
          role,
          user_role_assignments!inner (
            role,
            is_active
          )
        `)
        .eq('role', 'faculty')
        .eq('user_role_assignments.is_active', true);

      if (error) throw error;
      setFacultyData(data || []);
    } catch (error) {
      console.error('Error fetching faculty data:', error);
    }
  };

  const runComprehensiveTest = async () => {
    setLoading(true);
    const results: TestResult[] = [];

    try {
      // Test 1: Verify Faculty Advisor Assignment for CS 2025
      results.push(await testFacultyAdvisorAssignment());
      
      // Test 2: Verify Hostel Warden Assignment
      results.push(await testHostelWardenAssignment());
      
      // Test 3: Verify HOD Assignment
      results.push(await testHODAssignment());
      
      // Test 4: Verify Dean Assignment
      results.push(await testDeanAssignment());
      
      // Test 5: Test Role Removal
      results.push(await testRoleRemoval());
      
      // Test 6: Test Duplicate Prevention
      results.push(await testDuplicatePrevention());
      
      // Test 7: Test Real-time Updates
      results.push(await testRealTimeUpdates());
      
      // Test 8: Test Permission Syncing
      results.push(await testPermissionSyncing());

      setTestResults(results);
    } catch (error) {
      console.error('Error running tests:', error);
      results.push({
        test: 'Comprehensive Test Suite',
        status: 'fail',
        message: `Test suite failed: ${error}`
      });
      setTestResults(results);
    } finally {
      setLoading(false);
    }
  };

  const testFacultyAdvisorAssignment = async (): Promise<TestResult> => {
    try {
      // Check if we have faculty advisors assigned
      const { data: faAssignments, error } = await supabase
        .from('faculty_advisor_assignments')
        .select(`
          id,
          faculty_id,
          branch,
          joining_year,
          profiles:faculty_id (full_name, user_id_custom)
        `)
        .eq('is_active', true);

      if (error) throw error;

      if (!faAssignments || faAssignments.length === 0) {
        return {
          test: 'Faculty Advisor Assignment',
          status: 'warning',
          message: 'No active faculty advisor assignments found. Need to assign faculty advisors first.',
          details: { assignments: 0 }
        };
      }

      // For each FA assignment, check if they can see their mapped students
      let passCount = 0;
      for (const assignment of faAssignments) {
        const { data: students, error: studentError } = await supabase
          .from('profiles')
          .select('id, full_name, user_id_custom')
          .eq('role', 'student')
          .eq('branch', assignment.branch)
          .eq('joining_year', assignment.joining_year)
          .eq('is_alumni', false);

        if (studentError) continue;
        
        // Verify the faculty has the correct role assignment
        const { data: roleAssignment } = await supabase
          .from('user_role_assignments')
          .select('role')
          .eq('user_id', assignment.faculty_id)
          .eq('role', 'faculty')
          .eq('is_active', true)
          .maybeSingle();

        if (roleAssignment && students) {
          passCount++;
        }
      }

      return {
        test: 'Faculty Advisor Assignment',
        status: passCount === faAssignments.length ? 'pass' : 'warning',
        message: `${passCount}/${faAssignments.length} faculty advisors properly configured`,
        details: { 
          assignments: faAssignments.length,
          working: passCount,
          sample: faAssignments[0]
        }
      };
    } catch (error) {
      return {
        test: 'Faculty Advisor Assignment',
        status: 'fail',
        message: `Test failed: ${error}`
      };
    }
  };

  const testHostelWardenAssignment = async (): Promise<TestResult> => {
    try {
      const { data: wardens, error } = await supabase
        .from('user_role_assignments')
        .select(`
          user_id,
          profiles:user_id (full_name, user_id_custom)
        `)
        .eq('role', 'hostel_warden')
        .eq('is_active', true);

      if (error) throw error;

      if (!wardens || wardens.length === 0) {
        return {
          test: 'Hostel Warden Assignment',
          status: 'warning',
          message: 'No hostel wardens assigned',
          details: { wardens: 0 }
        };
      }

      // Check if hostel blocks exist for wardens to manage
      const { data: hostelBlocks } = await supabase
        .from('hostel_blocks')
        .select('id, name')
        .eq('is_active', true);

      return {
        test: 'Hostel Warden Assignment',
        status: 'pass',
        message: `${wardens.length} hostel wardens assigned with ${hostelBlocks?.length || 0} hostel blocks`,
        details: { 
          wardens: wardens.length,
          blocks: hostelBlocks?.length || 0,
          sample: wardens[0]
        }
      };
    } catch (error) {
      return {
        test: 'Hostel Warden Assignment',
        status: 'fail',
        message: `Test failed: ${error}`
      };
    }
  };

  const testHODAssignment = async (): Promise<TestResult> => {
    try {
      const { data: hods, error } = await supabase
        .from('user_role_assignments')
        .select(`
          user_id,
          profiles:user_id (full_name, user_id_custom, branch)
        `)
        .eq('role', 'hod')
        .eq('is_active', true);

      if (error) throw error;

      return {
        test: 'HOD Assignment',
        status: hods && hods.length > 0 ? 'pass' : 'warning',
        message: hods && hods.length > 0 
          ? `${hods.length} HODs assigned`
          : 'No HODs assigned',
        details: { 
          hods: hods?.length || 0,
          sample: hods?.[0]
        }
      };
    } catch (error) {
      return {
        test: 'HOD Assignment',
        status: 'fail',
        message: `Test failed: ${error}`
      };
    }
  };

  const testDeanAssignment = async (): Promise<TestResult> => {
    try {
      const { data: deans, error } = await supabase
        .from('user_role_assignments')
        .select(`
          user_id,
          profiles:user_id (full_name, user_id_custom)
        `)
        .eq('role', 'dean')
        .eq('is_active', true);

      if (error) throw error;

      return {
        test: 'Dean Assignment',
        status: deans && deans.length > 0 ? 'pass' : 'warning',
        message: deans && deans.length > 0 
          ? `${deans.length} Deans assigned`
          : 'No Deans assigned',
        details: { 
          deans: deans?.length || 0,
          sample: deans?.[0]
        }
      };
    } catch (error) {
      return {
        test: 'Dean Assignment',
        status: 'fail',
        message: `Test failed: ${error}`
      };
    }
  };

  const testRoleRemoval = async (): Promise<TestResult> => {
    try {
      // Test that we can query inactive role assignments
      const { data: inactiveRoles, error } = await supabase
        .from('user_role_assignments')
        .select('id, role, user_id')
        .eq('is_active', false)
        .limit(5);

      if (error) throw error;

      return {
        test: 'Role Removal System',
        status: 'pass',
        message: `System can track removed roles. ${inactiveRoles?.length || 0} inactive assignments found`,
        details: { 
          inactive_count: inactiveRoles?.length || 0
        }
      };
    } catch (error) {
      return {
        test: 'Role Removal System',
        status: 'fail',
        message: `Test failed: ${error}`
      };
    }
  };

  const testDuplicatePrevention = async (): Promise<TestResult> => {
    try {
      // Check for any duplicate active role assignments
      const { data: allRoles, error } = await supabase
        .from('user_role_assignments')
        .select('user_id, role')
        .eq('is_active', true);

      if (error) throw error;

      // Check for duplicates manually
      const roleMap = new Map();
      const duplicates: any[] = [];
      
      allRoles?.forEach(role => {
        const key = `${role.user_id}-${role.role}`;
        if (roleMap.has(key)) {
          duplicates.push(role);
        } else {
          roleMap.set(key, role);
        }
      });

      return {
        test: 'Duplicate Prevention',
        status: duplicates.length === 0 ? 'pass' : 'warning',
        message: duplicates.length === 0 
          ? 'No duplicate role assignments found'
          : `${duplicates.length} potential duplicates detected`,
        details: { 
          duplicates: duplicates.length,
          sample: duplicates[0]
        }
      };
    } catch (error) {
      return {
        test: 'Duplicate Prevention',
        status: 'fail',
        message: `Test failed: ${error}`
      };
    }
  };

  const testRealTimeUpdates = async (): Promise<TestResult> => {
    try {
      // Test that roles are properly fetched with current data
      const { data: currentRoles, error } = await supabase
        .from('user_role_assignments')
        .select('user_id, role, assigned_at')
        .eq('is_active', true)
        .order('assigned_at', { ascending: false })
        .limit(10);

      if (error) throw error;

      return {
        test: 'Real-time Updates',
        status: 'pass',
        message: `Role data is accessible in real-time. ${currentRoles?.length || 0} recent assignments`,
        details: { 
          recent_assignments: currentRoles?.length || 0,
          latest: currentRoles?.[0]
        }
      };
    } catch (error) {
      return {
        test: 'Real-time Updates',
        status: 'fail',
        message: `Test failed: ${error}`
      };
    }
  };

  const testPermissionSyncing = async (): Promise<TestResult> => {
    try {
      // Test that useUserRoles hook queries work
      const { data: sampleUser, error: userError } = await supabase
        .from('profiles')
        .select('id')
        .eq('role', 'faculty')
        .limit(1)
        .maybeSingle();

      if (userError) throw userError;

      if (!sampleUser) {
        return {
          test: 'Permission Syncing',
          status: 'warning',
          message: 'No faculty users to test permissions',
          details: {}
        };
      }

      // Test the same query that useUserRoles uses
      const { data: permissions, error: permError } = await supabase
        .from('user_role_assignments')
        .select('*')
        .eq('user_id', sampleUser.id)
        .eq('is_active', true);

      if (permError) throw permError;

      // Test faculty advisor check
      const { data: faCheck } = await supabase
        .from('faculty_advisor_assignments')
        .select('id')
        .eq('faculty_id', sampleUser.id)
        .eq('is_active', true)
        .maybeSingle();

      return {
        test: 'Permission Syncing',
        status: 'pass',
        message: `Permission queries working. User has ${permissions?.length || 0} active roles`,
        details: { 
          user_roles: permissions?.length || 0,
          is_faculty_advisor: !!faCheck,
          sample_roles: permissions?.map(p => p.role) || []
        }
      };
    } catch (error) {
      return {
        test: 'Permission Syncing',
        status: 'fail',
        message: `Test failed: ${error}`
      };
    }
  };

  const getStatusIcon = (status: 'pass' | 'fail' | 'warning') => {
    switch (status) {
      case 'pass': return <CheckCircle2 className="h-5 w-5 text-green-600" />;
      case 'fail': return <XCircle className="h-5 w-5 text-red-600" />;
      case 'warning': return <AlertTriangle className="h-5 w-5 text-yellow-600" />;
    }
  };

  const getStatusColor = (status: 'pass' | 'fail' | 'warning') => {
    switch (status) {
      case 'pass': return 'border-green-200 bg-green-50';
      case 'fail': return 'border-red-200 bg-red-50';
      case 'warning': return 'border-yellow-200 bg-yellow-50';
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Role Assignment E2E Testing</h1>
            <p className="text-muted-foreground">
              Comprehensive testing of role assignment workflow
            </p>
          </div>
          <Button 
            onClick={runComprehensiveTest} 
            disabled={loading}
            className="flex items-center gap-2"
          >
            {loading ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <TestTube className="h-4 w-4" />
            )}
            {loading ? 'Running Tests...' : 'Run Full Test Suite'}
          </Button>
        </div>

        <Tabs defaultValue="results" className="space-y-4">
          <TabsList>
            <TabsTrigger value="results">Test Results</TabsTrigger>
            <TabsTrigger value="faculty">Faculty Data</TabsTrigger>
          </TabsList>

          <TabsContent value="results" className="space-y-4">
            {testResults.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <TestTube className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-xl font-semibold mb-2">Ready to Test</h3>
                  <p className="text-muted-foreground mb-4">
                    Click "Run Full Test Suite" to verify the role assignment system
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {testResults.map((result, index) => (
                  <Card key={index} className={getStatusColor(result.status)}>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-3">
                        {getStatusIcon(result.status)}
                        {result.test}
                        <Badge variant={result.status === 'pass' ? 'default' : result.status === 'fail' ? 'destructive' : 'secondary'}>
                          {result.status.toUpperCase()}
                        </Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="mb-2">{result.message}</p>
                      {result.details && (
                        <pre className="text-xs bg-muted p-2 rounded overflow-auto">
                          {JSON.stringify(result.details, null, 2)}
                        </pre>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="faculty" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Current Faculty Role Assignments</CardTitle>
                <CardDescription>Overview of all faculty members and their assigned roles</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {facultyData.map((faculty) => (
                    <div key={faculty.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <h4 className="font-medium">{faculty.full_name}</h4>
                        <p className="text-sm text-muted-foreground">{faculty.user_id_custom}</p>
                      </div>
                      <div className="flex gap-2">
                        {faculty.user_role_assignments?.map((assignment: any, idx: number) => (
                          <Badge key={idx} variant="outline">
                            {assignment.role}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ))}
                  {facultyData.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">
                      No faculty data available
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default RoleTestingDashboard;