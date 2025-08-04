import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { Building2, MapPin, Users, Plus, Edit, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

interface ExamVenue {
  id: string;
  venue_name: string;
  venue_code: string;
  address: string;
  total_capacity: number;
  rooms_count: number;
  facilities: string[];
  is_active: boolean;
  contact_person?: string;
  contact_phone?: string;
  created_at: string;
}

const venueSchema = z.object({
  venue_name: z.string().min(1, 'Venue name is required'),
  venue_code: z.string().min(1, 'Venue code is required'),
  address: z.string().min(1, 'Address is required'),
  total_capacity: z.number().min(1, 'Capacity must be at least 1'),
  rooms_count: z.number().min(1, 'Rooms count must be at least 1'),
  facilities: z.string().optional(),
  contact_person: z.string().optional(),
  contact_phone: z.string().optional(),
});

type VenueFormData = z.infer<typeof venueSchema>;

export default function ExamVenueManagement() {
  const [venues, setVenues] = useState<ExamVenue[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingVenue, setEditingVenue] = useState<ExamVenue | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const form = useForm<VenueFormData>({
    resolver: zodResolver(venueSchema),
    defaultValues: {
      venue_name: '',
      venue_code: '',
      address: '',
      total_capacity: 50,
      rooms_count: 1,
      facilities: '',
      contact_person: '',
      contact_phone: '',
    },
  });

  useEffect(() => {
    fetchVenues();
  }, []);

  const fetchVenues = async () => {
    try {
      const { data, error } = await supabase
        .from('exam_venues')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setVenues(data || []);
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

  const onSubmit = async (data: VenueFormData) => {
    try {
      const facilitiesArray = data.facilities ? data.facilities.split(',').map(f => f.trim()) : [];
      
      const user = await supabase.auth.getUser();
      
      const venueData = {
        venue_name: data.venue_name,
        venue_code: data.venue_code,
        address: data.address,
        total_capacity: data.total_capacity,
        rooms_count: data.rooms_count,
        facilities: facilitiesArray,
        contact_person: data.contact_person || null,
        contact_phone: data.contact_phone || null,
        created_by: user.data.user?.id || '',
      };

      let result;
      if (editingVenue) {
        result = await supabase
          .from('exam_venues')
          .update(venueData)
          .eq('id', editingVenue.id);
      } else {
        result = await supabase
          .from('exam_venues')
          .insert(venueData);
      }

      if (result.error) throw result.error;

      toast({
        title: "Success",
        description: `Venue ${editingVenue ? 'updated' : 'created'} successfully`,
      });

      await fetchVenues();
      setIsDialogOpen(false);
      setEditingVenue(null);
      form.reset();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleEdit = (venue: ExamVenue) => {
    setEditingVenue(venue);
    form.reset({
      venue_name: venue.venue_name,
      venue_code: venue.venue_code,
      address: venue.address,
      total_capacity: venue.total_capacity,
      rooms_count: venue.rooms_count,
      facilities: venue.facilities.join(', '),
      contact_person: venue.contact_person || '',
      contact_phone: venue.contact_phone || '',
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this venue?')) return;

    try {
      const { error } = await supabase
        .from('exam_venues')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Venue deleted successfully",
      });

      await fetchVenues();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const toggleVenueStatus = async (venue: ExamVenue) => {
    try {
      const { error } = await supabase
        .from('exam_venues')
        .update({ is_active: !venue.is_active })
        .eq('id', venue.id);

      if (error) throw error;

      toast({
        title: "Success",
        description: `Venue ${!venue.is_active ? 'activated' : 'deactivated'} successfully`,
      });

      await fetchVenues();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  return (
    <AppLayout>
      <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Building2 className="h-6 w-6" />
          <h1 className="text-3xl font-bold">Exam Venue Management</h1>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => {
              setEditingVenue(null);
              form.reset();
            }}>
              <Plus className="h-4 w-4 mr-2" />
              Add Venue
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {editingVenue ? 'Edit Venue' : 'Add New Venue'}
              </DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="venue_name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Venue Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Main Examination Hall" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="venue_code"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Venue Code</FormLabel>
                        <FormControl>
                          <Input placeholder="MEH001" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Address</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Complete address of the venue"
                          className="min-h-[80px]"
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="total_capacity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Total Capacity</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            {...field}
                            onChange={(e) => field.onChange(parseInt(e.target.value))}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="rooms_count"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Number of Rooms</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            {...field}
                            onChange={(e) => field.onChange(parseInt(e.target.value))}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="facilities"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Facilities (comma-separated)</FormLabel>
                      <FormControl>
                        <Input placeholder="AC, Wi-Fi, Projector, CCTV" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="contact_person"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Contact Person</FormLabel>
                        <FormControl>
                          <Input placeholder="John Doe" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="contact_phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Contact Phone</FormLabel>
                        <FormControl>
                          <Input placeholder="+91 9876543210" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-4">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setIsDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">
                    {editingVenue ? 'Update' : 'Create'}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-background/60 backdrop-blur-sm border-border/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Venues</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{venues.length}</div>
          </CardContent>
        </Card>
        
        <Card className="bg-background/60 backdrop-blur-sm border-border/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Venues</CardTitle>
            <MapPin className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {venues.filter(v => v.is_active).length}
            </div>
          </CardContent>
        </Card>
        
        <Card className="bg-background/60 backdrop-blur-sm border-border/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Capacity</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {venues.reduce((sum, v) => sum + v.total_capacity, 0)}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-background/60 backdrop-blur-sm border-border/50">
        <CardHeader>
          <CardTitle>Exam Venues</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Venue</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Address</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead>Rooms</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {venues.map((venue) => (
                  <TableRow key={venue.id}>
                    <TableCell className="font-medium">{venue.venue_name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{venue.venue_code}</Badge>
                    </TableCell>
                    <TableCell className="max-w-xs truncate">
                      {venue.address}
                    </TableCell>
                    <TableCell>{venue.total_capacity}</TableCell>
                    <TableCell>{venue.rooms_count}</TableCell>
                    <TableCell>
                      {venue.contact_person && (
                        <div className="text-sm">
                          <div>{venue.contact_person}</div>
                          {venue.contact_phone && (
                            <div className="text-muted-foreground">{venue.contact_phone}</div>
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant={venue.is_active ? "default" : "secondary"}
                        className="cursor-pointer"
                        onClick={() => toggleVenueStatus(venue)}
                      >
                        {venue.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEdit(venue)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDelete(venue.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      </div>
    </AppLayout>
  );
}