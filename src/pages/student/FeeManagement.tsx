import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { CreditCard, Upload, FileText, Calendar, DollarSign, Receipt, AlertCircle, CheckCircle, Clock } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useRoleTheme } from '@/hooks/useRoleTheme';
import { toast } from '@/hooks/use-toast';

interface FeeAssignment {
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
  fee_structures?: {
    program: string;
    batch_year: number;
    due_date: string;
    grace_days: number;
    target_joining_years: number[];
    fee_components?: FeeComponent[];
  };
}

interface FeeComponent {
  id: string;
  component_type: string;
  amount: number;
  is_mandatory: boolean;
}

interface FeePayment {
  id: string;
  assignment_id: string;
  amount: number;
  payment_date: string;
  payment_method: string;
  transaction_ref?: string;
  component: string;
  remarks?: string;
}

const StudentFeeManagement = () => {
  useRoleTheme();
  const { userProfile } = useAuth();
  const [activeTab, setActiveTab] = useState('current');
  const [loading, setLoading] = useState(false);
  
  // Fee Data
  const [currentFees, setCurrentFees] = useState<FeeAssignment[]>([]);
  const [paymentHistory, setPaymentHistory] = useState<FeePayment[]>([]);
  const [selectedAssignment, setSelectedAssignment] = useState<FeeAssignment | null>(null);
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
  const [isProofDialogOpen, setIsProofDialogOpen] = useState(false);
  
  // Payment Form
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [transactionRef, setTransactionRef] = useState('');
  const [paymentComponent, setPaymentComponent] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);

  useEffect(() => {
    if (userProfile?.id) {
      fetchCurrentFees();
      fetchPaymentHistory();
    }
  }, [userProfile?.id]);

  const fetchCurrentFees = async () => {
    if (!userProfile?.id) return;
    
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('student_fee_assignments')
        .select(`
          *,
          fee_structures(
            program,
            batch_year,
            due_date,
            grace_days,
            target_joining_years,
            fee_components(*)
          )
        `)
        .eq('student_id', userProfile.id)
        .order('assigned_at', { ascending: false });

      if (error) throw error;
      
      const validAssignments = data?.filter(assignment => 
        assignment.fee_structures && !('error' in assignment.fee_structures)
      ) || [];
      
      setCurrentFees(validAssignments as FeeAssignment[]);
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

  const fetchPaymentHistory = async () => {
    if (!userProfile?.id) return;
    
    try {
      const { data, error } = await supabase
        .from('fee_payments')
        .select('*')
        .eq('student_id', userProfile.id)
        .order('payment_date', { ascending: false });

      if (error) throw error;
      setPaymentHistory(data || []);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handlePayment = async () => {
    if (!selectedAssignment || paymentAmount <= 0) return;

    try {
      setLoading(true);
      
      // Record payment
      const { error } = await supabase
        .from('fee_payments')
        .insert({
          assignment_id: selectedAssignment.id,
          student_id: userProfile?.id,
          amount: paymentAmount,
          payment_method: paymentMethod,
          transaction_ref: transactionRef,
          component: paymentComponent,
          recorded_by: userProfile?.id
        });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Payment recorded successfully. Pending admin verification.",
      });

      setIsPaymentDialogOpen(false);
      setPaymentAmount(0);
      setTransactionRef('');
      setPaymentComponent('');
      fetchCurrentFees();
      fetchPaymentHistory();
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

  const handleMockPayment = async (assignment: FeeAssignment, method: string) => {
    try {
      setLoading(true);
      
      // Mock payment - record full payment
      const { error } = await supabase
        .from('fee_payments')
        .insert({
          assignment_id: assignment.id,
          student_id: userProfile?.id,
          amount: assignment.total_amount - assignment.paid_amount,
          payment_method: method,
          transaction_ref: `MOCK_${Date.now()}`,
          component: 'full_payment',
          recorded_by: userProfile?.id
        });

      if (error) throw error;

      toast({
        title: "Success",
        description: `Mock ${method.toUpperCase()} payment successful!`,
      });

      fetchCurrentFees();
      fetchPaymentHistory();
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

  const getStatusBadge = (assignment: FeeAssignment) => {
    const status = assignment.status;
    const variants: Record<string, "default" | "destructive" | "outline" | "secondary"> = {
      'paid': 'default',
      'pending': 'secondary',
      'partial': 'outline',
      'overdue': 'destructive'
    };

    const icons: Record<string, React.ReactNode> = {
      'paid': <CheckCircle className="h-3 w-3 mr-1" />,
      'pending': <Clock className="h-3 w-3 mr-1" />,
      'partial': <AlertCircle className="h-3 w-3 mr-1" />,
      'overdue': <AlertCircle className="h-3 w-3 mr-1" />
    };

    return (
      <Badge variant={variants[status] || 'default'} className="flex items-center">
        {icons[status]}
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  const getDueDays = (dueDate: string) => {
    const due = new Date(dueDate);
    const today = new Date();
    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const getPaymentProgress = (assignment: FeeAssignment) => {
    const totalWithPenalty = assignment.total_amount + assignment.penalty_amount;
    const progress = totalWithPenalty > 0 ? (assignment.paid_amount / totalWithPenalty) * 100 : 0;
    return Math.min(progress, 100);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Fee Management</h1>
          <p className="text-muted-foreground">View and pay your academic fees</p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="current">Current Fees</TabsTrigger>
            <TabsTrigger value="history">Payment History</TabsTrigger>
          </TabsList>

          {/* Current Fees Tab */}
          <TabsContent value="current" className="space-y-4">
            {currentFees.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <CreditCard className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Fee Assignments</h3>
                  <p className="text-muted-foreground">You don't have any fee assignments yet</p>
                </CardContent>
              </Card>
            ) : (
              currentFees.map((assignment) => {
                const dueDays = getDueDays(assignment.fee_structures?.due_date || '');
                const progress = getPaymentProgress(assignment);
                const remaining = assignment.total_amount + assignment.penalty_amount - assignment.paid_amount;

                return (
                  <Card key={assignment.id}>
                    <CardHeader>
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="flex items-center gap-2">
                            {assignment.fee_structures?.program} - Batch {assignment.fee_structures?.batch_year}
                            {getStatusBadge(assignment)}
                          </CardTitle>
                          <CardDescription>
                            Due: {new Date(assignment.fee_structures?.due_date || '').toLocaleDateString()}
                            {dueDays >= 0 ? ` (${dueDays} days remaining)` : ` (${Math.abs(dueDays)} days overdue)`}
                          </CardDescription>
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-muted-foreground">Total Amount</p>
                          <p className="text-2xl font-bold">₹{assignment.total_amount.toLocaleString()}</p>
                          {assignment.penalty_amount > 0 && (
                            <p className="text-sm text-destructive">+ ₹{assignment.penalty_amount.toLocaleString()} penalty</p>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {/* Payment Progress */}
                      <div className="space-y-2 mb-6">
                        <div className="flex justify-between text-sm">
                          <span>Payment Progress</span>
                          <span>₹{assignment.paid_amount.toLocaleString()} / ₹{(assignment.total_amount + assignment.penalty_amount).toLocaleString()}</span>
                        </div>
                        <Progress value={progress} className="h-2" />
                      </div>

                      {/* Fee Components */}
                      {assignment.fee_structures?.fee_components && (
                        <div className="mb-6">
                          <h4 className="font-semibold mb-3">Fee Breakdown</h4>
                          <div className="space-y-2">
                            {assignment.fee_structures.fee_components.map((component) => (
                              <div key={component.id} className="flex justify-between items-center py-2 px-3 bg-muted/50 rounded">
                                <div className="flex items-center gap-2">
                                  <span className="capitalize">{component.component_type.replace('_', ' ')}</span>
                                  <Badge variant={component.is_mandatory ? 'default' : 'secondary'} className="text-xs">
                                    {component.is_mandatory ? 'Required' : 'Optional'}
                                  </Badge>
                                </div>
                                <span className="font-medium">₹{component.amount.toLocaleString()}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Payment Actions */}
                      {remaining > 0 && (
                        <div className="flex flex-wrap gap-2 pt-4 border-t">
                          <Button
                            onClick={() => handleMockPayment(assignment, 'upi')}
                            disabled={loading}
                            className="flex-1 min-w-32"
                          >
                            <CreditCard className="h-4 w-4 mr-2" />
                            Pay via UPI (Mock)
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => handleMockPayment(assignment, 'razorpay')}
                            disabled={loading}
                            className="flex-1 min-w-32"
                          >
                            <DollarSign className="h-4 w-4 mr-2" />
                            Razorpay (Mock)
                          </Button>
                          <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
                            <DialogTrigger asChild>
                              <Button
                                variant="outline"
                                onClick={() => setSelectedAssignment(assignment)}
                                className="flex-1 min-w-32"
                              >
                                <Upload className="h-4 w-4 mr-2" />
                                Manual Payment
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-md">
                              <DialogHeader>
                                <DialogTitle>Record Manual Payment</DialogTitle>
                                <DialogDescription>
                                  Enter payment details for verification
                                </DialogDescription>
                              </DialogHeader>
                              <div className="space-y-4">
                                <div>
                                  <Label htmlFor="payment_method">Payment Method</Label>
                                  <select
                                    id="payment_method"
                                    value={paymentMethod}
                                    onChange={(e) => setPaymentMethod(e.target.value)}
                                    className="w-full p-2 border rounded"
                                  >
                                    <option value="bank_transfer">Bank Transfer</option>
                                    <option value="check">Check</option>
                                    <option value="cash">Cash</option>
                                    <option value="dd">Demand Draft</option>
                                  </select>
                                </div>
                                <div>
                                  <Label htmlFor="amount">Amount (₹)</Label>
                                  <Input
                                    id="amount"
                                    type="number"
                                    min="0"
                                    max={remaining}
                                    value={paymentAmount}
                                    onChange={(e) => setPaymentAmount(parseFloat(e.target.value))}
                                  />
                                </div>
                                <div>
                                  <Label htmlFor="transaction_ref">Transaction Reference</Label>
                                  <Input
                                    id="transaction_ref"
                                    value={transactionRef}
                                    onChange={(e) => setTransactionRef(e.target.value)}
                                    placeholder="UTR / Check No / Receipt No"
                                  />
                                </div>
                                <div>
                                  <Label htmlFor="component">Component</Label>
                                  <Input
                                    id="component"
                                    value={paymentComponent}
                                    onChange={(e) => setPaymentComponent(e.target.value)}
                                    placeholder="e.g., Tuition Fee, Exam Fee"
                                  />
                                </div>
                                <div className="flex justify-between pt-4">
                                  <Button variant="outline" onClick={() => setIsPaymentDialogOpen(false)}>
                                    Cancel
                                  </Button>
                                  <Button onClick={handlePayment} disabled={loading || paymentAmount <= 0}>
                                    Record Payment
                                  </Button>
                                </div>
                              </div>
                            </DialogContent>
                          </Dialog>
                        </div>
                      )}

                      {remaining === 0 && (
                        <div className="flex items-center gap-2 pt-4 border-t text-primary">
                          <CheckCircle className="h-5 w-5" />
                          <span className="font-medium">All fees paid!</span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })
            )}
          </TabsContent>

          {/* Payment History Tab */}
          <TabsContent value="history">
            <Card>
              <CardHeader>
                <CardTitle>Payment History</CardTitle>
                <CardDescription>View all your fee payments</CardDescription>
              </CardHeader>
              <CardContent>
                {paymentHistory.length === 0 ? (
                  <div className="text-center py-8">
                    <Receipt className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Payment History</h3>
                    <p className="text-muted-foreground">You haven't made any payments yet</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Component</TableHead>
                        <TableHead>Method</TableHead>
                        <TableHead>Reference</TableHead>
                        <TableHead>Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paymentHistory.map((payment) => (
                        <TableRow key={payment.id}>
                          <TableCell>{new Date(payment.payment_date).toLocaleDateString()}</TableCell>
                          <TableCell className="capitalize">{payment.component.replace('_', ' ')}</TableCell>
                          <TableCell className="capitalize">{payment.payment_method.replace('_', ' ')}</TableCell>
                          <TableCell>{payment.transaction_ref || 'N/A'}</TableCell>
                          <TableCell className="font-medium">₹{payment.amount.toLocaleString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default StudentFeeManagement;