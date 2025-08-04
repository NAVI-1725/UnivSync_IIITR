import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, Save, Calendar, Building, GraduationCap, Mail, Users, Palette, Plus, Trash2, Upload, FileText } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface SystemSettings {
  academic_calendar?: {
    academic_year: string;
    current_semester: number;
    semester_start_date: string;
    semester_end_date: string;
  };
  institution_info?: {
    institute_name: string;
    institute_code: string;
    logo_url: string;
    contact_email: string;
  };
  smtp_config?: {
    smtp_host: string;
    smtp_port: number;
    smtp_username: string;
    smtp_password: string;
    sender_email: string;
  };
  attendance_threshold?: {
    minimum_percentage: number;
  };
  branding_config?: {
    admin_color: string;
    student_color: string;
    faculty_color: string;
  };
}

interface GradeValue {
  grade: 'A+' | 'A' | 'A-' | 'B+' | 'B' | 'B-' | 'C+' | 'C' | 'C-' | 'D+' | 'D' | 'F';
  numeric_value: number;
  grade_point: number;
  description: string;
}

export default function SystemSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [settings, setSettings] = useState<SystemSettings>({});
  const [gradeValues, setGradeValues] = useState<GradeValue[]>([]);
  const [newGrade, setNewGrade] = useState<Partial<GradeValue>>({});
  const [calendarFiles, setCalendarFiles] = useState<any[]>([]);

  useEffect(() => {
    loadSettings();
    loadCalendarFiles();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      
      // Load system settings
      const { data: settingsData, error: settingsError } = await supabase
        .from('system_settings')
        .select('key, value')
        .in('key', ['academic_calendar', 'institution_info', 'smtp_config', 'attendance_threshold', 'branding_config']);

      if (settingsError) throw settingsError;

      // Load grade values
      const { data: gradeData, error: gradeError } = await supabase
        .from('grade_value_map')
        .select('*')
        .order('numeric_value', { ascending: false });

      if (gradeError) throw gradeError;

      // Transform settings data
      const settingsMap: SystemSettings = {};
      settingsData?.forEach(setting => {
        settingsMap[setting.key as keyof SystemSettings] = setting.value as any;
      });

      setSettings(settingsMap);
      setGradeValues(gradeData || []);
    } catch (error: any) {
      console.error('Error loading settings:', error);
      toast({
        title: "Error",
        description: "Failed to load system settings",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const loadCalendarFiles = async () => {
    try {
      const { data, error } = await supabase
        .from('academic_calendar_files')
        .select('*')
        .eq('is_active', true)
        .order('academic_year', { ascending: false });

      if (error) throw error;
      setCalendarFiles(data || []);
    } catch (error) {
      console.error('Error loading calendar files:', error);
    }
  };

  const uploadCalendarFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      toast({
        title: "Error",
        description: "Only PDF files are allowed",
        variant: "destructive",
      });
      return;
    }

    const academicYear = prompt('Enter academic year (e.g., 2024-2025):');
    if (!academicYear) return;

    setUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${academicYear}-calendar.${fileExt}`;
      const filePath = `${Date.now()}-${fileName}`;

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('academic-calendars')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('academic-calendars')
        .getPublicUrl(filePath);

      const { error: dbError } = await supabase
        .from('academic_calendar_files')
        .insert({
          academic_year: academicYear,
          file_name: fileName,
          file_url: publicUrl,
          file_size: file.size,
          description: `Academic calendar for ${academicYear}`,
          uploaded_by: (await supabase.auth.getUser()).data.user?.id || ''
        });

      if (dbError) throw dbError;

      toast({
        title: "Success",
        description: "Academic calendar uploaded successfully",
      });

      loadCalendarFiles();
    } catch (error: any) {
      console.error('Error uploading calendar:', error);
      toast({
        title: "Error",
        description: "Failed to upload academic calendar",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const deleteCalendarFile = async (fileId: string) => {
    try {
      const { error } = await supabase
        .from('academic_calendar_files')
        .update({ is_active: false })
        .eq('id', fileId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Academic calendar deleted successfully",
      });

      loadCalendarFiles();
    } catch (error: any) {
      console.error('Error deleting calendar:', error);
      toast({
        title: "Error",
        description: "Failed to delete academic calendar",
        variant: "destructive",
      });
    }
  };

  const saveSettings = async (key: keyof SystemSettings, value: any) => {
    try {
      setSaving(true);
      
      const { error } = await supabase
        .from('system_settings')
        .upsert({
          key,
          value,
          description: getSettingDescription(key),
          updated_at: new Date().toISOString()
        });

      if (error) throw error;

      setSettings(prev => ({ ...prev, [key]: value }));
      
      toast({
        title: "Success",
        description: "Settings saved successfully",
      });
    } catch (error: any) {
      console.error('Error saving settings:', error);
      toast({
        title: "Error",
        description: "Failed to save settings",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const saveGradeValue = async (gradeValue: GradeValue) => {
    try {
      const { error } = await supabase
        .from('grade_value_map')
        .upsert({
          grade: gradeValue.grade,
          numeric_value: gradeValue.numeric_value,
          grade_point: gradeValue.grade_point,
          description: gradeValue.description
        });

      if (error) throw error;

      await loadSettings();
      
      toast({
        title: "Success",
        description: "Grade value saved successfully",
      });
    } catch (error: any) {
      console.error('Error saving grade value:', error);
      toast({
        title: "Error",
        description: "Failed to save grade value",
        variant: "destructive",
      });
    }
  };

  const deleteGradeValue = async (grade: GradeValue['grade']) => {
    try {
      const { error } = await supabase
        .from('grade_value_map')
        .delete()
        .eq('grade', grade);

      if (error) throw error;

      await loadSettings();
      
      toast({
        title: "Success",
        description: "Grade value deleted successfully",
      });
    } catch (error: any) {
      console.error('Error deleting grade value:', error);
      toast({
        title: "Error", 
        description: "Failed to delete grade value",
        variant: "destructive",
      });
    }
  };

  const addNewGrade = async () => {
    if (!newGrade.grade || !newGrade.numeric_value || !newGrade.grade_point || !newGrade.description) {
      toast({
        title: "Error",
        description: "Please fill all grade fields",
        variant: "destructive",
      });
      return;
    }

    await saveGradeValue(newGrade as GradeValue);
    setNewGrade({});
  };

  const getSettingDescription = (key: keyof SystemSettings): string => {
    const descriptions = {
      academic_calendar: 'Academic calendar configuration',
      institution_info: 'Institution information and branding',
      smtp_config: 'SMTP email server configuration',
      attendance_threshold: 'Minimum attendance percentage settings',
      branding_config: 'Role-based theme color configuration'
    };
    return descriptions[key] || '';
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">System Settings</h1>
            <p className="text-muted-foreground">Configure system-wide settings and preferences</p>
          </div>
        </div>

        <Tabs defaultValue="academic" className="space-y-6">
          <TabsList className="grid w-full grid-cols-7">
            <TabsTrigger value="academic" className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Academic
            </TabsTrigger>
            <TabsTrigger value="calendar-docs" className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Calendar PDFs
            </TabsTrigger>
            <TabsTrigger value="institution" className="flex items-center gap-2">
              <Building className="h-4 w-4" />
              Institution
            </TabsTrigger>
            <TabsTrigger value="grading" className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4" />
              Grading
            </TabsTrigger>
            <TabsTrigger value="email" className="flex items-center gap-2">
              <Mail className="h-4 w-4" />
              Email
            </TabsTrigger>
            <TabsTrigger value="attendance" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              Attendance
            </TabsTrigger>
            <TabsTrigger value="branding" className="flex items-center gap-2">
              <Palette className="h-4 w-4" />
              Branding
            </TabsTrigger>
          </TabsList>

          {/* Academic Calendar */}
          <TabsContent value="academic">
            <Card>
              <CardHeader>
                <CardTitle>Academic Calendar Management</CardTitle>
                <CardDescription>
                  Configure academic year, semester dates and academic schedule
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="academic_year">Academic Year</Label>
                    <Input
                      id="academic_year"
                      value={settings.academic_calendar?.academic_year || ''}
                      onChange={(e) => setSettings(prev => ({
                        ...prev,
                        academic_calendar: {
                          ...prev.academic_calendar,
                          academic_year: e.target.value
                        }
                      }))}
                      placeholder="2024-2025"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="current_semester">Current Semester</Label>
                    <Select
                      value={settings.academic_calendar?.current_semester?.toString() || ''}
                      onValueChange={(value) => setSettings(prev => ({
                        ...prev,
                        academic_calendar: {
                          ...prev.academic_calendar,
                          current_semester: parseInt(value)
                        }
                      }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select semester" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">Semester 1</SelectItem>
                        <SelectItem value="2">Semester 2</SelectItem>
                        <SelectItem value="3">Semester 3</SelectItem>
                        <SelectItem value="4">Semester 4</SelectItem>
                        <SelectItem value="5">Semester 5</SelectItem>
                        <SelectItem value="6">Semester 6</SelectItem>
                        <SelectItem value="7">Semester 7</SelectItem>
                        <SelectItem value="8">Semester 8</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="semester_start">Semester Start Date</Label>
                    <Input
                      id="semester_start"
                      type="date"
                      value={settings.academic_calendar?.semester_start_date || ''}
                      onChange={(e) => setSettings(prev => ({
                        ...prev,
                        academic_calendar: {
                          ...prev.academic_calendar,
                          semester_start_date: e.target.value
                        }
                      }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="semester_end">Semester End Date</Label>
                    <Input
                      id="semester_end"
                      type="date"
                      value={settings.academic_calendar?.semester_end_date || ''}
                      onChange={(e) => setSettings(prev => ({
                        ...prev,
                        academic_calendar: {
                          ...prev.academic_calendar,
                          semester_end_date: e.target.value
                        }
                      }))}
                    />
                  </div>
                </div>
                <Button 
                  onClick={() => saveSettings('academic_calendar', settings.academic_calendar)}
                  disabled={saving}
                  className="w-full md:w-auto"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                  Save Academic Calendar
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Calendar PDFs Tab */}
          <TabsContent value="calendar-docs">
            <Card>
              <CardHeader>
                <CardTitle>Academic Calendar PDFs</CardTitle>
                <CardDescription>
                  Upload and manage academic calendar PDF documents by academic year
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Upload Section */}
                <div className="border rounded-lg p-4 space-y-4 bg-muted/10">
                  <h3 className="font-semibold">Upload Academic Calendar</h3>
                  <div className="flex items-center gap-4">
                    <div className="flex-1">
                      <Label htmlFor="calendar-upload" className="sr-only">
                        Upload Calendar PDF
                      </Label>
                      <Input
                        id="calendar-upload"
                        type="file"
                        accept=".pdf"
                        onChange={uploadCalendarFile}
                        disabled={uploading}
                        className="file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/80"
                      />
                    </div>
                    <Button
                      disabled={uploading}
                      className="w-auto"
                    >
                      {uploading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          Uploading...
                        </>
                      ) : (
                        <>
                          <Upload className="h-4 w-4 mr-2" />
                          Upload PDF
                        </>
                      )}
                    </Button>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Only PDF files are allowed. You'll be prompted to enter the academic year (e.g., 2024-2025).
                  </p>
                </div>

                {/* Calendar Files Table */}
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Academic Year</TableHead>
                        <TableHead>File Name</TableHead>
                        <TableHead>Upload Date</TableHead>
                        <TableHead>File Size</TableHead>
                        <TableHead className="w-32">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {calendarFiles.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                            No academic calendar files uploaded yet
                          </TableCell>
                        </TableRow>
                      ) : (
                        calendarFiles.map((file) => (
                          <TableRow key={file.id}>
                            <TableCell>
                              <Badge variant="outline">{file.academic_year}</Badge>
                            </TableCell>
                            <TableCell>
                              <a 
                                href={file.file_url} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-primary hover:underline flex items-center gap-2"
                              >
                                <FileText className="h-4 w-4" />
                                {file.file_name}
                              </a>
                            </TableCell>
                            <TableCell>
                              {new Date(file.uploaded_at).toLocaleDateString()}
                            </TableCell>
                            <TableCell>
                              {file.file_size ? `${(file.file_size / 1024 / 1024).toFixed(2)} MB` : 'N/A'}
                            </TableCell>
                            <TableCell>
                              <div className="flex gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  asChild
                                >
                                  <a href={file.file_url} target="_blank" rel="noopener noreferrer">
                                    View
                                  </a>
                                </Button>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => deleteCalendarFile(file.id)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Institution Info */}
          <TabsContent value="institution">
            <Card>
              <CardHeader>
                <CardTitle>Institution Information</CardTitle>
                <CardDescription>
                  Configure institution details, logo and contact information
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="institute_name">Institute Name</Label>
                    <Input
                      id="institute_name"
                      value={settings.institution_info?.institute_name || ''}
                      onChange={(e) => setSettings(prev => ({
                        ...prev,
                        institution_info: {
                          ...prev.institution_info,
                          institute_name: e.target.value
                        }
                      }))}
                      placeholder="University of Technology"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="institute_code">Institute Code</Label>
                    <Input
                      id="institute_code"
                      value={settings.institution_info?.institute_code || ''}
                      onChange={(e) => setSettings(prev => ({
                        ...prev,
                        institution_info: {
                          ...prev.institution_info,
                          institute_code: e.target.value
                        }
                      }))}
                      placeholder="UOT"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="logo_url">Logo URL</Label>
                    <Input
                      id="logo_url"
                      value={settings.institution_info?.logo_url || ''}
                      onChange={(e) => setSettings(prev => ({
                        ...prev,
                        institution_info: {
                          ...prev.institution_info,
                          logo_url: e.target.value
                        }
                      }))}
                      placeholder="https://example.com/logo.png"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="contact_email">Contact Email</Label>
                    <Input
                      id="contact_email"
                      type="email"
                      value={settings.institution_info?.contact_email || ''}
                      onChange={(e) => setSettings(prev => ({
                        ...prev,
                        institution_info: {
                          ...prev.institution_info,
                          contact_email: e.target.value
                        }
                      }))}
                      placeholder="admin@university.edu"
                    />
                  </div>
                </div>
                <Button 
                  onClick={() => saveSettings('institution_info', settings.institution_info)}
                  disabled={saving}
                  className="w-full md:w-auto"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                  Save Institution Info
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Grading Scale */}
          <TabsContent value="grading">
            <Card>
              <CardHeader>
                <CardTitle>Grading Scale Configuration</CardTitle>
                <CardDescription>
                  Configure grade values, points and descriptions
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Add New Grade */}
                <div className="border rounded-lg p-4 space-y-4 bg-muted/10">
                  <h3 className="font-semibold">Add New Grade</h3>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <Select
                      value={newGrade.grade || ''}
                      onValueChange={(value) => setNewGrade(prev => ({ ...prev, grade: value as GradeValue['grade'] }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select grade" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="A+">A+</SelectItem>
                        <SelectItem value="A">A</SelectItem>
                        <SelectItem value="A-">A-</SelectItem>
                        <SelectItem value="B+">B+</SelectItem>
                        <SelectItem value="B">B</SelectItem>
                        <SelectItem value="B-">B-</SelectItem>
                        <SelectItem value="C+">C+</SelectItem>
                        <SelectItem value="C">C</SelectItem>
                        <SelectItem value="C-">C-</SelectItem>
                        <SelectItem value="D+">D+</SelectItem>
                        <SelectItem value="D">D</SelectItem>
                        <SelectItem value="F">F</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input
                      type="number"
                      placeholder="Numeric Value"
                      value={newGrade.numeric_value || ''}
                      onChange={(e) => setNewGrade(prev => ({ ...prev, numeric_value: parseFloat(e.target.value) }))}
                    />
                    <Input
                      type="number"
                      placeholder="Grade Point"
                      value={newGrade.grade_point || ''}
                      onChange={(e) => setNewGrade(prev => ({ ...prev, grade_point: parseFloat(e.target.value) }))}
                    />
                    <Input
                      placeholder="Description"
                      value={newGrade.description || ''}
                      onChange={(e) => setNewGrade(prev => ({ ...prev, description: e.target.value }))}
                    />
                  </div>
                  <Button onClick={addNewGrade} className="w-full md:w-auto">
                    <Plus className="h-4 w-4 mr-2" />
                    Add Grade
                  </Button>
                </div>

                {/* Grades Table */}
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Grade</TableHead>
                        <TableHead>Numeric Value</TableHead>
                        <TableHead>Grade Point</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead className="w-20">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {gradeValues.map((grade) => (
                        <TableRow key={grade.grade}>
                          <TableCell>
                            <Badge variant="outline">{grade.grade}</Badge>
                          </TableCell>
                          <TableCell>{grade.numeric_value}</TableCell>
                          <TableCell>{grade.grade_point}</TableCell>
                          <TableCell>{grade.description}</TableCell>
                          <TableCell>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => deleteGradeValue(grade.grade)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Email Settings */}
          <TabsContent value="email">
            <Card>
              <CardHeader>
                <CardTitle>Email / SMTP Settings</CardTitle>
                <CardDescription>
                  Configure SMTP server settings for sending emails
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="smtp_host">SMTP Host</Label>
                    <Input
                      id="smtp_host"
                      value={settings.smtp_config?.smtp_host || ''}
                      onChange={(e) => setSettings(prev => ({
                        ...prev,
                        smtp_config: {
                          ...prev.smtp_config,
                          smtp_host: e.target.value
                        }
                      }))}
                      placeholder="smtp.gmail.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="smtp_port">SMTP Port</Label>
                    <Input
                      id="smtp_port"
                      type="number"
                      value={settings.smtp_config?.smtp_port || ''}
                      onChange={(e) => setSettings(prev => ({
                        ...prev,
                        smtp_config: {
                          ...prev.smtp_config,
                          smtp_port: parseInt(e.target.value)
                        }
                      }))}
                      placeholder="587"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="smtp_username">SMTP Username</Label>
                    <Input
                      id="smtp_username"
                      value={settings.smtp_config?.smtp_username || ''}
                      onChange={(e) => setSettings(prev => ({
                        ...prev,
                        smtp_config: {
                          ...prev.smtp_config,
                          smtp_username: e.target.value
                        }
                      }))}
                      placeholder="username@gmail.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="smtp_password">SMTP Password</Label>
                    <Input
                      id="smtp_password"
                      type="password"
                      value={settings.smtp_config?.smtp_password || ''}
                      onChange={(e) => setSettings(prev => ({
                        ...prev,
                        smtp_config: {
                          ...prev.smtp_config,
                          smtp_password: e.target.value
                        }
                      }))}
                      placeholder="••••••••"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="sender_email">Sender Email</Label>
                    <Input
                      id="sender_email"
                      type="email"
                      value={settings.smtp_config?.sender_email || ''}
                      onChange={(e) => setSettings(prev => ({
                        ...prev,
                        smtp_config: {
                          ...prev.smtp_config,
                          sender_email: e.target.value
                        }
                      }))}
                      placeholder="noreply@university.edu"
                    />
                  </div>
                </div>
                <Button 
                  onClick={() => saveSettings('smtp_config', settings.smtp_config)}
                  disabled={saving}
                  className="w-full md:w-auto"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                  Save SMTP Settings
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Attendance Threshold */}
          <TabsContent value="attendance">
            <Card>
              <CardHeader>
                <CardTitle>Attendance Threshold Settings</CardTitle>
                <CardDescription>
                  Configure minimum attendance percentage requirements
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="min_attendance">Minimum Attendance Percentage (%)</Label>
                  <Input
                    id="min_attendance"
                    type="number"
                    min="0"
                    max="100"
                    value={settings.attendance_threshold?.minimum_percentage || ''}
                    onChange={(e) => setSettings(prev => ({
                      ...prev,
                      attendance_threshold: {
                        ...prev.attendance_threshold,
                        minimum_percentage: parseInt(e.target.value)
                      }
                    }))}
                    placeholder="75"
                  />
                  <p className="text-sm text-muted-foreground">
                    Students must maintain at least this percentage of attendance
                  </p>
                </div>
                <Button 
                  onClick={() => saveSettings('attendance_threshold', settings.attendance_threshold)}
                  disabled={saving}
                  className="w-full md:w-auto"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                  Save Attendance Settings
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Branding Options */}
          <TabsContent value="branding">
            <Card>
              <CardHeader>
                <CardTitle>Branding Options</CardTitle>
                <CardDescription>
                  Configure theme colors for different user roles
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="admin_color">Admin Theme Color</Label>
                    <Input
                      id="admin_color"
                      type="color"
                      value={settings.branding_config?.admin_color || '#2563eb'}
                      onChange={(e) => setSettings(prev => ({
                        ...prev,
                        branding_config: {
                          ...prev.branding_config,
                          admin_color: e.target.value
                        }
                      }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="student_color">Student Theme Color</Label>
                    <Input
                      id="student_color"
                      type="color"
                      value={settings.branding_config?.student_color || '#16a34a'}
                      onChange={(e) => setSettings(prev => ({
                        ...prev,
                        branding_config: {
                          ...prev.branding_config,
                          student_color: e.target.value
                        }
                      }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="faculty_color">Faculty Theme Color</Label>
                    <Input
                      id="faculty_color"
                      type="color"
                      value={settings.branding_config?.faculty_color || '#dc2626'}
                      onChange={(e) => setSettings(prev => ({
                        ...prev,
                        branding_config: {
                          ...prev.branding_config,
                          faculty_color: e.target.value
                        }
                      }))}
                    />
                  </div>
                </div>
                <Button 
                  onClick={() => saveSettings('branding_config', settings.branding_config)}
                  disabled={saving}
                  className="w-full md:w-auto"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                  Save Branding Settings
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}