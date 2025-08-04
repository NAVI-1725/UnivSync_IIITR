import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { 
  Building2, 
  Plus, 
  Trash2,
  Bed, 
  Upload,
  CheckCircle,
  XCircle,
  Clock
} from 'lucide-react';

interface HostelBlock {
  id: string;
  name: string;
  gender_type: string;
  total_floors: number;
  rooms_per_floor: number;
  is_active: boolean;
  created_at: string;
}

interface HostelRoom {
  id: string;
  hostel_block_id: string;
  room_number: string;
  floor_number: number;
  capacity: number;
  current_occupancy: number;
  room_type: string;
  is_available: boolean;
}

const HostelManagement = () => {
  const { userProfile } = useAuth();
  const [hostelBlocks, setHostelBlocks] = useState<HostelBlock[]>([]);
  const [rooms, setRooms] = useState<HostelRoom[]>([]);
  const [selectedBlock, setSelectedBlock] = useState<string>('');
  const [isCreateBlockOpen, setIsCreateBlockOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [blockForm, setBlockForm] = useState({
    name: '',
    gender_type: 'mixed',
    total_floors: 1,
    rooms_per_floor: 10
  });

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (selectedBlock) {
      fetchRooms();
    }
  }, [selectedBlock]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const { data: blocks, error: blocksError } = await supabase
        .from('hostel_blocks')
        .select('*')
        .order('created_at', { ascending: true });

      if (blocksError) throw blocksError;
      setHostelBlocks(blocks || []);
      
      if (blocks?.length > 0) {
        setSelectedBlock(blocks[0].id);
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to fetch hostel data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchRooms = async () => {
    if (!selectedBlock) return;

    try {
      const { data, error } = await supabase
        .from('hostel_rooms')
        .select('*')
        .eq('hostel_block_id', selectedBlock)
        .order('floor_number', { ascending: true })
        .order('room_number', { ascending: true });

      if (error) throw error;
      setRooms(data || []);
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to fetch rooms",
        variant: "destructive",
      });
    }
  };

  const createHostelBlock = async () => {
    try {
      const { data: block, error: blockError } = await supabase
        .from('hostel_blocks')
        .insert([{
          ...blockForm,
          created_by: userProfile?.id
        }])
        .select()
        .single();

      if (blockError) throw blockError;

      const { error: roomsError } = await supabase.rpc('bulk_create_rooms', {
        p_hostel_block_id: block.id,
        p_floors: blockForm.total_floors,
        p_rooms_per_floor: blockForm.rooms_per_floor,
        p_capacity: 2
      });

      if (roomsError) throw roomsError;

      toast({
        title: "Success",
        description: `Hostel block "${blockForm.name}" created successfully`,
      });

      setIsCreateBlockOpen(false);
      setBlockForm({ name: '', gender_type: 'mixed', total_floors: 1, rooms_per_floor: 10 });
      fetchData();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const deleteBlock = async (blockId: string) => {
    try {
      await supabase.from('hostel_rooms').delete().eq('hostel_block_id', blockId);
      await supabase.from('hostel_staff_assignments').delete().eq('hostel_block_id', blockId);
      
      const { error } = await supabase
        .from('hostel_blocks')
        .delete()
        .eq('id', blockId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Hostel block deleted successfully",
      });

      fetchData();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const deleteRoom = async (roomId: string) => {
    try {
      const { error } = await supabase
        .from('hostel_rooms')
        .delete()
        .eq('id', roomId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Room deleted successfully",
      });

      fetchRooms();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const getRoomStatusBadge = (room: HostelRoom) => {
    if (!room.is_available) {
      return <Badge variant="secondary">Inactive</Badge>;
    }
    if (room.current_occupancy === 0) {
      return <Badge variant="outline" className="text-green-600">Available</Badge>;
    }
    if (room.current_occupancy >= room.capacity) {
      return <Badge variant="destructive">Full</Badge>;
    }
    return <Badge variant="outline" className="text-yellow-600">Partial</Badge>;
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-lg">Loading hostel data...</div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Hostel Management</h1>
            <p className="text-muted-foreground">Complete hostel administration system with delete functionality</p>
          </div>
          <Dialog open={isCreateBlockOpen} onOpenChange={setIsCreateBlockOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Create Block
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Hostel Block</DialogTitle>
                <DialogDescription>
                  Set up a new hostel block with floors and rooms
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="name">Block Name</Label>
                  <Input
                    id="name"
                    value={blockForm.name}
                    onChange={(e) => setBlockForm(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g., Block A, Golden Jubilee Block"
                  />
                </div>
                <div>
                  <Label htmlFor="gender">Gender Type</Label>
                  <Select value={blockForm.gender_type} onValueChange={(value) => 
                    setBlockForm(prev => ({ ...prev, gender_type: value }))
                  }>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="mixed">Mixed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="floors">Total Floors</Label>
                    <Input
                      id="floors"
                      type="number"
                      min="1"
                      max="10"
                      value={blockForm.total_floors}
                      onChange={(e) => setBlockForm(prev => ({ ...prev, total_floors: parseInt(e.target.value) || 1 }))}
                    />
                  </div>
                  <div>
                    <Label htmlFor="rooms">Rooms per Floor</Label>
                    <Input
                      id="rooms"
                      type="number"
                      min="1"
                      max="50"
                      value={blockForm.rooms_per_floor}
                      onChange={(e) => setBlockForm(prev => ({ ...prev, rooms_per_floor: parseInt(e.target.value) || 10 }))}
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setIsCreateBlockOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={createHostelBlock}>
                    Create Block
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <Tabs defaultValue="blocks" className="space-y-4">
          <TabsList>
            <TabsTrigger value="blocks">Hostel Blocks</TabsTrigger>
            <TabsTrigger value="rooms">Room Management</TabsTrigger>
          </TabsList>

          <TabsContent value="blocks" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {hostelBlocks.map((block) => {
                const totalRooms = rooms.filter(r => r.hostel_block_id === block.id).length;
                const occupiedRooms = rooms.filter(r => r.hostel_block_id === block.id && r.current_occupancy > 0).length;
                
                return (
                  <Card key={block.id} className={`cursor-pointer transition-all ${selectedBlock === block.id ? 'ring-2 ring-primary' : ''}`}>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-lg">{block.name}</CardTitle>
                        {/* Delete button visible only to admin/subadmin */}
                        {(userProfile?.role === 'admin' || userProfile?.role === 'sub_admin') && (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="sm">
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete Hostel Block</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This will permanently delete "{block.name}" and all its rooms, staff assignments, and allocation sessions. This action cannot be undone and will impact all students and staff.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={() => deleteBlock(block.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                                  Delete Block
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}
                      </div>
                      <Badge variant="outline" className="w-fit">{block.gender_type}</Badge>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span>Floors:</span>
                          <span>{block.total_floors}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span>Total Rooms:</span>
                          <span>{totalRooms}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span>Occupied:</span>
                          <span>{occupiedRooms}</span>
                        </div>
                      </div>
                      <Button 
                        className="w-full mt-4" 
                        variant="outline"
                        onClick={() => setSelectedBlock(block.id)}
                      >
                        {selectedBlock === block.id ? 'Selected' : 'View Rooms'}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="rooms" className="space-y-4">
            {selectedBlock && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Bed className="h-5 w-5" />
                    Room Management - {hostelBlocks.find(b => b.id === selectedBlock)?.name}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Room Number</TableHead>
                        <TableHead>Floor</TableHead>
                        <TableHead>Capacity</TableHead>
                        <TableHead>Occupancy</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rooms.map((room) => (
                        <TableRow key={room.id}>
                          <TableCell className="font-medium">{room.room_number}</TableCell>
                          <TableCell>{room.floor_number}</TableCell>
                          <TableCell>{room.capacity}</TableCell>
                          <TableCell>{room.current_occupancy}</TableCell>
                          <TableCell>{getRoomStatusBadge(room)}</TableCell>
                          <TableCell>
                            {/* Delete button visible only to admin/subadmin */}
                            {(userProfile?.role === 'admin' || userProfile?.role === 'sub_admin') && (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button variant="ghost" size="sm">
                                    <Trash2 className="h-4 w-4 text-destructive" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Delete Room</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Are you sure you want to delete room {room.room_number}? This will also remove any room allocations. This action cannot be undone.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => deleteRoom(room.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                                      Delete Room
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default HostelManagement;