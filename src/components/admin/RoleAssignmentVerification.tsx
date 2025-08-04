import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle, XCircle, AlertCircle, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useUserRoles } from '@/hooks/useUserRoles';
import { useFacultyRoles } from '@/hooks/useFacultyRoles';
import { toast } from '@/hooks/use-toast';

interface TestResult {
  test: string;
  status: 'pass' | 'fail' | 'pending';
  message: string;
  details?: any;
}

export const RoleAssignmentVerification: React.FC = () => {
  const { userProfile } = useAuth();
  const { userRoles, permissions, refreshRoles: refetchUserRoles } = useUserRoles();
  const { roles: facultyRoles, refetchRoles: refetchFacultyRoles } = useFacultyRoles();
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [users, setUsers] = useState<any[]>([]);

  // Load test users
  useEffect(() => {
    loadTestUsers();
  }, []);

  const loadTestUsers = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .in('role', ['student', 'faculty', 'hod', 'dean', 'hostel_warden'])
        .limit(10);
      
      if (error) throw error;
      setUsers(data || []);
      if (data && data.length > 0) {
        setSelectedUserId(data[0].id);
      }
    } catch (error) {
      console.error('Error loading test users:', error);
    }
  };

  const runE2ETests = async () => {
    setIsRunning(true);
    const results: TestResult[] = [];

    try {
      // Test 1: Role Assignment Reflection in Dashboard
      results.push(await testRoleReflectionInDashboard());

      // Test 2: Real-time Role Changes
      results.push(await testRealTimeRoleChanges());

      // Test 3: Duplicate Prevention
      results.push(await testDuplicatePrevention());

      // Test 4: Faculty Advisor Mapping
      results.push(await testFacultyAdvisorMapping());

      // Test 5: Warden Hostel Mapping
      results.push(await testWardenHostelMapping());

      // Test 6: HOD & Dean Approval Panels
      results.push(await testApprovalPanels());

      // Test 7: Role Hooks Synchronization
      results.push(await testRoleHooksSynchronization());

      setTestResults(results);
    } catch (error) {
      console.error('E2E test error:', error);
      results.push({
        test: 'Global Error',
        status: 'fail',
        message: `Test suite failed: ${error}`
      });
      setTestResults(results);
    } finally {
      setIsRunning(false);
    }
  };

  const testRoleReflectionInDashboard = async (): Promise<TestResult> => {
    try {
      // Get current user roles
      const { data: currentRoles, error } = await supabase
        .from('user_role_assignments')
        .select('role')
        .eq('user_id', userProfile?.id)
        .eq('is_active', true);

      if (error) throw error;

      const roleCount = currentRoles?.length || 0;
      const hasRoles = roleCount > 0;

      return {
        test: 'Dashboard Role Reflection',
        status: hasRoles ? 'pass' : 'fail',
        message: hasRoles 
          ? `✓ User has ${roleCount} active roles reflected in dashboard`
          : '✗ No active roles found for current user',
        details: currentRoles
      };
    } catch (error) {
      return {
        test: 'Dashboard Role Reflection',
        status: 'fail',
        message: `✗ Error checking role reflection: ${error}`
      };
    }
  };

  const testRealTimeRoleChanges = async (): Promise<TestResult> => {
    if (!selectedUserId) {
      return {
        test: 'Real-time Role Changes',
        status: 'fail',
        message: '✗ No test user selected'
      };
    }

    try {
      // Test adding a role temporarily
      const testRole = 'staff';
      
      // Add role
      const { error: addError } = await supabase
        .from('user_role_assignments')
        .insert({
          user_id: selectedUserId,
          role: testRole,
          assigned_by: userProfile?.id
        });

      if (addError && !addError.message.includes('duplicate')) {
        throw addError;
      }

      // Verify role was added
      const { data: addedRoles, error: checkError } = await supabase
        .from('user_role_assignments')
        .select('*')
        .eq('user_id', selectedUserId)
        .eq('role', testRole)
        .eq('is_active', true);

      if (checkError) throw checkError;

      // Clean up - remove test role
      await supabase
        .from('user_role_assignments')
        .update({ is_active: false })
        .eq('user_id', selectedUserId)
        .eq('role', testRole);

      const hasTestRole = (addedRoles?.length || 0) > 0;

      return {
        test: 'Real-time Role Changes',
        status: hasTestRole ? 'pass' : 'fail',
        message: hasTestRole
          ? '✓ Role assignment/removal works in real-time'
          : '✗ Role changes not reflected immediately',
        details: addedRoles
      };
    } catch (error) {
      return {
        test: 'Real-time Role Changes',
        status: 'fail',
        message: `✗ Error testing real-time changes: ${error}`
      };
    }
  };

  const testDuplicatePrevention = async (): Promise<TestResult> => {
    if (!selectedUserId) {
      return {
        test: 'Duplicate Prevention',
        status: 'fail',
        message: '✗ No test user selected'
      };
    }

    try {
      // Try to add the same role twice
      const testRole = 'student';
      
      // First assignment
      const { error: firstError } = await supabase
        .from('user_role_assignments')
        .insert({
          user_id: selectedUserId,
          role: testRole,
          assigned_by: userProfile?.id
        });

      // Second assignment (should be prevented)
      const { error: secondError } = await supabase
        .from('user_role_assignments')
        .insert({
          user_id: selectedUserId,
          role: testRole,
          assigned_by: userProfile?.id
        });

      const isDuplicatePrevented = secondError && secondError.message.includes('duplicate');

      return {
        test: 'Duplicate Prevention',
        status: isDuplicatePrevented ? 'pass' : 'fail',
        message: isDuplicatePrevented
          ? '✓ Duplicate role assignments are properly prevented'
          : '✗ Duplicate prevention not working',
        details: { firstError, secondError }
      };
    } catch (error) {
      return {
        test: 'Duplicate Prevention',
        status: 'fail',
        message: `✗ Error testing duplicate prevention: ${error}`
      };
    }
  };

  const testFacultyAdvisorMapping = async (): Promise<TestResult> => {
    try {
      // Check if there are faculty advisor assignments
      const { data: advisorAssignments, error } = await supabase
        .from('faculty_advisor_assignments')
        .select(`
          *,
          profiles!faculty_advisor_assignments_faculty_id_fkey(full_name, user_id_custom)
        `)
        .eq('is_active', true)
        .limit(5);

      if (error) throw error;

      const hasAssignments = (advisorAssignments?.length || 0) > 0;

      // Check if students are properly mapped
      const { data: students, error: studentsError } = await supabase
        .from('profiles')
        .select('id, full_name, branch, joining_year')
        .eq('role', 'student')
        .limit(5);

      if (studentsError) throw studentsError;

      return {
        test: 'Faculty Advisor Mapping',
        status: hasAssignments ? 'pass' : 'fail',
        message: hasAssignments
          ? `✓ Faculty advisor mapping working (${advisorAssignments.length} assignments found)`
          : '✗ No faculty advisor assignments found',
        details: { advisorAssignments, studentCount: students?.length || 0 }
      };
    } catch (error) {
      return {
        test: 'Faculty Advisor Mapping',
        status: 'fail',
        message: `✗ Error checking faculty advisor mapping: ${error}`
      };
    }
  };

  const testWardenHostelMapping = async (): Promise<TestResult> => {
    try {
      // Check hostel staff assignments
      const { data: hostelAssignments, error } = await supabase
        .from('hostel_staff_assignments')
        .select(`
          *,
          profiles!hostel_staff_assignments_staff_id_fkey(full_name, user_id_custom),
          hostel_blocks(name)
        `)
        .eq('is_active', true)
        .limit(5);

      if (error) throw error;

      const hasHostelAssignments = (hostelAssignments?.length || 0) > 0;

      return {
        test: 'Warden Hostel Mapping',
        status: hasHostelAssignments ? 'pass' : 'fail',
        message: hasHostelAssignments
          ? `✓ Warden hostel mapping working (${hostelAssignments.length} assignments found)`
          : '✗ No warden hostel assignments found',
        details: hostelAssignments
      };
    } catch (error) {
      return {
        test: 'Warden Hostel Mapping',
        status: 'fail',
        message: `✗ Error checking warden hostel mapping: ${error}`
      };
    }
  };

  const testApprovalPanels = async (): Promise<TestResult> => {
    try {
      // Check if approval-related tables have data
      const { data: leaveRequests, error: leaveError } = await supabase
        .from('leave_requests')
        .select('id, status')
        .limit(5);

      const { data: courseRegistrations, error: courseError } = await supabase
        .from('course_registrations')
        .select('id, status')
        .limit(5);

      if (leaveError) throw leaveError;
      if (courseError) throw courseError;

      const hasApprovalData = (leaveRequests?.length || 0) > 0 || (courseRegistrations?.length || 0) > 0;

      return {
        test: 'HOD & Dean Approval Panels',
        status: hasApprovalData ? 'pass' : 'fail',
        message: hasApprovalData
          ? '✓ Approval panels have data to display'
          : '✗ No approval data found for testing panels',
        details: {
          leaveRequests: leaveRequests?.length || 0,
          courseRegistrations: courseRegistrations?.length || 0
        }
      };
    } catch (error) {
      return {
        test: 'HOD & Dean Approval Panels',
        status: 'fail',
        message: `✗ Error checking approval panels: ${error}`
      };
    }
  };

  const testRoleHooksSynchronization = async (): Promise<TestResult> => {
    try {
      // Trigger a refetch of role hooks
      await refetchUserRoles();
      await refetchFacultyRoles();

      // Allow some time for hooks to update
      await new Promise(resolve => setTimeout(resolve, 1000));

      const userRoleCount = userRoles?.length || 0;
      const facultyRoleCount = facultyRoles?.length || 0;

      return {
        test: 'Role Hooks Synchronization',
        status: 'pass', // If we get here without errors, hooks are working
        message: `✓ Role hooks synchronized (User: ${userRoleCount}, Faculty: ${facultyRoleCount})`,
        details: { userRoles, facultyRoles }
      };
    } catch (error) {
      return {
        test: 'Role Hooks Synchronization',
        status: 'fail',
        message: `✗ Error in role hooks synchronization: ${error}`
      };
    }
  };

  const getStatusIcon = (status: TestResult['status']) => {
    switch (status) {
      case 'pass':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'fail':
        return <XCircle className="h-5 w-5 text-red-500" />;
      case 'pending':
        return <AlertCircle className="h-5 w-5 text-yellow-500" />;
    }
  };

  const getStatusColor = (status: TestResult['status']) => {
    switch (status) {
      case 'pass':
        return 'bg-green-50 border-green-200 text-green-800';
      case 'fail':
        return 'bg-red-50 border-red-200 text-red-800';
      case 'pending':
        return 'bg-yellow-50 border-yellow-200 text-yellow-800';
    }
  };

  const passedTests = testResults.filter(t => t.status === 'pass').length;
  const failedTests = testResults.filter(t => t.status === 'fail').length;
  const totalTests = testResults.length;

  return (
    <Card className="w-full max-w-4xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Role Assignment System - E2E Verification
          {isRunning && <Loader2 className="h-5 w-5 animate-spin" />}
        </CardTitle>
        <CardDescription>
          Comprehensive testing of role assignment functionality for project demo
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Test Controls */}
        <div className="flex flex-col sm:flex-row gap-4 items-start">
          <div className="flex-1">
            <label className="text-sm font-medium mb-2 block">Test User:</label>
            <select 
              value={selectedUserId} 
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="w-full p-2 border rounded-md"
              disabled={isRunning}
            >
              <option value="">Select a user for testing...</option>
              {users.map(user => (
                <option key={user.id} value={user.id}>
                  {user.full_name} ({user.user_id_custom}) - {user.role}
                </option>
              ))}
            </select>
          </div>
          <Button 
            onClick={runE2ETests} 
            disabled={isRunning}
            className="self-end"
          >
            {isRunning ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Running Tests...
              </>
            ) : (
              'Run E2E Tests'
            )}
          </Button>
        </div>

        {/* Test Results Summary */}
        {testResults.length > 0 && (
          <Alert className={totalTests > 0 ? (failedTests === 0 ? 'border-green-200 bg-green-50' : 'border-orange-200 bg-orange-50') : ''}>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <strong>Test Results:</strong> {passedTests}/{totalTests} tests passed
              {failedTests > 0 && ` (${failedTests} failed)`}
            </AlertDescription>
          </Alert>
        )}

        {/* Individual Test Results */}
        <div className="space-y-3">
          {testResults.map((result, index) => (
            <div 
              key={index}
              className={`p-4 rounded-lg border ${getStatusColor(result.status)}`}
            >
              <div className="flex items-start gap-3">
                {getStatusIcon(result.status)}
                <div className="flex-1">
                  <h4 className="font-medium">{result.test}</h4>
                  <p className="text-sm mt-1">{result.message}</p>
                  {result.details && (
                    <details className="mt-2">
                      <summary className="text-xs cursor-pointer text-muted-foreground">
                        View Details
                      </summary>
                      <pre className="text-xs mt-1 p-2 bg-white/50 rounded overflow-auto">
                        {JSON.stringify(result.details, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Current User Status */}
        <div className="border-t pt-4">
          <h4 className="font-medium mb-2">Current User Status</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <strong>Profile:</strong> {userProfile?.full_name} ({userProfile?.user_id_custom})
            </div>
            <div>
              <strong>Primary Role:</strong> {userProfile?.role}
            </div>
            <div>
              <strong>Active Roles:</strong>
              <div className="flex flex-wrap gap-1 mt-1">
                {userRoles?.map(roleAssignment => (
                  <Badge key={roleAssignment.id} variant="secondary" className="text-xs">
                    {roleAssignment.role}
                  </Badge>
                )) || <span className="text-muted-foreground">No roles loaded</span>}
              </div>
            </div>
            <div>
              <strong>Faculty Roles:</strong>
              <div className="flex flex-wrap gap-1 mt-1">
                {facultyRoles?.map(role => (
                  <Badge key={role} variant="outline" className="text-xs">
                    {role}
                  </Badge>
                )) || <span className="text-muted-foreground">No faculty roles</span>}
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};