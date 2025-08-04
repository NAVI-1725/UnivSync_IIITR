import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FileText, Clock, CheckCircle, XCircle, User, Calendar, MapPin } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useRoleTheme } from '@/hooks/useRoleTheme';
import { toast } from '@/hooks/use-toast';

interface RoomRequest {
  id: string;
  student_id: string;
  request_type: string;
  reason?: string;
  status: string;
  submitted_at: string;
  processed_at?: string;
  rejection_reason?: string;
  current_room_id?: string;
  academic_year: number;
  profiles?: {
    full_name: string;
    user_id_custom: string;
    email: string;
  };
  current_allocation?: {
    room_id: string;
    hostel_rooms?: {
      room_number: string;
      hostel_blocks?: {
        id?: string;
        name: string;
      };
    };
  };
}

const RoomRequests = () => {
  useRoleTheme();
  const { userProfile } = useAuth();
  const [requests, setRequests] = useState<RoomRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingRequest, setProcessingRequest] = useState<string | null>(null);
  const [isRejectDialogOpen, setIsRejectDialogOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<RoomRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  useEffect(() => {
    fetchRoomRequests();
  }, [userProfile?.id]);

  const fetchRoomRequests = async () => {
    if (!userProfile?.id) return;
    
    try {
      setLoading(true);
      
      // Get warden's assigned hostel blocks
      const { data: assignments } = await supabase
        .from('hostel_staff_assignments')
        .select('hostel_block_id')
        .eq('staff_id', userProfile.id)
        .eq('is_active', true);

      if (!assignments || assignments.length === 0) {
        setRequests([]);
        return;
      }

      const blockIds = assignments.map(a => a.hostel_block_id);

      // Fetch room requests for students in these blocks
      const { data: roomRequests, error } = await supabase
        .from('room_requests')
        .select(`
          *,
          profiles(
            full_name,
            user_id_custom,
            email
          )
        `)
        .order('submitted_at', { ascending: false });

      if (error) throw error;

      // Get current allocations for students with change requests
      const requestsWithCurrentRoomIds = roomRequests?.filter(r => r.current_room_id) || [];
      let currentAllocations: any[] = [];
      
      if (requestsWithCurrentRoomIds.length > 0) {
        const { data: allocations } = await supabase
          .from('room_allocations')
          .select(`
            id,
            room_id,
            student_id,
            hostel_rooms(
              room_number,
              hostel_blocks(id, name)
            )
          `)
          .in('id', requestsWithCurrentRoomIds.map(r => r.current_room_id));
        
        currentAllocations = allocations || [];
      }

      // Combine requests with allocation data
      const requestsWithAllocations = roomRequests?.map(request => {
        const allocation = currentAllocations.find(a => a.id === request.current_room_id);
        return {
          id: request.id,
          student_id: request.student_id,
          request_type: request.request_type,
          reason: request.reason,
          status: request.status,
          submitted_at: request.submitted_at,
          processed_at: request.processed_at,
          rejection_reason: request.rejection_reason,
          current_room_id: request.current_room_id,
          academic_year: request.academic_year,
          profiles: request.profiles && !('error' in request.profiles) ? request.profiles : undefined,
          current_allocation: allocation
        } as RoomRequest;
      }) || [];

      // Filter requests based on warden's assigned blocks  
      const filteredRequests = requestsWithAllocations.filter(request => {
        // For new requests (no current room), show all
        if (!request.current_room_id) return true;
        
        // For change requests, check if current room is in warden's blocks
        const currentRoomBlockId = request.current_allocation?.hostel_rooms?.hostel_blocks?.id;
        return currentRoomBlockId && blockIds.includes(currentRoomBlockId);
      });

      setRequests(filteredRequests);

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

  const handleApprove = async (request: RoomRequest) => {
    if (!userProfile?.id) return;
    
    try {
      setProcessingRequest(request.id);

      // Update request status
      const { error: updateError } = await supabase
        .from('room_requests')
        .update({
          status: 'approved',
          processed_at: new Date().toISOString(),
          processed_by: userProfile.id
        })
        .eq('id', request.id);

      if (updateError) throw updateError;

      // Send notification to student
      try {
        await supabase.functions.invoke('send-room-notification', {
          body: {
            studentId: request.student_id,
            action: 'approve'
          }
        });
      } catch (notificationError) {
        console.warn('Failed to send notification:', notificationError);
      }

      toast({
        title: "Success",
        description: "Room request approved successfully",
      });

      fetchRoomRequests();

    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setProcessingRequest(null);
    }
  };

  const handleReject = async () => {
    if (!selectedRequest || !userProfile?.id) return;
    
    try {
      setProcessingRequest(selectedRequest.id);

      // Update request status
      const { error: updateError } = await supabase
        .from('room_requests')
        .update({
          status: 'rejected',
          processed_at: new Date().toISOString(),
          processed_by: userProfile.id,
          rejection_reason: rejectionReason.trim() || undefined
        })
        .eq('id', selectedRequest.id);

      if (updateError) throw updateError;

      // Send notification to student
      try {
        await supabase.functions.invoke('send-room-notification', {
          body: {
            studentId: selectedRequest.student_id,
            action: 'reject',
            rejectionReason: rejectionReason.trim() || undefined
          }
        });
      } catch (notificationError) {
        console.warn('Failed to send notification:', notificationError);
      }

      toast({
        title: "Success",
        description: "Room request rejected",
      });

      setIsRejectDialogOpen(false);
      setSelectedRequest(null);
      setRejectionReason('');
      fetchRoomRequests();

    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setProcessingRequest(null);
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

  const filteredRequests = (status: string) => {
    return requests.filter(request => request.status === status);
  };

  const RequestCard = ({ request }: { request: RoomRequest }) => (
    <Card key={request.id} className="relative">
      <CardContent className="pt-6">
        <div className="flex justify-between items-start mb-4">
          <div className="flex items-start gap-3">
            <div className="mt-1">
              {request.request_type === 'change' ? (
                <FileText className="h-5 w-5 text-primary" />
              ) : (
                <MapPin className="h-5 w-5 text-muted-foreground" />
              )}
            </div>
            <div>
              <h3 className="font-semibold">{getRequestTypeLabel(request.request_type)}</h3>
              <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                <User className="h-3 w-3" />
                <span>{request.profiles?.full_name} ({request.profiles?.user_id_custom})</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-3 w-3" />
                <span>Submitted on {new Date(request.submitted_at).toLocaleDateString()}</span>
              </div>
              {request.processed_at && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="h-3 w-3" />
                  <span>Processed on {new Date(request.processed_at).toLocaleDateString()}</span>
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            {getStatusBadge(request.status)}
          </div>
        </div>
        
        {request.current_allocation?.hostel_rooms && (
          <div className="mb-4 p-3 bg-muted/50 rounded-lg">
            <p className="text-sm font-medium mb-1">Current Room:</p>
            <p className="text-sm text-muted-foreground">
              {request.current_allocation.hostel_rooms.room_number} - {request.current_allocation.hostel_rooms.hostel_blocks?.name}
            </p>
          </div>
        )}
        
        {request.reason && (
          <div className="mb-4">
            <p className="text-sm font-medium mb-1">Reason:</p>
            <p className="text-sm text-muted-foreground">{request.reason}</p>
          </div>
        )}
        
        {request.rejection_reason && (
          <div className="bg-destructive/10 border border-destructive/20 p-3 rounded-lg mb-4">
            <p className="text-sm font-medium text-destructive mb-1">Rejection Reason:</p>
            <p className="text-sm text-destructive">{request.rejection_reason}</p>
          </div>
        )}

        {request.status === 'pending' && (
          <div className="flex gap-2 pt-4 border-t">
            <Button
              onClick={() => handleApprove(request)}
              disabled={processingRequest === request.id}
              className="flex-1"
            >
              <CheckCircle className="h-4 w-4 mr-2" />
              Approve
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setSelectedRequest(request);
                setIsRejectDialogOpen(true);
              }}
              disabled={processingRequest === request.id}
              className="flex-1"
            >
              <XCircle className="h-4 w-4 mr-2" />
              Reject
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );

  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <Clock className="h-8 w-8 animate-spin mx-auto mb-4 text-muted-foreground" />
            <p className="text-muted-foreground">Loading room requests...</p>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Room Requests</h1>
          <p className="text-muted-foreground">Review and process hostel room requests</p>
        </div>

        <Tabs defaultValue="pending" className="space-y-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="pending">
              Pending ({filteredRequests('pending').length})
            </TabsTrigger>
            <TabsTrigger value="approved">
              Approved ({filteredRequests('approved').length})
            </TabsTrigger>
            <TabsTrigger value="rejected">
              Rejected ({filteredRequests('rejected').length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pending" className="space-y-4">
            {filteredRequests('pending').length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Pending Requests</h3>
                  <p className="text-muted-foreground">All room requests have been processed</p>
                </CardContent>
              </Card>
            ) : (
              filteredRequests('pending').map(request => (
                <RequestCard key={request.id} request={request} />
              ))
            )}
          </TabsContent>

          <TabsContent value="approved" className="space-y-4">
            {filteredRequests('approved').length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <CheckCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Approved Requests</h3>
                  <p className="text-muted-foreground">No room requests have been approved yet</p>
                </CardContent>
              </Card>
            ) : (
              filteredRequests('approved').map(request => (
                <RequestCard key={request.id} request={request} />
              ))
            )}
          </TabsContent>

          <TabsContent value="rejected" className="space-y-4">
            {filteredRequests('rejected').length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <XCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Rejected Requests</h3>
                  <p className="text-muted-foreground">No room requests have been rejected</p>
                </CardContent>
              </Card>
            ) : (
              filteredRequests('rejected').map(request => (
                <RequestCard key={request.id} request={request} />
              ))
            )}
          </TabsContent>
        </Tabs>

        {/* Rejection Dialog */}
        <Dialog open={isRejectDialogOpen} onOpenChange={setIsRejectDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Reject Room Request</DialogTitle>
              <DialogDescription>
                Provide a reason for rejecting this room request
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="rejection-reason">Rejection Reason (Optional)</Label>
                <Textarea
                  id="rejection-reason"
                  placeholder="Explain why this request is being rejected..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  rows={3}
                />
              </div>
              <div className="flex justify-between pt-4">
                <Button variant="outline" onClick={() => setIsRejectDialogOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  variant="destructive"
                  onClick={handleReject}
                  disabled={!selectedRequest || processingRequest === selectedRequest?.id}
                >
                  Reject Request
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
};

export default RoomRequests;