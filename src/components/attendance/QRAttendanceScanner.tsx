import React, { useState, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { QrCode, Upload, Camera, CheckCircle, XCircle, Clock } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface QRAttendanceScannerProps {
  courseId: string;
  classDate: string;
  onAttendanceMarked?: () => void;
}

interface AttendanceRecord {
  student_id: string;
  student_name: string;
  user_id_custom: string;
  status: 'present' | 'absent' | 'pending';
  marked_at?: string;
  proof_url?: string;
}

export const QRAttendanceScanner: React.FC<QRAttendanceScannerProps> = ({
  courseId,
  classDate,
  onAttendanceMarked
}) => {
  const { user } = useAuth();
  const [attendanceMethod, setAttendanceMethod] = useState<'qr' | 'manual' | 'bulk'>('qr');
  const [qrCode, setQrCode] = useState('');
  const [studentId, setStudentId] = useState('');
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Generate QR Code for attendance
  const generateQRCode = () => {
    const qrData = `ATTENDANCE:${courseId}:${classDate}:${Date.now()}`;
    setQrCode(qrData);
    toast({
      title: 'QR Code Generated',
      description: 'Students can now scan this code to mark attendance',
    });
  };

  // Mark attendance via QR scan
  const markAttendanceByQR = async (scannedData: string) => {
    if (!scannedData.startsWith('ATTENDANCE:')) {
      toast({
        title: 'Invalid QR Code',
        description: 'This QR code is not for attendance',
        variant: 'destructive',
      });
      return;
    }

    const [, scannedCourseId, scannedDate] = scannedData.split(':');
    
    if (scannedCourseId !== courseId || scannedDate !== classDate) {
      toast({
        title: 'Invalid QR Code',
        description: 'QR code is for a different class or date',
        variant: 'destructive',
      });
      return;
    }

    // In real implementation, this would get student ID from the scanner
    // For demo, we'll use the manual student ID input
    await markAttendance(studentId, 'present');
  };

  // Mark attendance manually
  const markAttendance = async (studentIdCustom: string, status: 'present' | 'absent', proofFile?: File) => {
    if (!studentIdCustom) {
      toast({
        title: 'Error',
        description: 'Please enter student ID',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);

    try {
      // Find student by custom ID
      const { data: student, error: studentError } = await supabase
        .from('profiles')
        .select('id, full_name, user_id_custom')
        .eq('user_id_custom', studentIdCustom)
        .eq('role', 'student')
        .maybeSingle();

      if (studentError || !student) {
        toast({
          title: 'Error',
          description: 'Student not found',
          variant: 'destructive',
        });
        return;
      }

      let proofUrl = '';
      
      // Upload proof if provided
      if (proofFile) {
        const fileName = `attendance_proof_${student.id}_${Date.now()}.${proofFile.name.split('.').pop()}`;
        const { error: uploadError, data } = await supabase.storage
          .from('leave-documents')
          .upload(fileName, proofFile);

        if (uploadError) {
          console.error('Upload error:', uploadError);
        } else {
          const { data: { publicUrl } } = supabase.storage
            .from('leave-documents')
            .getPublicUrl(fileName);
          proofUrl = publicUrl;
        }
      }

      // Mark attendance
      const { error: attendanceError } = await supabase
        .from('attendance_records')
        .upsert({
          student_id: student.id,
          course_id: courseId,
          faculty_id: user?.id,
          date: classDate,
          present: status === 'present',
          marked_at: new Date().toISOString(),
        });

      if (attendanceError) throw attendanceError;

      // Update local records
      const newRecord: AttendanceRecord = {
        student_id: student.id,
        student_name: student.full_name,
        user_id_custom: student.user_id_custom,
        status,
        marked_at: new Date().toISOString(),
        proof_url: proofUrl,
      };

      setAttendanceRecords(prev => {
        const existing = prev.findIndex(r => r.student_id === student.id);
        if (existing >= 0) {
          const updated = [...prev];
          updated[existing] = newRecord;
          return updated;
        }
        return [...prev, newRecord];
      });

      setStudentId('');
      
      toast({
        title: 'Success',
        description: `Attendance marked as ${status} for ${student.full_name}`,
      });

      onAttendanceMarked?.();

    } catch (error) {
      console.error('Error marking attendance:', error);
      toast({
        title: 'Error',
        description: 'Failed to mark attendance',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  // Handle file upload for manual attendance
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && studentId) {
      markAttendance(studentId, 'present', file);
    }
  };

  return (
    <div className="space-y-6">
      {/* Method Selection */}
      <Card className="glass-card">
        <CardHeader>
          <CardTitle>Attendance Method</CardTitle>
          <CardDescription>Choose how to mark attendance for this class</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Button
              variant={attendanceMethod === 'qr' ? 'default' : 'outline'}
              onClick={() => setAttendanceMethod('qr')}
              className="flex items-center gap-2"
            >
              <QrCode className="h-4 w-4" />
              QR Code
            </Button>
            <Button
              variant={attendanceMethod === 'manual' ? 'default' : 'outline'}
              onClick={() => setAttendanceMethod('manual')}
              className="flex items-center gap-2"
            >
              <Camera className="h-4 w-4" />
              Manual Entry
            </Button>
            <Button
              variant={attendanceMethod === 'bulk' ? 'default' : 'outline'}
              onClick={() => setAttendanceMethod('bulk')}
              className="flex items-center gap-2"
            >
              <Upload className="h-4 w-4" />
              Bulk Upload
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* QR Code Method */}
      {attendanceMethod === 'qr' && (
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5" />
              QR Code Attendance
            </CardTitle>
            <CardDescription>
              Generate a QR code for students to scan and mark their attendance
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button onClick={generateQRCode} className="w-full">
              Generate QR Code for Class
            </Button>
            
            {qrCode && (
              <div className="flex flex-col items-center space-y-4 p-6 border rounded-lg bg-white">
                <div className="text-6xl font-mono break-all text-center bg-gray-100 p-4 rounded">
                  {/* In real implementation, this would be an actual QR code */}
                  [QR CODE]<br/>
                  <span className="text-xs">{qrCode}</span>
                </div>
                <p className="text-sm text-muted-foreground text-center">
                  Students should scan this code to mark attendance
                </p>
                <Badge variant="secondary">
                  <Clock className="h-3 w-3 mr-1" />
                  Valid for this class only
                </Badge>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Manual Entry Method */}
      {attendanceMethod === 'manual' && (
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5" />
              Manual Attendance Entry
            </CardTitle>
            <CardDescription>
              Enter student IDs manually or upload proof documents
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="studentId">Student ID</Label>
              <Input
                id="studentId"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                placeholder="Enter student ID (e.g., CSE2021B0001)"
              />
            </div>
            
            <div className="flex gap-2">
              <Button
                onClick={() => markAttendance(studentId, 'present')}
                disabled={loading || !studentId}
                className="flex-1"
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                Mark Present
              </Button>
              <Button
                variant="destructive"
                onClick={() => markAttendance(studentId, 'absent')}
                disabled={loading || !studentId}
                className="flex-1"
              >
                <XCircle className="h-4 w-4 mr-2" />
                Mark Absent
              </Button>
            </div>

            <div>
              <Label>Upload Proof (Optional)</Label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf"
                onChange={handleFileUpload}
                className="hidden"
              />
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={!studentId}
                className="w-full mt-2"
              >
                <Upload className="h-4 w-4 mr-2" />
                Upload Attendance Proof
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Attendance Records */}
      {attendanceRecords.length > 0 && (
        <Card className="glass-card">
          <CardHeader>
            <CardTitle>Today's Attendance</CardTitle>
            <CardDescription>
              {attendanceRecords.filter(r => r.status === 'present').length} present, 
              {attendanceRecords.filter(r => r.status === 'absent').length} absent
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {attendanceRecords.map((record) => (
                <div
                  key={record.student_id}
                  className="flex items-center justify-between p-3 border rounded-lg"
                >
                  <div>
                    <p className="font-medium">{record.student_name}</p>
                    <p className="text-sm text-muted-foreground">{record.user_id_custom}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={record.status === 'present' ? 'default' : 'destructive'}
                    >
                      {record.status === 'present' ? (
                        <CheckCircle className="h-3 w-3 mr-1" />
                      ) : (
                        <XCircle className="h-3 w-3 mr-1" />
                      )}
                      {record.status}
                    </Badge>
                    {record.proof_url && (
                      <Badge variant="secondary">
                        <Upload className="h-3 w-3 mr-1" />
                        Proof
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};