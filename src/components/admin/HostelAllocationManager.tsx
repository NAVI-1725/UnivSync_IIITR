import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { Plus, Settings, Users, Upload, Download, Eye, Trash2, Send, AlertTriangle } from 'lucide-react';
import { format } from 'date-fns';

interface AllocationSession {
  id: string;
  session_name: string;
  description: string;
  target_branch: string;
  target_year: number;
  target_gender: string;
  status: string;
  registration_start_date: string;
  registration_end_date: string;
  auto_close_on_full: boolean;
  max_allocations: number;
  current_allocations: number;
  created_at: string;
  published_at: string;
}

interface HostelBlock {
  id: string;
  name: string;
  gender_type: string;
  total_floors: number;
  rooms_per_floor: number;
  is_active: boolean;
}

interface Room {
  id: string;
  room_number: string;
  capacity: number;
  current_occupancy: number;
  allocated_capacity: number;
  floor_number: number;
  hostel_blocks: { name: string };
}

interface AvailableRoom {
  room_id: string;
  room_number: string;
  hostel_name: string;
  capacity: number;
  allocated: number;
  available: number;
}

export default function HostelAllocationManager() {
  const { userProfile } = useAuth();
  const [sessions, setSessions] = useState<AllocationSession[]>([]);
  const [hostels, setHostels] = useState<HostelBlock[]>([]);
  const [selectedSession, setSelectedSession] = useState<string>('');
  const [availableRooms, setAvailableRooms] = useState<AvailableRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const [newSession, setNewSession] = useState({
    session_name: '',
    description: '',
    target_branch: '',
    target_year: new Date().getFullYear(),
    target_gender: 'mixed',
    registration_start_date: '',
    registration_end_date: '',
    auto_close_on_full: true,
    max_allocations: null,
    selected_hostels: [] as string[]
  });

  useEffect(() => {
    fetchSessions();
    fetchHostels();
  }, []);

  useEffect(() => {
    if (selectedSession) {
      fetchAvailableRooms(selectedSession);
    }
  }, [selectedSession]);

  const fetchSessions = async () => {
    try {
      const { data, error } = await supabase
        .from('hostel_allocation_sessions')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSessions(data || []);
    } catch (error) {
      console.error('Error fetching sessions:', error);
      toast({
        title: "Error",
        description: "Failed to fetch allocation sessions",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchHostels = async () => {
    try {
      const { data, error } = await supabase
        .from('hostel_blocks')
        .select('*')
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      setHostels(data || []);
    } catch (error) {
      console.error('Error fetching hostels:', error);
    }
  };

  const fetchAvailableRooms = async (sessionId: string) => {
    try {
      const { data, error } = await supabase
        .rpc('get_available_rooms_for_session', { p_session_id: sessionId });

      if (error) throw error;
      setAvailableRooms(data || []);
    } catch (error) {
      console.error('Error fetching available rooms:', error);
    }
  };

  const createSession = async () => {
    try {
      if (!newSession.session_name || !newSession.target_branch || !newSession.target_year) {
        toast({
          title: "Validation Error",
          description: "Please fill in all required fields",
          variant: "destructive",
        });
        return;
      }

      const { data: session, error: sessionError } = await supabase
        .from('hostel_allocation_sessions')
        .insert({
          session_name: newSession.session_name,
          description: newSession.description,
          target_branch: newSession.target_branch as any,
          target_year: newSession.target_year,
          target_gender: newSession.target_gender,
          registration_start_date: newSession.registration_start_date || null,
          registration_end_date: newSession.registration_end_date || null,
          auto_close_on_full: newSession.auto_close_on_full,
          max_allocations: newSession.max_allocations,
          created_by: (await supabase.auth.getUser()).data.user?.id,
        })
        .select()
        .single();

      if (sessionError) throw sessionError;

      // Associate selected hostels with the session
      if (newSession.selected_hostels.length > 0) {
        const sessionHostels = newSession.selected_hostels.map(hostelId => ({
          session_id: session.id,
          hostel_block_id: hostelId,
        }));

        const { error: hostelError } = await supabase
          .from('session_hostel_blocks')
          .insert(sessionHostels);

        if (hostelError) throw hostelError;
      }

      toast({
        title: "Success",
        description: "Allocation session created successfully",
      });

      setShowCreateDialog(false);
      setNewSession({
        session_name: '',
        description: '',
        target_branch: '',
        target_year: new Date().getFullYear(),
        target_gender: 'mixed',
        registration_start_date: '',
        registration_end_date: '',
        auto_close_on_full: true,
        max_allocations: null,
        selected_hostels: []
      });
      fetchSessions();
    } catch (error) {
      console.error('Error creating session:', error);
      toast({
        title: "Error",
        description: "Failed to create allocation session",
        variant: "destructive",
      });
    }
  };

  const publishSession = async (sessionId: string) => {
    try {
      const { error } = await supabase
        .from('hostel_allocation_sessions')
        .update({
          status: 'published',
          published_at: new Date().toISOString(),
          published_by: (await supabase.auth.getUser()).data.user?.id,
        })
        .eq('id', sessionId);

      if (error) throw error;

      // Notify eligible students
      const { data, error: notifyError } = await supabase
        .rpc('notify_students_for_allocation_session', { p_session_id: sessionId });

      if (notifyError) {
        console.error('Error notifying students:', notifyError);
      } else {
        toast({
          title: "Session Published",
          description: `Session published successfully. ${data} students notified.`,
        });
      }

      fetchSessions();
    } catch (error) {
      console.error('Error publishing session:', error);
      toast({
        title: "Error",
        description: "Failed to publish session",
        variant: "destructive",
      });
    }
  };

  const closeSession = async (sessionId: string) => {
    try {
      const { error } = await supabase
        .from('hostel_allocation_sessions')
        .update({ status: 'closed' })
        .eq('id', sessionId);

      if (error) throw error;

      toast({
        title: "Session Closed",
        description: "Allocation session closed successfully",
      });

      fetchSessions();
    } catch (error) {
      console.error('Error closing session:', error);
      toast({
        title: "Error",
        description: "Failed to close session",
        variant: "destructive",
      });
    }
  };

  const deleteSession = async (sessionId: string) => {
    try {
      // Check if session has any room allocations
      const { data: allocations } = await supabase
        .from('room_allocations')
        .select('id')
        .eq('session_id', sessionId);

      if (allocations && allocations.length > 0) {
        toast({
          title: "Cannot Delete",
          description: "This session has existing room allocations. Please reset the session first.",
          variant: "destructive",
        });
        return;
      }

      // Delete the session
      const { error } = await supabase
        .from('hostel_allocation_sessions')
        .delete()
        .eq('id', sessionId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Hostel allocation session deleted successfully. This will no longer be visible to students.",
      });

      fetchSessions();
      if (selectedSession === sessionId) {
        setSelectedSession('');
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleBulkUpload = async () => {
    if (!uploadFile || !selectedSession) {
      toast({
        title: "Validation Error",
        description: "Please select a file and session",
        variant: "destructive",
      });
      return;
    }

    try {
      const fileContent = await uploadFile.text();
      const lines = fileContent.trim().split('\n');
      const headers = lines[0].toLowerCase().split(',').map(h => h.trim());
      
      // Parse CSV data into room allocations
      const roomAllocations = [];
      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map(v => v.trim());
        const allocation: any = {};
        
        headers.forEach((header, index) => {
          allocation[header] = values[index] || '';
        });
        
        roomAllocations.push({
          room_number: allocation.room_number,
          student_1_roll_no: allocation.student_1_roll_no,
          student_2_roll_no: allocation.student_2_roll_no,
          student_3_roll_no: allocation.student_3_roll_no,
          student_4_roll_no: allocation.student_4_roll_no,
        });
      }

      const { data, error } = await supabase.functions.invoke('hostel-bulk-upload', {
        body: {
          session_id: selectedSession,
          upload_type: 'room_allocation',
          room_allocations: roomAllocations,
          file_name: uploadFile.name,
        },
      });

      if (error) throw error;

      toast({
        title: "Upload Complete",
        description: `Successfully allocated ${data.successful_allocations} rooms. ${data.failed_allocations} failed.`,
      });

      setShowBulkUpload(false);
      setUploadFile(null);
      fetchAvailableRooms(selectedSession);
    } catch (error) {
      console.error('Error in bulk upload:', error);
      toast({
        title: "Upload Error",
        description: "Failed to process bulk upload",
        variant: "destructive",
      });
    }
  };

  const resetSession = async (sessionId: string) => {
    try {
      const { error } = await supabase
        .from('room_allocations')
        .delete()
        .eq('session_id', sessionId);

      if (error) throw error;

      toast({
        title: "Session Reset",
        description: "All allocations have been cleared from this session",
      });

      fetchSessions();
      if (selectedSession === sessionId) {
        fetchAvailableRooms(sessionId);
      }
    } catch (error) {
      console.error('Error resetting session:', error);
      toast({
        title: "Error",
        description: "Failed to reset session",
        variant: "destructive",
      });
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      draft: { label: 'Draft', variant: 'secondary' as const },
      published: { label: 'Published', variant: 'default' as const },
      closed: { label: 'Closed', variant: 'destructive' as const },
      archived: { label: 'Archived', variant: 'outline' as const },
    };
    
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.draft;
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64">Loading...</div>;
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Hostel Allocation Management</h1>
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Create Session
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create New Allocation Session</DialogTitle>
              <DialogDescription>
                Set up a new hostel allocation session for students
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="session_name">Session Name *</Label>
                  <Input
                    id="session_name"
                    value={newSession.session_name}
                    onChange={(e) => setNewSession(prev => ({ ...prev, session_name: e.target.value }))}
                    placeholder="e.g., Spring 2024 Allocation"
                  />
                </div>
                <div>
                  <Label htmlFor="target_branch">Branch *</Label>
                  <Select value={newSession.target_branch} onValueChange={(value) => setNewSession(prev => ({ ...prev, target_branch: value }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select branch" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cse">CSE</SelectItem>
                      <SelectItem value="ece">ECE</SelectItem>
                      <SelectItem value="me">ME</SelectItem>
                      <SelectItem value="ce">CE</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="target_year">Year *</Label>
                  <Select value={newSession.target_year.toString()} onValueChange={(value) => setNewSession(prev => ({ ...prev, target_year: parseInt(value) }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1st Year</SelectItem>
                      <SelectItem value="2">2nd Year</SelectItem>
                      <SelectItem value="3">3rd Year</SelectItem>
                      <SelectItem value="4">4th Year</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="target_gender">Gender</Label>
                  <Select value={newSession.target_gender} onValueChange={(value) => setNewSession(prev => ({ ...prev, target_gender: value }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mixed">Mixed</SelectItem>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={newSession.description}
                  onChange={(e) => setNewSession(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Optional description for this allocation session"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="start_date">Registration Start</Label>
                  <Input
                    id="start_date"
                    type="datetime-local"
                    value={newSession.registration_start_date}
                    onChange={(e) => setNewSession(prev => ({ ...prev, registration_start_date: e.target.value }))}
                  />
                </div>
                <div>
                  <Label htmlFor="end_date">Registration End</Label>
                  <Input
                    id="end_date"
                    type="datetime-local"
                    value={newSession.registration_end_date}
                    onChange={(e) => setNewSession(prev => ({ ...prev, registration_end_date: e.target.value }))}
                  />
                </div>
              </div>

              <div>
                <Label>Select Hostels</Label>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {hostels.map(hostel => (
                    <div key={hostel.id} className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        id={`hostel-${hostel.id}`}
                        checked={newSession.selected_hostels.includes(hostel.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setNewSession(prev => ({ ...prev, selected_hostels: [...prev.selected_hostels, hostel.id] }));
                          } else {
                            setNewSession(prev => ({ ...prev, selected_hostels: prev.selected_hostels.filter(id => id !== hostel.id) }));
                          }
                        }}
                      />
                      <Label htmlFor={`hostel-${hostel.id}`} className="text-sm">
                        {hostel.name} ({hostel.gender_type})
                      </Label>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="auto_close"
                  checked={newSession.auto_close_on_full}
                  onCheckedChange={(checked) => setNewSession(prev => ({ ...prev, auto_close_on_full: checked }))}
                />
                <Label htmlFor="auto_close">Auto-close when full</Label>
              </div>

              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                  Cancel
                </Button>
                <Button onClick={createSession}>Create Session</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs defaultValue="sessions" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="sessions">Sessions</TabsTrigger>
          <TabsTrigger value="rooms">Room Overview</TabsTrigger>
          <TabsTrigger value="bulk">Bulk Operations</TabsTrigger>
        </TabsList>

        <TabsContent value="sessions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Allocation Sessions</CardTitle>
              <CardDescription>
                Manage hostel allocation sessions for different batches
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Session Name</TableHead>
                    <TableHead>Target</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Allocations</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sessions.map((session) => (
                    <TableRow key={session.id}>
                      <TableCell className="font-medium">{session.session_name}</TableCell>
                      <TableCell>
                        {session.target_branch.toUpperCase()} Year {session.target_year}
                        <br />
                        <span className="text-sm text-muted-foreground">
                          {session.target_gender}
                        </span>
                      </TableCell>
                      <TableCell>{getStatusBadge(session.status)}</TableCell>
                      <TableCell>
                        {session.current_allocations}
                        {session.max_allocations && ` / ${session.max_allocations}`}
                      </TableCell>
                      <TableCell>
                        {format(new Date(session.created_at), 'MMM dd, yyyy')}
                      </TableCell>
                      <TableCell>
                        <div className="flex space-x-2">
                          {session.status === 'draft' && (
                            <Button
                              size="sm"
                              onClick={() => publishSession(session.id)}
                            >
                              <Send className="w-4 h-4 mr-1" />
                              Publish
                            </Button>
                          )}
                          {session.status === 'published' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => closeSession(session.id)}
                            >
                              Close
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedSession(session.id)}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          
                          {/* Reset session button - clears allocations */}
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button size="sm" variant="outline" className="text-yellow-600 hover:bg-yellow-50">
                                <Settings className="w-4 h-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle className="flex items-center gap-2">
                                  <Settings className="h-5 w-5 text-yellow-600" />
                                  Reset Session Allocations
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                  This will clear all room allocations for "{session.session_name}" but keep the session itself. Students will lose their allocated rooms. Are you sure?
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction 
                                  onClick={() => resetSession(session.id)}
                                  className="bg-yellow-600 text-white hover:bg-yellow-700"
                                >
                                  Reset Allocations
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>

                          {/* Delete session button - visible only to admin/subadmin */}
                          {(userProfile?.role === 'admin' || userProfile?.role === 'sub_admin') && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button size="sm" variant="destructive">
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle className="flex items-center gap-2">
                                    <AlertTriangle className="h-5 w-5 text-destructive" />
                                    Delete Allocation Session
                                  </AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will permanently delete "{session.session_name}" and make it invisible to all students and faculty. This action cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction 
                                    onClick={() => deleteSession(session.id)}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Delete Session
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rooms" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Room Availability Overview</CardTitle>
              <CardDescription>
                View available rooms for the selected session
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-4">
                <Label htmlFor="session-select">Select Session</Label>
                <Select value={selectedSession} onValueChange={setSelectedSession}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select a session to view rooms" />
                  </SelectTrigger>
                  <SelectContent>
                    {sessions.filter(s => s.status !== 'archived').map((session) => (
                      <SelectItem key={session.id} value={session.id}>
                        {session.session_name} - {session.target_branch.toUpperCase()} Year {session.target_year}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedSession && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Hostel</TableHead>
                      <TableHead>Room Number</TableHead>
                      <TableHead>Capacity</TableHead>
                      <TableHead>Allocated</TableHead>
                      <TableHead>Available</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {availableRooms.map((room) => (
                      <TableRow key={room.room_id}>
                        <TableCell>{room.hostel_name}</TableCell>
                        <TableCell>{room.room_number}</TableCell>
                        <TableCell>{room.capacity}</TableCell>
                        <TableCell>{room.allocated}</TableCell>
                        <TableCell>
                          <Badge variant={room.available > 0 ? "default" : "secondary"}>
                            {room.available}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bulk" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Bulk Upload Operations</CardTitle>
              <CardDescription>
                Upload CSV files to allocate rooms in bulk
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="session-bulk">Select Session</Label>
                <Select value={selectedSession} onValueChange={setSelectedSession}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select session for bulk upload" />
                  </SelectTrigger>
                  <SelectContent>
                    {sessions.filter(s => ['draft', 'published'].includes(s.status)).map((session) => (
                      <SelectItem key={session.id} value={session.id}>
                        {session.session_name} - {session.target_branch.toUpperCase()} Year {session.target_year}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="upload-file">CSV File</Label>
                <Input
                  id="upload-file"
                  type="file"
                  accept=".csv"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                />
                <p className="text-sm text-muted-foreground mt-1">
                  Required columns: room_number, student_1_roll_no, student_2_roll_no, etc.
                </p>
              </div>

              <div className="flex space-x-2">
                <Button onClick={handleBulkUpload} disabled={!uploadFile || !selectedSession}>
                  <Upload className="w-4 h-4 mr-2" />
                  Upload Allocations
                </Button>
                <Button variant="outline">
                  <Download className="w-4 h-4 mr-2" />
                  Download Template
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}