import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Edit, Trash2, FileText, DollarSign, Users, Calendar, Download, AlertTriangle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useRoleTheme } from '@/hooks/useRoleTheme';
import { toast } from '@/hooks/use-toast';

import { FeeStructure, FeeComponent, FeeAssignment } from '@/types/global';

interface StudentAssignment {
  id: string;
  student_id: string;
  structure_id: string;
  total_amount: number;
  paid_amount: number;
  penalty_amount: number;
  status: string;
  include_hostel: boolean;
  include_mess: boolean;
  assigned_at: string;
  profiles?: {
    full_name: string;
    user_id_custom: string;
    email: string;
  };
  fee_structures?: {
    program: string;
    batch_year: number;
  };
}

const AdminFeeManagement = () => {
  useRoleTheme();
  const { userProfile } = useAuth();
  const [activeTab, setActiveTab] = useState('structures');
  const [loading, setLoading] = useState(false);
  
  // Fee Structures
  const [feeStructures, setFeeStructures] = useState<FeeStructure[]>([]);
  const [isStructureDialogOpen, setIsStructureDialogOpen] = useState(false);
  const [editingStructure, setEditingStructure] = useState<FeeStructure | null>(null);
  const [newStructure, setNewStructure] = useState({
    program: '',
    branch: '',
    batch_year: new Date().getFullYear(),
    due_date: '',
    grace_days: 10
  });

  // Fee Components
  const [selectedStructureForComponents, setSelectedStructureForComponents] = useState<string>('');
  const [feeComponents, setFeeComponents] = useState<FeeComponent[]>([]);
  const [isComponentDialogOpen, setIsComponentDialogOpen] = useState(false);
  const [newComponent, setNewComponent] = useState({
    component_type: '',
    amount: 0,
    is_mandatory: true
  });

  // Student Assignments
  const [studentAssignments, setStudentAssignments] = useState<StudentAssignment[]>([]);
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [selectedStructureForAssign, setSelectedStructureForAssign] = useState<string>('');
  const [students, setStudents] = useState<any[]>([]);

  useEffect(() => {
    fetchFeeStructures();
    fetchStudentAssignments();
    fetchStudents();
  }, []);

  useEffect(() => {
    if (selectedStructureForComponents) {
      fetchFeeComponents(selectedStructureForComponents);
    }
  }, [selectedStructureForComponents]);

  const fetchFeeStructures = async () => {
    try {
      const { data, error } = await supabase
        .from('fee_structures')
        .select(`
          *,
          fee_components(*)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setFeeStructures(data || []);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const fetchFeeComponents = async (structureId: string) => {
    try {
      const { data, error } = await supabase
        .from('fee_components')
        .select('*')
        .eq('structure_id', structureId)
        .order('component_type');

      if (error) throw error;
      setFeeComponents(data || []);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const fetchStudentAssignments = async () => {
    try {
      const { data, error } = await supabase
        .from('student_fee_assignments')
        .select(`
          *,
          profiles!profile_id(full_name, user_id_custom, email),
          fee_structures!inner(program, batch_year)
        `)
        .order('assigned_at', { ascending: false });

      if (error) throw error;
      
      // Map the data to proper format
      const mappedAssignments: StudentAssignment[] = data?.map(assignment => ({
        id: assignment.id,
        student_id: assignment.student_id,
        structure_id: assignment.structure_id,
        total_amount: assignment.total_amount,
        paid_amount: assignment.paid_amount,
        penalty_amount: assignment.penalty_amount,
        status: assignment.status,
        include_hostel: assignment.include_hostel,
        include_mess: assignment.include_mess,
        assigned_at: assignment.assigned_at,
        profiles: assignment.profiles && !('error' in assignment.profiles) ? assignment.profiles : undefined,
        fee_structures: assignment.fee_structures && !('error' in assignment.fee_structures) ? assignment.fee_structures : undefined
      })).filter(assignment => assignment.profiles && assignment.fee_structures) || [];
      
      setStudentAssignments(mappedAssignments);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const fetchStudents = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, user_id_custom, email, branch, year')
        .eq('role', 'student')
        .eq('is_active', true)
        .order('full_name');

      if (error) throw error;
      setStudents(data || []);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleCreateStructure = async () => {
    try {
      setLoading(true);
      const { error } = await supabase
        .from('fee_structures')
        .insert({
          program: newStructure.program,
          branch: newStructure.branch as any,
          
          batch_year: newStructure.batch_year,
          due_date: newStructure.due_date,
          grace_days: newStructure.grace_days,
          created_by: userProfile?.id || ''
        });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Fee structure created successfully",
      });

      setIsStructureDialogOpen(false);
      setNewStructure({
        program: '',
        branch: '',
        
        batch_year: new Date().getFullYear(),
        due_date: '',
        grace_days: 10
      });
      fetchFeeStructures();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateComponent = async () => {
    if (!selectedStructureForComponents) return;

    try {
      setLoading(true);
      const { error } = await supabase
        .from('fee_components')
        .insert({
          ...newComponent,
          structure_id: selectedStructureForComponents
        });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Fee component added successfully",
      });

      setIsComponentDialogOpen(false);
      setNewComponent({
        component_type: '',
        amount: 0,
        is_mandatory: true
      });
      fetchFeeComponents(selectedStructureForComponents);
      fetchFeeStructures();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAssignFeeStructure = async () => {
    if (!selectedStructureForAssign || selectedStudents.length === 0) return;

    try {
      setLoading(true);
      
      // Get the fee structure to calculate total amount
      const { data: structure, error: structureError } = await supabase
        .from('fee_structures')
        .select(`
          *,
          fee_components(*)
        `)
        .eq('id', selectedStructureForAssign)
        .single();

      if (structureError) throw structureError;

      // Calculate total amount from mandatory components
      const totalAmount = structure.fee_components
        ?.filter(c => c.is_mandatory)
        .reduce((sum, c) => sum + c.amount, 0) || 0;

      // Check for existing assignments to prevent duplicates
      const { data: existingAssignments } = await supabase
        .from('student_fee_assignments')
        .select('student_id')
        .eq('structure_id', selectedStructureForAssign)
        .in('student_id', selectedStudents);

      const existingStudentIds = existingAssignments?.map(a => a.student_id) || [];
      const newStudentIds = selectedStudents.filter(id => !existingStudentIds.includes(id));

      if (newStudentIds.length === 0) {
        toast({
          title: "No New Assignments",
          description: "All selected students already have this fee structure assigned",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      // Create assignments for new students only
      const assignments = newStudentIds.map(studentId => ({
        student_id: studentId,
        profile_id: studentId,
        structure_id: selectedStructureForAssign,
        total_amount: totalAmount,
        assigned_by: userProfile?.id
      }));

      const { error } = await supabase
        .from('student_fee_assignments')
        .insert(assignments);

      if (error) throw error;

      toast({
        title: "Success",
        description: `Fee structure assigned to ${newStudentIds.length} new students${existingStudentIds.length > 0 ? `. ${existingStudentIds.length} students already had this assignment.` : ''}`,
      });

      setIsAssignDialogOpen(false);
      setSelectedStudents([]);
      setSelectedStructureForAssign('');
      fetchStudentAssignments();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const exportFeeReport = async () => {
    try {
      // In a real implementation, this would generate and download a CSV/PDF
      toast({
        title: "Export Started",
        description: "Fee report export will be implemented",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleDeleteStructure = async (structureId: string) => {
    try {
      setLoading(true);
      
      // Check if structure has any assignments
      const { data: assignments } = await supabase
        .from('student_fee_assignments')
        .select('id')
        .eq('structure_id', structureId);

      if (assignments && assignments.length > 0) {
        toast({
          title: "Cannot Delete",
          description: "This fee structure has existing assignments. Remove assignments first.",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      // Delete fee components first
      await supabase
        .from('fee_components')
        .delete()
        .eq('structure_id', structureId);

      // Delete fee structure
      const { error } = await supabase
        .from('fee_structures')
        .delete()
        .eq('id', structureId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Fee structure deleted successfully",
      });

      fetchFeeStructures();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteComponent = async (componentId: string) => {
    try {
      setLoading(true);
      
      const { error } = await supabase
        .from('fee_components')
        .delete()
        .eq('id', componentId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Fee component deleted successfully",
      });

      fetchFeeComponents(selectedStructureForComponents);
      fetchFeeStructures();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAssignment = async (assignmentId: string) => {
    try {
      setLoading(true);
      
      // Check if there are any payments for this assignment
      const { data: payments } = await supabase
        .from('fee_payments')
        .select('id')
        .eq('assignment_id', assignmentId);

      if (payments && payments.length > 0) {
        toast({
          title: "Cannot Delete",
          description: "This assignment has payment records. Cannot delete.",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      const { error } = await supabase
        .from('student_fee_assignments')
        .delete()
        .eq('id', assignmentId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Fee assignment deleted successfully",
      });

      fetchStudentAssignments();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "destructive" | "outline" | "secondary"> = {
      'paid': 'default',
      'pending': 'secondary',
      'partial': 'outline',
      'overdue': 'destructive'
    };

    return (
      <Badge variant={variants[status] || 'default'}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Fee Management</h1>
            <p className="text-muted-foreground">Manage fee structures, assignments, and payments</p>
          </div>
          <Button onClick={exportFeeReport} variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Export Report
          </Button>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="structures">Fee Structures</TabsTrigger>
            <TabsTrigger value="assignments">Student Assignments</TabsTrigger>
            <TabsTrigger value="payments">Payment History</TabsTrigger>
          </TabsList>

          {/* Fee Structures Tab */}
          <TabsContent value="structures" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex justify-between items-center">
                  <div>
                    <CardTitle>Fee Structures</CardTitle>
                    <CardDescription>Create and manage fee structures</CardDescription>
                  </div>
                  <Dialog open={isStructureDialogOpen} onOpenChange={setIsStructureDialogOpen}>
                    <DialogTrigger asChild>
                      <Button>
                        <Plus className="h-4 w-4 mr-2" />
                        Create Structure
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-md">
                      <DialogHeader>
                        <DialogTitle>Create Fee Structure</DialogTitle>
                        <DialogDescription>
                          Set up a new fee structure for students
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="program">Program</Label>
                          <Input
                            id="program"
                            value={newStructure.program}
                            onChange={(e) => setNewStructure({ ...newStructure, program: e.target.value })}
                            placeholder="e.g., B.Tech"
                          />
                        </div>
                        <div>
                          <Label htmlFor="branch">Branch</Label>
                          <Select value={newStructure.branch} onValueChange={(value) => setNewStructure({ ...newStructure, branch: value })}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select branch" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="cs">Computer Science</SelectItem>
                              <SelectItem value="ece">Electronics</SelectItem>
                              <SelectItem value="me">Mechanical</SelectItem>
                              <SelectItem value="ce">Civil</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label htmlFor="batch_year">Batch Year</Label>
                          <Input
                            id="batch_year"
                            type="number"
                            value={newStructure.batch_year}
                            onChange={(e) => setNewStructure({ ...newStructure, batch_year: parseInt(e.target.value) })}
                          />
                        </div>
                        <div>
                          <Label htmlFor="due_date">Due Date</Label>
                          <Input
                            id="due_date"
                            type="date"
                            value={newStructure.due_date}
                            onChange={(e) => setNewStructure({ ...newStructure, due_date: e.target.value })}
                          />
                        </div>
                        <div>
                          <Label htmlFor="grace_days">Grace Days</Label>
                          <Input
                            id="grace_days"
                            type="number"
                            min="0"
                            value={newStructure.grace_days}
                            onChange={(e) => setNewStructure({ ...newStructure, grace_days: parseInt(e.target.value) })}
                          />
                        </div>
                        <div className="flex justify-between pt-4">
                          <Button variant="outline" onClick={() => setIsStructureDialogOpen(false)}>
                            Cancel
                          </Button>
                          <Button onClick={handleCreateStructure} disabled={loading}>
                            Create Structure
                          </Button>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {feeStructures.map((structure) => (
                    <Card key={structure.id}>
                      <CardContent className="pt-6">
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <h3 className="font-semibold">{structure.program} - {structure.branch.toUpperCase()}</h3>
                            <p className="text-sm text-muted-foreground">
                              Batch {structure.batch_year}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              Due: {new Date(structure.due_date).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <Badge variant={structure.is_active ? 'default' : 'secondary'}>
                              {structure.is_active ? 'Active' : 'Inactive'}
                            </Badge>
                          </div>
                        </div>
                        <div className="flex justify-between pt-4 border-t">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedStructureForComponents(structure.id)}
                          >
                            <DollarSign className="h-4 w-4 mr-2" />
                            Manage Components
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="outline" size="sm" className="text-destructive hover:bg-destructive hover:text-destructive-foreground">
                                <Trash2 className="h-4 w-4 mr-2" />
                                Delete
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle className="flex items-center gap-2">
                                  <AlertTriangle className="h-5 w-5 text-destructive" />
                                  Delete Fee Structure
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                  Are you sure you want to delete "{structure.program} - {structure.branch.toUpperCase()}" fee structure? 
                                  This will also delete all associated fee components. This action cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction 
                                  onClick={() => handleDeleteStructure(structure.id)}
                                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                >
                                  Delete Structure
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Fee Components Management */}
            {selectedStructureForComponents && (
              <Card>
                <CardHeader>
                  <div className="flex justify-between items-center">
                    <div>
                      <CardTitle>Fee Components</CardTitle>
                      <CardDescription>Manage components for selected structure</CardDescription>
                    </div>
                    <Dialog open={isComponentDialogOpen} onOpenChange={setIsComponentDialogOpen}>
                      <DialogTrigger asChild>
                        <Button size="sm">
                          <Plus className="h-4 w-4 mr-2" />
                          Add Component
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-md">
                        <DialogHeader>
                          <DialogTitle>Add Fee Component</DialogTitle>
                          <DialogDescription>
                            Add a new fee component to this structure
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div>
                            <Label htmlFor="component_type">Component Type</Label>
                            <Select value={newComponent.component_type} onValueChange={(value) => setNewComponent({ ...newComponent, component_type: value })}>
                              <SelectTrigger>
                                <SelectValue placeholder="Select component type" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="tuition">Tuition Fee</SelectItem>
                                <SelectItem value="exam">Exam Fee</SelectItem>
                                <SelectItem value="lab">Lab Fee</SelectItem>
                                <SelectItem value="library">Library Fee</SelectItem>
                                <SelectItem value="hostel">Hostel Fee</SelectItem>
                                <SelectItem value="mess">Mess Fee</SelectItem>
                                <SelectItem value="development">Development Fee</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label htmlFor="amount">Amount (₹)</Label>
                            <Input
                              id="amount"
                              type="number"
                              min="0"
                              value={newComponent.amount}
                              onChange={(e) => setNewComponent({ ...newComponent, amount: parseFloat(e.target.value) })}
                            />
                          </div>
                          <div className="flex items-center space-x-2">
                            <input
                              type="checkbox"
                              id="is_mandatory"
                              checked={newComponent.is_mandatory}
                              onChange={(e) => setNewComponent({ ...newComponent, is_mandatory: e.target.checked })}
                            />
                            <Label htmlFor="is_mandatory">Mandatory Component</Label>
                          </div>
                          <div className="flex justify-between pt-4">
                            <Button variant="outline" onClick={() => setIsComponentDialogOpen(false)}>
                              Cancel
                            </Button>
                            <Button onClick={handleCreateComponent} disabled={loading}>
                              Add Component
                            </Button>
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Component</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {feeComponents.map((component) => (
                        <TableRow key={component.id}>
                          <TableCell className="font-medium">{component.component_type}</TableCell>
                          <TableCell>₹{component.amount.toLocaleString()}</TableCell>
                          <TableCell>
                            <Badge variant={component.is_mandatory ? 'default' : 'secondary'}>
                              {component.is_mandatory ? 'Mandatory' : 'Optional'}
                            </Badge>
                          </TableCell>
                           <TableCell>
                             <div className="flex gap-2">
                               <Button variant="ghost" size="sm">
                                 <Edit className="h-4 w-4" />
                               </Button>
                               <AlertDialog>
                                 <AlertDialogTrigger asChild>
                                   <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive hover:text-destructive-foreground">
                                     <Trash2 className="h-4 w-4" />
                                   </Button>
                                 </AlertDialogTrigger>
                                 <AlertDialogContent>
                                   <AlertDialogHeader>
                                     <AlertDialogTitle className="flex items-center gap-2">
                                       <AlertTriangle className="h-5 w-5 text-destructive" />
                                       Delete Fee Component
                                     </AlertDialogTitle>
                                     <AlertDialogDescription>
                                       Are you sure you want to delete the "{component.component_type}" component? This action cannot be undone.
                                     </AlertDialogDescription>
                                   </AlertDialogHeader>
                                   <AlertDialogFooter>
                                     <AlertDialogCancel>Cancel</AlertDialogCancel>
                                     <AlertDialogAction 
                                       onClick={() => handleDeleteComponent(component.id)}
                                       className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                     >
                                       Delete Component
                                     </AlertDialogAction>
                                   </AlertDialogFooter>
                                 </AlertDialogContent>
                               </AlertDialog>
                             </div>
                           </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Student Assignments Tab */}
          <TabsContent value="assignments" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex justify-between items-center">
                  <div>
                    <CardTitle>Student Fee Assignments</CardTitle>
                    <CardDescription>Assign fee structures to students</CardDescription>
                  </div>
                  <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
                    <DialogTrigger asChild>
                      <Button>
                        <Users className="h-4 w-4 mr-2" />
                        Assign Fee Structure
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>Assign Fee Structure</DialogTitle>
                        <DialogDescription>
                          Select students and fee structure to assign
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="fee_structure">Fee Structure</Label>
                          <Select value={selectedStructureForAssign} onValueChange={setSelectedStructureForAssign}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select fee structure" />
                            </SelectTrigger>
                            <SelectContent>
                              {feeStructures.map((structure) => (
                                <SelectItem key={structure.id} value={structure.id}>
                                  {structure.program} - {structure.branch.toUpperCase()} - Batch {structure.batch_year}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label>Select Students</Label>
                          <div className="max-h-60 overflow-y-auto border rounded p-2 space-y-2">
                            {students.map((student) => (
                              <div key={student.id} className="flex items-center space-x-2">
                                <input
                                  type="checkbox"
                                  id={student.id}
                                  checked={selectedStudents.includes(student.id)}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedStudents([...selectedStudents, student.id]);
                                    } else {
                                      setSelectedStudents(selectedStudents.filter(id => id !== student.id));
                                    }
                                  }}
                                />
                                <Label htmlFor={student.id} className="text-sm">
                                  {student.full_name} ({student.user_id_custom}) - {student.branch?.toUpperCase()} Year {student.year}
                                </Label>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="flex justify-between pt-4">
                          <Button variant="outline" onClick={() => setIsAssignDialogOpen(false)}>
                            Cancel
                          </Button>
                          <Button 
                            onClick={handleAssignFeeStructure} 
                            disabled={loading || !selectedStructureForAssign || selectedStudents.length === 0}
                          >
                            Assign to {selectedStudents.length} Students
                          </Button>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                   <TableHeader>
                     <TableRow>
                       <TableHead>Student</TableHead>
                       <TableHead>Program</TableHead>
                       <TableHead>Total Amount</TableHead>
                       <TableHead>Paid Amount</TableHead>
                       <TableHead>Status</TableHead>
                       <TableHead>Assigned Date</TableHead>
                       <TableHead>Actions</TableHead>
                     </TableRow>
                   </TableHeader>
                  <TableBody>
                    {studentAssignments.map((assignment) => (
                      <TableRow key={assignment.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{assignment.profiles?.full_name}</p>
                            <p className="text-sm text-muted-foreground">{assignment.profiles?.user_id_custom}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          {assignment.fee_structures?.program} - Batch {assignment.fee_structures?.batch_year}
                        </TableCell>
                        <TableCell>₹{assignment.total_amount.toLocaleString()}</TableCell>
                        <TableCell>₹{assignment.paid_amount.toLocaleString()}</TableCell>
                        <TableCell>{getStatusBadge(assignment.status)}</TableCell>
                        <TableCell>{new Date(assignment.assigned_at).toLocaleDateString()}</TableCell>
                        <TableCell>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive hover:text-destructive-foreground">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle className="flex items-center gap-2">
                                  <AlertTriangle className="h-5 w-5 text-destructive" />
                                  Delete Fee Assignment
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                  Are you sure you want to delete the fee assignment for "{assignment.profiles?.full_name}"? 
                                  This action cannot be undone if there are no payment records.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction 
                                  onClick={() => handleDeleteAssignment(assignment.id)}
                                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                >
                                  Delete Assignment
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Payment History Tab */}
          <TabsContent value="payments">
            <Card>
              <CardHeader>
                <CardTitle>Payment History</CardTitle>
                <CardDescription>View all student fee payments</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Payment History</h3>
                  <p className="text-muted-foreground">Payment history will be displayed here</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default AdminFeeManagement;