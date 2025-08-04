import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RotateCcw, History, AlertCircle, Plus, Clock, CheckCircle, XCircle, Calendar, FileText, User } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useRoleTheme } from '@/hooks/useRoleTheme';
import { toast } from '@/hooks/use-toast';

interface RoomAllocation {
  id: string;
  room_number: string;
  hostel_name: string;
  allocated_at: string;
  status: string;
}

interface RoomRequest {
  id: string;
  request_type: string;
  status: string;
  submitted_at: string;
  processed_at?: string;
  rejection_reason?: string;
  reason?: string;
  preferred_block?: string;
  preferred_roommates?: string[];
}

interface HostelBlock {
  id: string;
  name: string;
  gender_type: string;
}

const HostelRequests = () => {
  useRoleTheme();
  const { userProfile } = useAuth();
  const [currentAllocation, setCurrentAllocation] = useState<RoomAllocation | null>(null);
  const [roomRequests, setRoomRequests] = useState<RoomRequest[]>([]);
  const [hostelBlocks, setHostelBlocks] = useState<HostelBlock[]>([]);
  const [isChangeRequestDialogOpen, setIsChangeRequestDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hasPendingRequest, setHasPendingRequest] = useState(false);

  const [newChangeRequest, setNewChangeRequest] = useState({
    reason: '',
    preferred_block: '',
    preferred_roommates: [] as string[]
  });

  useEffect(() => {
    fetchStudentData();
  }, [userProfile?.id]);

  const fetchStudentData = async () => {
    if (!userProfile?.id) return;
    
    try {
      setLoading(true);
      
      // Fetch current room allocation
      const { data: allocation } = await supabase
        .from('room_allocations')
        .select(`
          *,
          hostel_rooms(
            room_number,
            hostel_blocks(name)
          )
        `)
        .eq('student_id', userProfile.id)
        .eq('status', 'active')
        .maybeSingle();

      if (allocation) {
        setCurrentAllocation({
          id: allocation.id,
          room_number: allocation.hostel_rooms?.room_number || '',
          hostel_name: allocation.hostel_rooms?.hostel_blocks?.name || '',
          allocated_at: allocation.allocated_at,
          status: allocation.status
        });
      }

      // Fetch room requests (all history)
      const { data: requests } = await supabase
        .from('room_requests')
        .select('*')
        .eq('student_id', userProfile.id)
        .order('submitted_at', { ascending: false });

      setRoomRequests(requests || []);

      // Check for pending requests
      const pendingRequest = requests?.find(req => req.status === 'pending');
      setHasPendingRequest(!!pendingRequest);

      // Fetch hostel blocks for change requests
      const { data: blocks } = await supabase
        .from('hostel_blocks')
        .select('id, name, gender_type')
        .eq('is_active', true)
        .order('name');

      setHostelBlocks(blocks || []);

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

  const handleChangeRequest = async () => {
    if (!userProfile?.id || !currentAllocation) return;

    try {
      setLoading(true);

      const { error } = await supabase
        .from('room_requests')
        .insert({
          student_id: userProfile.id,
          request_type: 'change',
          reason: newChangeRequest.reason,
          preferred_roommates: newChangeRequest.preferred_roommates,
          current_room_id: currentAllocation.id
        });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Room change request submitted successfully",
      });

      setIsChangeRequestDialogOpen(false);
      setNewChangeRequest({
        reason: '',
        preferred_block: '',
        preferred_roommates: []
      });
      fetchStudentData();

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

  const getRequestTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      'preference': 'Initial Room Request',
      'change': 'Room Change Request',
      'reallocation': 'Reallocation Request'
    };
    return labels[type] || type;
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "destructive" | "outline" | "secondary"> = {
      'pending': 'default',
      'approved': 'default',
      'rejected': 'destructive',
      'processed': 'outline'
    };
    
    const icons: Record<string, React.ReactNode> = {
      'pending': <Clock className="h-3 w-3 mr-1" />,
      'approved': <CheckCircle className="h-3 w-3 mr-1" />,
      'rejected': <XCircle className="h-3 w-3 mr-1" />,
      'processed': <CheckCircle className="h-3 w-3 mr-1" />
    };

    return (
      <Badge variant={variants[status] || 'default'} className="flex items-center">
        {icons[status]}
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Room Change Requests</h1>
          <p className="text-muted-foreground">Request room changes and view your request history</p>
        </div>

        {/* Current Room Status & Change Request */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <RotateCcw className="h-5 w-5 text-primary" />
              Request Room Change
            </CardTitle>
            <CardDescription>
              Submit a request to change your current room allocation
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!currentAllocation ? (
              <div className="text-center py-8">
                <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Room Allocated</h3>
                <p className="text-muted-foreground">You need a current room allocation to request a room change</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
                  <div>
                    <p className="text-sm text-muted-foreground">Current Room</p>
                    <p className="font-semibold">{currentAllocation.room_number}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Current Block</p>
                    <p className="font-semibold">{currentAllocation.hostel_name}</p>
                  </div>
                </div>
                
                {hasPendingRequest ? (
                  <div className="flex items-center gap-2 p-4 bg-primary/10 rounded-lg">
                    <Clock className="h-5 w-5 text-primary" />
                    <div>
                      <p className="font-medium">Request Pending</p>
                      <p className="text-sm text-muted-foreground">You have a pending room change request under review</p>
                    </div>
                  </div>
                ) : (
                  <Dialog open={isChangeRequestDialogOpen} onOpenChange={setIsChangeRequestDialogOpen}>
                    <DialogTrigger asChild>
                      <Button className="w-full">
                        <Plus className="h-4 w-4 mr-2" />
                        Request Room Change
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-md">
                      <DialogHeader>
                        <DialogTitle>Room Change Request</DialogTitle>
                        <DialogDescription>
                          Submit a request to change your current room
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="reason">Reason for Change</Label>
                          <Textarea
                            id="reason"
                            placeholder="Explain why you need to change rooms..."
                            value={newChangeRequest.reason}
                            onChange={(e) => setNewChangeRequest({ ...newChangeRequest, reason: e.target.value })}
                            rows={3}
                          />
                        </div>
                        <div>
                          <Label htmlFor="preferred_block">Preferred Block (Optional)</Label>
                          <Select 
                            value={newChangeRequest.preferred_block} 
                            onValueChange={(value) => setNewChangeRequest({ ...newChangeRequest, preferred_block: value })}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select preferred block" />
                            </SelectTrigger>
                            <SelectContent>
                              {hostelBlocks.map((block) => (
                                <SelectItem key={block.id} value={block.id}>
                                  {block.name} ({block.gender_type})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="flex justify-between pt-4">
                          <Button variant="outline" onClick={() => setIsChangeRequestDialogOpen(false)}>
                            Cancel
                          </Button>
                          <Button 
                            onClick={handleChangeRequest}
                            disabled={!newChangeRequest.reason.trim() || loading}
                          >
                            Submit Request
                          </Button>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Request History */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              Request History
            </CardTitle>
            <CardDescription>
              View all your previous room requests and their status
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {roomRequests.map((request, index) => (
                <Card key={request.id} className="relative">
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex items-start gap-3">
                        <div className="mt-1">
                          {request.request_type === 'change' ? (
                            <RotateCcw className="h-4 w-4 text-primary" />
                          ) : (
                            <FileText className="h-4 w-4 text-muted-foreground" />
                          )}
                        </div>
                        <div>
                          <h3 className="font-semibold">{getRequestTypeLabel(request.request_type)}</h3>
                          <p className="text-sm text-muted-foreground">
                            Submitted on {new Date(request.submitted_at).toLocaleDateString()}
                          </p>
                          {request.processed_at && (
                            <p className="text-sm text-muted-foreground">
                              Processed on {new Date(request.processed_at).toLocaleDateString()}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        {getStatusBadge(request.status)}
                        {index === 0 && request.status === 'pending' && (
                          <Badge variant="outline" className="text-xs">Latest</Badge>
                        )}
                      </div>
                    </div>
                    
                    {request.reason && (
                      <div className="mb-4">
                        <p className="text-sm font-medium mb-1">Reason:</p>
                        <p className="text-sm text-muted-foreground">{request.reason}</p>
                      </div>
                    )}
                    
                    {request.rejection_reason && (
                      <div className="bg-destructive/10 border border-destructive/20 p-3 rounded-lg">
                        <p className="text-sm font-medium text-destructive mb-1">Rejection Reason:</p>
                        <p className="text-sm text-destructive">{request.rejection_reason}</p>
                      </div>
                    )}
                    
                    {request.status === 'approved' && (
                      <div className="bg-primary/10 border border-primary/20 p-3 rounded-lg">
                        <p className="text-sm font-medium text-primary">Request Approved</p>
                        <p className="text-sm text-muted-foreground">Your room change has been approved. You will be notified about your new room allocation.</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
              
              {roomRequests.length === 0 && (
                <Card>
                  <CardContent className="text-center py-12">
                    <History className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Request History</h3>
                    <p className="text-muted-foreground">You haven't submitted any room requests yet</p>
                  </CardContent>
                </Card>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};

export default HostelRequests;