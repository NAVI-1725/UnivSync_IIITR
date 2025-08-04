import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Building2, Users, CheckCircle, XCircle, Clock, Search, Download, UserPlus, AlertTriangle, Home, MapPin } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useRoleTheme } from '@/hooks/useRoleTheme';
import { toast } from '@/hooks/use-toast';

interface HostelBlock {
  id: string;
  name: string;
  total_floors: number;
  rooms_per_floor: number;
  gender_type: string;
  is_active: boolean;
}

interface Room {
  id: string;
  room_number: string;
  floor_number: number;
  capacity: number;
  current_occupancy: number;
  is_available: boolean;
  room_type: string;
  hostel_block_id: string;
}

interface StudentAllocation {
  id: string;
  student_id: string;
  room_id: string;
  allocated_at: string;
  status: string;
  student: {
    full_name: string;
    user_id_custom: string;
    email: string;
    gender: string;
    branch: string;
    year: number;
  };
}

interface RoomWithAllocations extends Room {
  allocations: StudentAllocation[];
}

interface BlockData extends HostelBlock {
  rooms: RoomWithAllocations[];
}

const RoomManagement = () => {
  useRoleTheme();
  const { userProfile } = useAuth();
  
  // State management
  const [blocks, setBlocks] = useState<BlockData[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterFloor, setFilterFloor] = useState('all');
  const [selectedBlock, setSelectedBlock] = useState<string>('all');
  
  // Summary statistics
  const [stats, setStats] = useState({
    totalRooms: 0,
    vacantRooms: 0,
    fullRooms: 0,
    totalStudents: 0,
    overOccupiedRooms: 0
  });

  useEffect(() => {
    fetchAssignedBlocks();
  }, [userProfile?.id]);

  const fetchAssignedBlocks = async () => {
    if (!userProfile?.id) return;
    
    try {
      // Get blocks assigned to this warden or all if admin
      let blocksQuery = supabase.from('hostel_blocks').select('*');
      
      if (userProfile.role === 'hostel_warden') {
        // Get blocks assigned to this warden through staff assignments
        const { data: assignments } = await supabase
          .from('hostel_staff_assignments')
          .select('hostel_block_id')
          .eq('staff_id', userProfile.id)
          .eq('is_active', true);
        
        if (assignments && assignments.length > 0) {
          const blockIds = assignments.map(a => a.hostel_block_id);
          blocksQuery = blocksQuery.in('id', blockIds);
        } else {
          // No assignments found, return empty
          setBlocks([]);
          setLoading(false);
          return;
        }
      }
      
      const { data: blocksData, error: blocksError } = await blocksQuery
        .eq('is_active', true)
        .order('name');

      if (blocksError) throw blocksError;

      // Fetch rooms and allocations for each block
      const blocksWithRooms = await Promise.all(
        (blocksData || []).map(async (block) => {
          // Get rooms for this block
          const { data: rooms, error: roomsError } = await supabase
            .from('hostel_rooms')
            .select('*')
            .eq('hostel_block_id', block.id)
            .order('floor_number')
            .order('room_number');

          if (roomsError) throw roomsError;

          // Get allocations for each room
          const roomsWithAllocations = await Promise.all(
            (rooms || []).map(async (room) => {
              const { data: allocations, error: allocError } = await supabase
                .from('room_allocations')
                .select('*')
                .eq('room_id', room.id)
                .eq('status', 'active');

              if (allocError) throw allocError;

              // Get student details for each allocation
              const allocationsWithStudents = await Promise.all(
                (allocations || []).map(async (allocation) => {
                  const { data: student, error: studentError } = await supabase
                    .from('profiles')
                    .select('full_name, user_id_custom, email, gender, branch, year')
                    .eq('id', allocation.student_id)
                    .single();

                  if (studentError) {
                    console.error('Error fetching student:', studentError);
                    return null;
                  }

                  return {
                    ...allocation,
                    student
                  };
                })
              );

              return {
                ...room,
                allocations: allocationsWithStudents.filter(Boolean) as StudentAllocation[]
              };
            })
          );

          return {
            ...block,
            rooms: roomsWithAllocations
          };
        })
      );

      setBlocks(blocksWithRooms);
      calculateStats(blocksWithRooms);
      
      // Check for over-occupancy and send alerts
      checkOverOccupancy(blocksWithRooms);
      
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

  const calculateStats = (blocksData: BlockData[]) => {
    let totalRooms = 0;
    let vacantRooms = 0;
    let fullRooms = 0;
    let totalStudents = 0;
    let overOccupiedRooms = 0;

    blocksData.forEach(block => {
      block.rooms.forEach(room => {
        totalRooms++;
        const occupancy = room.allocations.length;
        totalStudents += occupancy;
        
        if (occupancy === 0) {
          vacantRooms++;
        } else if (occupancy >= room.capacity) {
          fullRooms++;
          if (occupancy > room.capacity) {
            overOccupiedRooms++;
          }
        }
      });
    });

    setStats({
      totalRooms,
      vacantRooms,
      fullRooms,
      totalStudents,
      overOccupiedRooms
    });
  };

  const checkOverOccupancy = async (blocksData: BlockData[]) => {
    const overOccupiedRooms = blocksData.flatMap(block =>
      block.rooms.filter(room => room.allocations.length > room.capacity)
    );

    if (overOccupiedRooms.length > 0) {
      // Send alert to admin
      try {
        await supabase.functions.invoke('send-notification', {
          body: {
            userId: 'admin', // This would need to be actual admin user ID
            title: 'Over-Occupancy Alert',
            message: `${overOccupiedRooms.length} rooms are over-occupied in hostel blocks`,
            type: 'warning',
            sendEmail: true,
            emailSubject: 'Hostel Over-Occupancy Alert',
            emailContent: `There are ${overOccupiedRooms.length} rooms that exceed capacity. Please review room allocations.`,
            metadata: {
              overOccupiedRooms: overOccupiedRooms.map(r => ({
                roomNumber: r.room_number,
                capacity: r.capacity,
                occupancy: r.allocations.length
              }))
            }
          }
        });
      } catch (error) {
        console.error('Failed to send over-occupancy alert:', error);
      }
    }
  };

  const sendWelcomeMessage = async (studentId: string) => {
    try {
      await supabase.functions.invoke('send-room-notification', {
        body: {
          studentId,
          action: 'approve'
        }
      });
    } catch (error) {
      console.error('Failed to send welcome message:', error);
    }
  };

  const exportToCSV = (blockId?: string) => {
    const dataToExport = blockId 
      ? blocks.filter(b => b.id === blockId)
      : blocks;

    const csvData = dataToExport.flatMap(block =>
      block.rooms.flatMap(room =>
        room.allocations.length > 0
          ? room.allocations.map(allocation => ({
              Block: block.name,
              'Room Number': room.room_number,
              Floor: room.floor_number,
              'Student Name': allocation.student.full_name,
              'Roll Number': allocation.student.user_id_custom,
              Email: allocation.student.email,
              Branch: allocation.student.branch,
              Year: allocation.student.year,
              Gender: allocation.student.gender,
              'Allocated Date': new Date(allocation.allocated_at).toLocaleDateString()
            }))
          : [{
              Block: block.name,
              'Room Number': room.room_number,
              Floor: room.floor_number,
              'Student Name': 'Vacant',
              'Roll Number': '',
              Email: '',
              Branch: '',
              Year: 0,
              Gender: '',
              'Allocated Date': ''
            }]
      )
    );

    const csvContent = [
      Object.keys(csvData[0] || {}).join(','),
      ...csvData.map(row => Object.values(row).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `room-allocations-${blockId || 'all-blocks'}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getFilteredRooms = () => {
    return blocks.flatMap(block => {
      if (selectedBlock !== 'all' && block.id !== selectedBlock) return [];
      
      return block.rooms.filter(room => {
        // Status filter
        if (filterStatus !== 'all') {
          const occupancy = room.allocations.length;
          if (filterStatus === 'vacant' && occupancy > 0) return false;
          if (filterStatus === 'occupied' && occupancy === 0) return false;
          if (filterStatus === 'full' && occupancy < room.capacity) return false;
        }
        
        // Floor filter
        if (filterFloor !== 'all' && room.floor_number.toString() !== filterFloor) return false;
        
        // Search filter
        if (searchTerm) {
          const searchLower = searchTerm.toLowerCase();
          const matchesRoom = room.room_number.toLowerCase().includes(searchLower);
          const matchesStudent = room.allocations.some(alloc =>
            alloc.student.full_name.toLowerCase().includes(searchLower) ||
            alloc.student.user_id_custom.toLowerCase().includes(searchLower)
          );
          return matchesRoom || matchesStudent;
        }
        
        return true;
      }).map(room => ({ ...room, blockName: block.name }));
    });
  };

  const canManageRooms = userProfile?.role === 'hostel_warden' || userProfile?.role === 'admin' || userProfile?.role === 'sub_admin';

  if (!canManageRooms) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
            <p className="text-muted-foreground">You don't have permission to manage rooms.</p>
          </div>
        </div>
      </AppLayout>
    );
  }

  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading room data...</p>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Room Management</h1>
            <p className="text-muted-foreground">
              {userProfile?.role === 'hostel_warden' ? 'Manage your assigned hostel blocks' : 'Manage all hostel rooms'}
            </p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => exportToCSV()} variant="outline">
              <Download className="h-4 w-4 mr-2" />
              Export All
            </Button>
          </div>
        </div>

        {/* Summary Statistics */}
        <div className="grid gap-4 md:grid-cols-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Rooms</CardTitle>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalRooms}</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Vacant</CardTitle>
              <Home className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.vacantRooms}</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Full</CardTitle>
              <Users className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.fullRooms}</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Students</CardTitle>
              <UserPlus className="h-4 w-4 text-purple-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-600">{stats.totalStudents}</div>
            </CardContent>
          </Card>
          
          {stats.overOccupiedRooms > 0 && (
            <Card className="border-destructive">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Over-Occupied</CardTitle>
                <AlertTriangle className="h-4 w-4 text-destructive" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-destructive">{stats.overOccupiedRooms}</div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Main Content Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview">My Block Overview</TabsTrigger>
            <TabsTrigger value="floors">Floor-Wise View</TabsTrigger>
            <TabsTrigger value="directory">Room Directory</TabsTrigger>
          </TabsList>

          {/* Block Overview Tab */}
          <TabsContent value="overview" className="space-y-4">
            {blocks.length === 0 ? (
              <Card>
                <CardContent className="text-center py-8">
                  <Building2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Blocks Assigned</h3>
                  <p className="text-muted-foreground">
                    {userProfile?.role === 'hostel_warden' 
                      ? 'You are not assigned to any hostel blocks yet.'
                      : 'No hostel blocks found.'
                    }
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {blocks.map((block) => (
                  <Card key={block.id}>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Building2 className="h-5 w-5" />
                        {block.name}
                      </CardTitle>
                      <CardDescription>
                        {block.total_floors} floors • {block.rooms_per_floor} rooms/floor • {block.gender_type}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <div className="font-medium">Total Rooms</div>
                          <div className="text-2xl font-bold">{block.rooms.length}</div>
                        </div>
                        <div>
                          <div className="font-medium">Occupied</div>
                          <div className="text-2xl font-bold">
                            {block.rooms.filter(r => r.allocations.length > 0).length}
                          </div>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span>Occupancy Rate</span>
                          <span>{Math.round((block.rooms.filter(r => r.allocations.length > 0).length / block.rooms.length) * 100)}%</span>
                        </div>
                        <div className="w-full bg-secondary rounded-full h-2">
                          <div 
                            className="bg-primary h-2 rounded-full" 
                            style={{ 
                              width: `${(block.rooms.filter(r => r.allocations.length > 0).length / block.rooms.length) * 100}%` 
                            }}
                          ></div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button 
                          size="sm" 
                          variant="outline" 
                          onClick={() => exportToCSV(block.id)}
                          className="flex-1"
                        >
                          <Download className="h-4 w-4 mr-2" />
                          Export
                        </Button>
                        <Button 
                          size="sm" 
                          onClick={() => {
                            setSelectedBlock(block.id);
                            setActiveTab('directory');
                          }}
                          className="flex-1"
                        >
                          View Rooms
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Floor-wise View Tab */}
          <TabsContent value="floors" className="space-y-4">
            <div className="flex gap-4 mb-4">
              <Select value={selectedBlock} onValueChange={setSelectedBlock}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Select Block" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Blocks</SelectItem>
                  {blocks.map(block => (
                    <SelectItem key={block.id} value={block.id}>{block.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {blocks.filter(block => selectedBlock === 'all' || block.id === selectedBlock).map(block => (
              <Card key={block.id}>
                <CardHeader>
                  <CardTitle>{block.name} - Floor Layout</CardTitle>
                </CardHeader>
                <CardContent>
                  {Array.from({ length: block.total_floors }, (_, floorIndex) => {
                    const floorNumber = floorIndex + 1;
                    const floorRooms = block.rooms.filter(room => room.floor_number === floorNumber);
                    
                    return (
                      <div key={floorNumber} className="mb-6 p-4 border rounded-lg">
                        <h3 className="font-semibold mb-3">Floor {floorNumber}</h3>
                        <div className="grid grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2">
                          {floorRooms.map(room => (
                            <Dialog key={room.id}>
                              <DialogTrigger asChild>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className={`h-16 flex flex-col justify-center ${
                                    room.allocations.length === 0 
                                      ? 'bg-green-50 border-green-200 hover:bg-green-100' 
                                      : room.allocations.length > room.capacity
                                      ? 'bg-red-50 border-red-200 hover:bg-red-100'
                                      : 'bg-blue-50 border-blue-200 hover:bg-blue-100'
                                  }`}
                                >
                                  <div className="font-medium">{room.room_number}</div>
                                  <div className="text-xs">{room.allocations.length}/{room.capacity}</div>
                                </Button>
                              </DialogTrigger>
                              <DialogContent>
                                <DialogHeader>
                                  <DialogTitle>Room {room.room_number} Details</DialogTitle>
                                  <DialogDescription>
                                    Floor {room.floor_number} • Capacity: {room.capacity} • 
                                    Current: {room.allocations.length}
                                  </DialogDescription>
                                </DialogHeader>
                                <div className="space-y-4">
                                  {room.allocations.length === 0 ? (
                                    <p className="text-muted-foreground">This room is currently vacant.</p>
                                  ) : (
                                    <div className="space-y-2">
                                      <h4 className="font-medium">Current Residents:</h4>
                                      {room.allocations.map(allocation => (
                                        <div key={allocation.id} className="flex justify-between items-center p-2 border rounded">
                                          <div>
                                            <div className="font-medium">{allocation.student.full_name}</div>
                                            <div className="text-sm text-muted-foreground">
                                              {allocation.student.user_id_custom} • {allocation.student.branch} • Year {allocation.student.year}
                                            </div>
                                          </div>
                                          <Badge variant="outline">{allocation.student.gender}</Badge>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                  <div className="pt-4 border-t">
                                    <p className="text-sm text-muted-foreground">
                                      Manual reassignment functionality will be available in future updates.
                                    </p>
                                  </div>
                                </div>
                              </DialogContent>
                            </Dialog>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          {/* Room Directory Tab */}
          <TabsContent value="directory" className="space-y-4">
            {/* Filters */}
            <Card>
              <CardHeader>
                <CardTitle>Search & Filter</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-5">
                  <div>
                    <Input
                      placeholder="Search room or student..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full"
                    />
                  </div>
                  <Select value={selectedBlock} onValueChange={setSelectedBlock}>
                    <SelectTrigger>
                      <SelectValue placeholder="Block" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Blocks</SelectItem>
                      {blocks.map(block => (
                        <SelectItem key={block.id} value={block.id}>{block.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={filterFloor} onValueChange={setFilterFloor}>
                    <SelectTrigger>
                      <SelectValue placeholder="Floor" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Floors</SelectItem>
                      {Array.from({ length: Math.max(...blocks.map(b => b.total_floors)) }, (_, i) => (
                        <SelectItem key={i + 1} value={(i + 1).toString()}>Floor {i + 1}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger>
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="vacant">Vacant</SelectItem>
                      <SelectItem value="occupied">Occupied</SelectItem>
                      <SelectItem value="full">Full</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button 
                    onClick={() => {
                      setSearchTerm('');
                      setFilterStatus('all');
                      setFilterFloor('all');
                      setSelectedBlock('all');
                    }}
                    variant="outline"
                  >
                    Clear
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Room Directory Table */}
            <Card>
              <CardHeader>
                <CardTitle>Room Directory</CardTitle>
                <CardDescription>
                  Complete list of rooms and their current allocations
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Block</TableHead>
                      <TableHead>Room</TableHead>
                      <TableHead>Floor</TableHead>
                      <TableHead>Capacity</TableHead>
                      <TableHead>Occupancy</TableHead>
                      <TableHead>Students</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {getFilteredRooms().map((room) => (
                      <TableRow key={room.id}>
                        <TableCell className="font-medium">{room.blockName}</TableCell>
                        <TableCell>{room.room_number}</TableCell>
                        <TableCell>{room.floor_number}</TableCell>
                        <TableCell>{room.capacity}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span>{room.allocations.length}/{room.capacity}</span>
                            {room.allocations.length > room.capacity && (
                              <AlertTriangle className="h-4 w-4 text-destructive" />
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {room.allocations.length === 0 ? (
                            <span className="text-muted-foreground">Vacant</span>
                          ) : (
                            <div className="space-y-1">
                              {room.allocations.map(allocation => (
                                <div key={allocation.id} className="text-sm">
                                  <div className="font-medium">{allocation.student.full_name}</div>
                                  <div className="text-muted-foreground">
                                    {allocation.student.user_id_custom} • {allocation.student.branch}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge 
                            variant={
                              room.allocations.length === 0 
                                ? 'secondary' 
                                : room.allocations.length > room.capacity
                                ? 'destructive'
                                : 'default'
                            }
                          >
                            {room.allocations.length === 0 
                              ? 'Vacant' 
                              : room.allocations.length > room.capacity
                              ? 'Over-occupied'
                              : room.allocations.length === room.capacity
                              ? 'Full'
                              : 'Occupied'
                            }
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                
                {getFilteredRooms().length === 0 && (
                  <div className="text-center py-8">
                    <MapPin className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Rooms Found</h3>
                    <p className="text-muted-foreground">
                      No rooms match your current search criteria.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default RoomManagement;