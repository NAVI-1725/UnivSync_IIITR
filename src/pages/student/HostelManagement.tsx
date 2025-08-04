import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useRoleTheme } from '@/hooks/useRoleTheme';
import { toast } from '@/hooks/use-toast';
import { 
  Home, 
  MapPin, 
  Users, 
  Clock, 
  CheckCircle, 
  XCircle, 
  AlertCircle,
  Building,
  User,
  Calendar,
  Phone
} from 'lucide-react';

interface RoomAllocation {
  id: string;
  room_id: string;
  room: {
    id: string;
    room_number: string;
    floor_number: number;
    capacity: number;
    hostel_block: {
      id: string;
      name: string;
      gender_type: string;
    };
  };
  allocated_at: string;
  valid_until: string;
  status: string;
}

interface Roommate {
  full_name: string;
  user_id_custom: string;
  branch: string;
  year: number;
}

interface Warden {
  full_name: string;
  phone: string;
  is_head_warden: boolean;
}

interface RoomRequest {
  id: string;
  request_type: string;
  status: string;
  reason: string;
  rejection_reason: string;
  submitted_at: string;
  processed_at: string;
}

interface HostelBlock {
  id: string;
  name: string;
  gender_type: string;
}

const HostelManagement = () => {
  const { user, userProfile } = useAuth();
  const { roleColor } = useRoleTheme();
  
  const [allocation, setAllocation] = useState<RoomAllocation | null>(null);
  const [roommates, setRoommates] = useState<Roommate[]>([]);
  const [warden, setWarden] = useState<Warden | null>(null);
  const [currentRequest, setCurrentRequest] = useState<RoomRequest | null>(null);
  const [hostelBlocks, setHostelBlocks] = useState<HostelBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [requestLoading, setRequestLoading] = useState(false);
  
  // Request form state
  const [requestForm, setRequestForm] = useState({
    preferred_block: '',
    reason: ''
  });

  useEffect(() => {
    if (user) {
      fetchHostelData();
    }
  }, [user]);

  const fetchHostelData = async () => {
    try {
      setLoading(true);
      
      // Fetch current allocation
      const { data: allocationData, error: allocationError } = await supabase
        .from('room_allocations')
        .select(`
          id,
          room_id,
          allocated_at,
          valid_until,
          status,
          room:hostel_rooms!inner(
            id,
            room_number,
            floor_number,
            capacity,
            hostel_block:hostel_blocks!inner(
              id,
              name,
              gender_type
            )
          )
        `)
        .eq('student_id', user.id)
        .eq('status', 'active')
        .maybeSingle();

      if (allocationError) throw allocationError;
      setAllocation(allocationData);

      // If allocated, fetch roommates and warden
      if (allocationData) {
        // Fetch roommates by joining with profiles table
        const { data: roommatesData, error: roommatesError } = await supabase
          .from('room_allocations')
          .select(`
            student_id
          `)
          .eq('room_id', allocationData.room_id)
          .eq('status', 'active')
          .neq('student_id', user.id);

        if (roommatesError) throw roommatesError;
        
        // Get profile details for roommates
        if (roommatesData && roommatesData.length > 0) {
          const studentIds = roommatesData.map(r => r.student_id);
          const { data: profilesData, error: profilesError } = await supabase
            .from('profiles')
            .select('full_name, user_id_custom, branch, year')
            .in('id', studentIds);
          
          if (!profilesError && profilesData) {
            setRoommates(profilesData);
          }
        }

        // Fetch warden
        const { data: wardenData, error: wardenError } = await supabase
          .from('hostel_staff_assignments')
          .select(`
            staff_id,
            is_head_warden
          `)
          .eq('hostel_block_id', allocationData.room.hostel_block.id)
          .eq('is_active', true)
          .eq('role_type', 'warden')
          .limit(1)
          .maybeSingle();

        if (wardenError) throw wardenError;
        if (wardenData) {
          // Get warden profile details
          const { data: wardenProfile, error: wardenProfileError } = await supabase
            .from('profiles')
            .select('full_name, phone')
            .eq('id', wardenData.staff_id)
            .single();
          
          if (!wardenProfileError && wardenProfile) {
            setWarden({
              full_name: wardenProfile.full_name,
              phone: wardenProfile.phone || '',
              is_head_warden: wardenData.is_head_warden
            });
          }
        }
      }

      // Fetch current request
      const { data: requestData, error: requestError } = await supabase
        .from('room_requests')
        .select('*')
        .eq('student_id', user.id)
        .order('submitted_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (requestError) throw requestError;
      setCurrentRequest(requestData);

      // Fetch available hostel blocks
      const { data: blocksData, error: blocksError } = await supabase
        .from('hostel_blocks')
        .select('id, name, gender_type')
        .eq('is_active', true);

      if (blocksError) throw blocksError;
      setHostelBlocks(blocksData || []);

    } catch (error: any) {
      console.error('Error fetching hostel data:', error);
      toast({
        title: "Error",
        description: "Failed to load hostel information",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!requestForm.reason.trim()) {
      toast({
        title: "Error",
        description: "Please provide a reason for your request",
        variant: "destructive"
      });
      return;
    }

    try {
      setRequestLoading(true);
      
      const { error } = await supabase
        .from('room_requests')
        .insert({
          student_id: user.id,
          request_type: 'new_allocation',
          reason: requestForm.reason,
          priority_rooms: requestForm.preferred_block ? [requestForm.preferred_block] : [],
          status: 'pending'
        });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Your hostel request has been submitted successfully",
      });

      // Reset form and refresh data
      setRequestForm({ preferred_block: '', reason: '' });
      fetchHostelData();

    } catch (error: any) {
      console.error('Error submitting request:', error);
      toast({
        title: "Error",
        description: "Failed to submit hostel request",
        variant: "destructive"
      });
    } finally {
      setRequestLoading(false);
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Hostel Management</h1>
            <p className="text-muted-foreground">Manage your hostel accommodation</p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        </div>
      </AppLayout>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="text-yellow-600"><Clock className="w-3 h-3 mr-1" />Pending</Badge>;
      case 'approved':
        return <Badge variant="outline" className="text-green-600"><CheckCircle className="w-3 h-3 mr-1" />Approved</Badge>;
      case 'rejected':
        return <Badge variant="outline" className="text-red-600"><XCircle className="w-3 h-3 mr-1" />Rejected</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Hostel Management</h1>
          <p className="text-muted-foreground">Manage your hostel accommodation</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Current Allocation */}
          <Card className="h-fit">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Home className="w-5 h-5" />
                Current Allocation
              </CardTitle>
              <CardDescription>Your hostel room details</CardDescription>
            </CardHeader>
            <CardContent>
              {allocation ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">Block</Label>
                      <p className="font-semibold">{allocation.room.hostel_block.name}</p>
                    </div>
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">Room</Label>
                      <p className="font-semibold">{allocation.room.room_number}</p>
                    </div>
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">Floor</Label>
                      <p className="font-semibold">{allocation.room.floor_number}</p>
                    </div>
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">Capacity</Label>
                      <p className="font-semibold">{allocation.room.capacity} students</p>
                    </div>
                  </div>

                  {roommates.length > 0 && (
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">Roommates</Label>
                      <div className="mt-2 space-y-2">
                        {roommates.map((roommate, index) => (
                          <div key={index} className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                            <User className="w-4 h-4 text-muted-foreground" />
                            <div>
                              <p className="font-medium">{roommate.full_name}</p>
                              <p className="text-sm text-muted-foreground">
                                {roommate.user_id_custom} • {roommate.branch} • Year {roommate.year}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {warden && (
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">Warden</Label>
                      <div className="mt-2 flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                        <Building className="w-4 h-4 text-muted-foreground" />
                        <div>
                          <p className="font-medium">
                            {warden.full_name}
                            {warden.is_head_warden && <Badge variant="secondary" className="ml-2">Head</Badge>}
                          </p>
                          {warden.phone && (
                            <p className="text-sm text-muted-foreground flex items-center gap-1">
                              <Phone className="w-3 h-3" />
                              {warden.phone}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="w-4 h-4" />
                    Allocated on {new Date(allocation.allocated_at).toLocaleDateString()}
                  </div>
                </div>
              ) : (
                <div className="text-center py-8">
                  <MapPin className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Room Allocated</h3>
                  <p className="text-muted-foreground mb-4">You don't have a hostel room allocated yet</p>
                  {!currentRequest && (
                    <p className="text-sm text-muted-foreground">Submit a request to get a room</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Request Status or New Request */}
          <Card className="h-fit">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5" />
                {currentRequest ? 'Request Status' : 'Request Room'}
              </CardTitle>
              <CardDescription>
                {currentRequest ? 'Track your hostel request' : 'Submit a new hostel request'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {currentRequest ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Status</span>
                    {getStatusBadge(currentRequest.status)}
                  </div>
                  
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Request Type</Label>
                    <p className="capitalize">{currentRequest.request_type.replace('_', ' ')}</p>
                  </div>

                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Reason</Label>
                    <p className="text-sm">{currentRequest.reason}</p>
                  </div>

                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Submitted</Label>
                    <p className="text-sm">{new Date(currentRequest.submitted_at).toLocaleString()}</p>
                  </div>

                  {currentRequest.rejection_reason && (
                    <Alert variant="destructive">
                      <XCircle className="h-4 w-4" />
                      <AlertDescription>
                        <strong>Rejection Reason:</strong> {currentRequest.rejection_reason}
                      </AlertDescription>
                    </Alert>
                  )}

                  {currentRequest.processed_at && (
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">Processed</Label>
                      <p className="text-sm">{new Date(currentRequest.processed_at).toLocaleString()}</p>
                    </div>
                  )}
                </div>
              ) : !allocation ? (
                <form onSubmit={handleRequestSubmit} className="space-y-4">
                  <div>
                    <Label htmlFor="preferred_block">Preferred Block (Optional)</Label>
                    <Select value={requestForm.preferred_block} onValueChange={(value) => 
                      setRequestForm(prev => ({ ...prev, preferred_block: value }))
                    }>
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

                  <div>
                    <Label htmlFor="reason">Reason for Request *</Label>
                    <Textarea
                      id="reason"
                      placeholder="Please explain why you need hostel accommodation..."
                      value={requestForm.reason}
                      onChange={(e) => setRequestForm(prev => ({ ...prev, reason: e.target.value }))}
                      required
                    />
                  </div>

                  <Button 
                    type="submit" 
                    className="w-full" 
                    disabled={requestLoading}
                  >
                    {requestLoading ? 'Submitting...' : 'Submit Request'}
                  </Button>
                </form>
              ) : (
                <div className="text-center py-8">
                  <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Room Allocated</h3>
                  <p className="text-muted-foreground">You already have a room allocated</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Hostel Blocks Directory */}
        {hostelBlocks.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building className="w-5 h-5" />
                Hostel Directory
              </CardTitle>
              <CardDescription>Available hostel blocks</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {hostelBlocks.map((block) => (
                  <div key={block.id} className="p-4 border rounded-lg">
                    <h4 className="font-semibold">{block.name}</h4>
                    <p className="text-sm text-muted-foreground capitalize">{block.gender_type}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
};

export default HostelManagement;