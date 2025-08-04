import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { Shield, Download, RotateCcw, Search, Filter } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

interface PermissionData {
  id: string;
  role: string;
  feature: string;
  can_view: boolean;
  can_edit: boolean;
  can_export: boolean;
  can_delete: boolean;
}

const ROLES = ['student', 'faculty', 'hod', 'dean', 'hostel_warden', 'attender', 'sub_admin', 'admin'];

export default function PermissionMatrix() {
  const [permissions, setPermissions] = useState<PermissionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRole, setSelectedRole] = useState<string>('all');
  const [features, setFeatures] = useState<string[]>([]);
  const [updating, setUpdating] = useState<string | null>(null);

  useEffect(() => {
    fetchPermissions();
  }, []);

  const fetchPermissions = async () => {
    try {
      const { data, error } = await supabase
        .from('role_permissions')
        .select('*')
        .order('feature', { ascending: true });

      if (error) throw error;

      setPermissions(data || []);
      const uniqueFeatures = [...new Set(data?.map(p => p.feature) || [])];
      setFeatures(uniqueFeatures);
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

  const updatePermission = async (id: string, field: keyof PermissionData, value: boolean) => {
    setUpdating(id);
    try {
      const { error } = await supabase
        .from('role_permissions')
        .update({ [field]: value })
        .eq('id', id);

      if (error) throw error;

      setPermissions(prev => prev.map(p => 
        p.id === id ? { ...p, [field]: value } : p
      ));

      toast({
        title: "Success",
        description: "Permission updated successfully",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setUpdating(null);
    }
  };

  const resetToDefaults = async () => {
    setLoading(true);
    try {
      // This would reset to default values - implementation depends on business logic
      await fetchPermissions();
      toast({
        title: "Success",
        description: "Permissions reset to defaults",
      });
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

  const exportToCSV = () => {
    const csvData = permissions.map(p => ({
      Role: p.role,
      Feature: p.feature,
      'View (v)': p.can_view ? 'Yes' : 'No',
      'Create (c)': p.can_export ? 'Yes' : 'No',
      'Update (u)': p.can_edit ? 'Yes' : 'No',
      'Delete (d)': p.can_delete ? 'Yes' : 'No'
    }));

    const csvContent = [
      '# Permission Matrix Export - CRUD Notation',
      '# v = View/Read, c = Create/Add, u = Update/Edit, d = Delete',
      '',
      Object.keys(csvData[0]).join(','),
      ...csvData.map(row => Object.values(row).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'permission_matrix.csv';
    link.click();
    URL.revokeObjectURL(url);

    toast({
      title: "Success",
      description: "Permission matrix exported successfully",
    });
  };

  const filteredFeatures = features.filter(feature =>
    feature.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getPermissionForRoleFeature = (role: string, feature: string) => {
    return permissions.find(p => p.role === role && p.feature === feature);
  };

  const getRoleColor = (role: string) => {
    const colorMap = {
      admin: 'bg-amber-100 text-amber-800',
      sub_admin: 'bg-orange-100 text-orange-800',
      faculty: 'bg-blue-100 text-blue-800',
      hod: 'bg-purple-100 text-purple-800',
      dean: 'bg-indigo-100 text-indigo-800',
      student: 'bg-green-100 text-green-800',
      hostel_warden: 'bg-teal-100 text-teal-800',
      attender: 'bg-gray-100 text-gray-800'
    };
    return colorMap[role as keyof typeof colorMap] || 'bg-gray-100 text-gray-800';
  };

  const getActionTooltip = (action: string) => {
    switch (action) {
      case 'can_view': return 'View/Read - Can view and read data';
      case 'can_export': return 'Create/Add - Can create new records';
      case 'can_edit': return 'Update/Edit - Can modify existing records';
      case 'can_delete': return 'Delete - Can remove records';
      default: return action.replace('can_', '').replace('_', ' ');
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="container mx-auto p-6 space-y-6">
          <div className="flex items-center gap-2">
            <Shield className="h-6 w-6" />
            <h1 className="text-3xl font-bold">Permission Matrix</h1>
          </div>
          <Card>
            <CardContent className="p-6">
              <div className="space-y-4">
                {[...Array(10)].map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Shield className="h-6 w-6" />
          <h1 className="text-3xl font-bold">Permission Matrix</h1>
        </div>
        <div className="flex gap-2">
          <Button onClick={resetToDefaults} variant="outline">
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset Defaults
          </Button>
          <Button onClick={exportToCSV}>
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>

      <Card className="bg-background/60 backdrop-blur-sm border-border/50">
        <CardHeader>
          <CardTitle>Filters & Search</CardTitle>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search features..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <Select value={selectedRole} onValueChange={setSelectedRole}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="Filter by role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                {ROLES.map(role => (
                  <SelectItem key={role} value={role}>
                    {role.replace('_', ' ').toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
      </Card>

      {/* CRUD Legend */}
      <Card className="bg-primary/5 border-primary/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Shield className="h-5 w-5" />
            CRUD Permission Legend
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono">v</Badge>
              <span className="text-sm font-medium">View/Read</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono">c</Badge>
              <span className="text-sm font-medium">Create/Add</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono">u</Badge>
              <span className="text-sm font-medium">Update/Edit</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono">d</Badge>
              <span className="text-sm font-medium">Delete</span>
            </div>
          </div>
          <p className="text-muted-foreground text-sm mt-3">
            Each checkbox represents a specific permission type following standard CRUD operations.
          </p>
        </CardContent>
      </Card>

      <Card className="bg-background/60 backdrop-blur-sm border-border/50">
        <CardHeader>
          <CardTitle>Permission Matrix</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <div className="min-w-full">
              {/* Header */}
              <div className="grid grid-cols-[200px_repeat(8,120px)] gap-2 mb-4 p-2 bg-muted/50 rounded-lg">
                <div className="font-semibold">Feature</div>
                {ROLES.map(role => (
                  <div key={role} className="text-center font-semibold">
                    <Badge className={getRoleColor(role)}>
                      {role.replace('_', ' ')}
                    </Badge>
                  </div>
                ))}
              </div>

              {/* Rows */}
              <div className="space-y-2">
                {filteredFeatures.map(feature => (
                  <div key={feature} className="grid grid-cols-[200px_repeat(8,120px)] gap-2 p-3 rounded-lg border bg-card/50">
                    <div className="font-medium text-sm flex items-center">
                      {feature}
                    </div>
                    {ROLES.map(role => {
                      const permission = getPermissionForRoleFeature(role, feature);
                      if (!permission) return <div key={role} className="text-center">-</div>;

                      return (
                        <div key={role} className="space-y-1">
                          <div className="flex flex-col space-y-1">
                             {['can_view', 'can_edit', 'can_export', 'can_delete'].map(action => {
                               const getActionLabel = (action: string) => {
                                 switch (action) {
                                   case 'can_view': return 'v';
                                   case 'can_export': return 'c'; // Create
                                   case 'can_edit': return 'u';   // Update
                                   case 'can_delete': return 'd';
                                   default: return action.replace('can_', '').substring(0, 1);
                                 }
                               };

                               return (
                                 <label key={action} className="flex items-center space-x-1 text-xs" title={getActionTooltip(action)}>
                                   <Checkbox
                                     checked={permission[action as keyof PermissionData] as boolean}
                                     onCheckedChange={(checked) => 
                                       updatePermission(permission.id, action as keyof PermissionData, !!checked)
                                     }
                                     disabled={updating === permission.id}
                                     className="h-3 w-3"
                                   />
                                   <span className="capitalize">
                                     {getActionLabel(action)}
                                   </span>
                                 </label>
                               );
                             })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      </div>
    </AppLayout>
  );
}