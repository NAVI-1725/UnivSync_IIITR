import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { Download, Calendar, MapPin, Clock, FileText, User, Hash } from 'lucide-react';
import { format } from 'date-fns';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

interface HallTicket {
  id: string;
  ticket_number: string;
  generated_at: string;
  download_count: number;
  session_id: string;
  student_id: string;
  exam_sessions: { 
    session_name: string; 
    start_date: string; 
    end_date: string;
    academic_year: number;
    target_joining_years: number[];
  } | null;
}

interface StudentProfile {
  id: string;
  user_id_custom: string;
  full_name: string;
  email: string;
  branch: string;
  year: number;
}

interface ExamSchedule {
  id: string;
  exam_name: string;
  exam_code: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  venue_name: string;
  venue_code: string;
  course_name: string;
  course_code: string;
  seat_number?: string;
  room_number?: string;
}

export default function HallTicketViewer() {
  const [hallTickets, setHallTickets] = useState<HallTicket[]>([]);
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null);
  const [examSchedules, setExamSchedules] = useState<{ [key: string]: ExamSchedule[] }>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHallTickets();
  }, []);

  const fetchHallTickets = async () => {
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) return;

      // Fetch student profile
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.user.id)
        .single();

      if (profileError) throw profileError;
      setStudentProfile(profile);

      // Fetch hall tickets
      const { data: tickets, error: ticketsError } = await supabase
        .from('hall_tickets')
        .select(`
          *,
          exam_sessions(
            session_name, 
            start_date, 
            end_date,
            academic_year,
            target_joining_years
          )
        `)
        .eq('student_id', user.user.id)
        .eq('status', 'active');

      if (ticketsError) throw ticketsError;
      setHallTickets(tickets || []);

      // Fetch exam schedules for each session
      const schedules: { [key: string]: ExamSchedule[] } = {};
      for (const ticket of tickets || []) {
        const examData = await fetchExamSchedule(ticket.session_id, user.user.id);
        schedules[ticket.session_id] = examData;
      }
      setExamSchedules(schedules);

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

  const fetchExamSchedule = async (sessionId: string, studentId: string) => {
    try {
      // Get student's exam registration
      const { data: registration } = await supabase
        .from('exam_registrations')
        .select('exams')
        .eq('session_id', sessionId)
        .eq('student_id', studentId)
        .single();

      if (!registration?.exams) return [];

      const examIds = Array.isArray(registration.exams) ? registration.exams.map(String) : [];
      
      if (examIds.length === 0) return [];
      
      // Get exam details with seat allocations
      const { data: exams } = await supabase
        .from('exams')
        .select(`
          id,
          exam_name,
          exam_code,
          exam_date,
          start_time,
          end_time,
          courses(course_name, course_code),
          exam_venues(venue_name, venue_code)
        `)
        .in('id', examIds)
        .order('exam_date', { ascending: true });

      // Get seat allocations
      const examSchedule: ExamSchedule[] = [];
      for (const exam of exams || []) {
        const { data: seatAllocation } = await supabase
          .from('seat_allocations')
          .select('seat_number, room_number')
          .eq('exam_id', exam.id)
          .eq('student_id', studentId)
          .single();

        examSchedule.push({
          id: exam.id,
          exam_name: exam.exam_name,
          exam_code: exam.exam_code,
          exam_date: exam.exam_date,
          start_time: exam.start_time,
          end_time: exam.end_time,
          venue_name: (exam.exam_venues as any)?.venue_name || 'TBA',
          venue_code: (exam.exam_venues as any)?.venue_code || 'TBA',
          course_name: (exam.courses as any)?.course_name || 'Unknown',
          course_code: (exam.courses as any)?.course_code || 'Unknown',
          seat_number: seatAllocation?.seat_number || 'TBA',
          room_number: seatAllocation?.room_number || 'TBA'
        });
      }

      return examSchedule;
    } catch (error: any) {
      console.error('Error fetching exam schedule:', error);
      return [];
    }
  };

  const generatePDF = async (ticket: HallTicket) => {
    if (!studentProfile) return;

    const pdf = new jsPDF();
    const pageWidth = pdf.internal.pageSize.width;
    const examData = examSchedules[ticket.session_id] || [];

    // Header with institute logo space
    pdf.setFontSize(22);
    pdf.setFont('helvetica', 'bold');
    pdf.text('IIIT RAICHUR CAMPUS HUB', pageWidth / 2, 25, { align: 'center' });
    
    pdf.setFontSize(18);
    pdf.text('EXAMINATION HALL TICKET', pageWidth / 2, 35, { align: 'center' });
    
    // Student Information Box
    pdf.setFontSize(12);
    pdf.setFont('helvetica', 'normal');
    pdf.rect(15, 45, pageWidth - 30, 35);
    
    // Student details in two columns
    pdf.setFont('helvetica', 'bold');
    pdf.text('Student Name:', 20, 55);
    pdf.text('Roll Number:', 20, 65);
    pdf.text('Branch:', 20, 75);
    
    pdf.text('Ticket Number:', pageWidth / 2 + 10, 55);
    pdf.text('Academic Year:', pageWidth / 2 + 10, 65);
    pdf.text('Semester:', pageWidth / 2 + 10, 75);

    pdf.setFont('helvetica', 'normal');
    pdf.text(studentProfile.full_name, 65, 55);
    pdf.text(studentProfile.user_id_custom, 65, 65);
    pdf.text(studentProfile.branch?.toUpperCase() || 'N/A', 65, 75);
    
    pdf.text(ticket.ticket_number, pageWidth / 2 + 55, 55);
    pdf.text(ticket.exam_sessions?.academic_year.toString() || 'N/A', pageWidth / 2 + 55, 65);
    pdf.text(ticket.exam_sessions?.target_joining_years.join(', ') || 'N/A', pageWidth / 2 + 55, 75);

    // Session Information
    pdf.setFont('helvetica', 'bold');
    pdf.text('Examination Session:', 20, 95);
    pdf.setFont('helvetica', 'normal');
    pdf.text(ticket.exam_sessions?.session_name || 'N/A', 20, 105);

    // Exam Schedule Table
    let startY = 120;
    pdf.setFont('helvetica', 'bold');
    pdf.text('EXAMINATION SCHEDULE', 20, startY);
    
    // Table headers
    const tableHeaders = [
      'Date', 'Time', 'Course Code', 'Course Name', 'Venue', 'Seat No.'
    ];
    
    // Table data
    const tableData = examData.map(exam => [
      format(new Date(exam.exam_date), 'dd/MM/yyyy'),
      `${exam.start_time} - ${exam.end_time}`,
      exam.course_code,
      exam.course_name.length > 25 ? exam.course_name.substring(0, 25) + '...' : exam.course_name,
      `${exam.venue_code}\n${exam.room_number}`,
      exam.seat_number
    ]);

    // Generate table using autoTable
    (pdf as any).autoTable({
      head: [tableHeaders],
      body: tableData,
      startY: startY + 10,
      theme: 'grid',
      styles: {
        fontSize: 9,
        cellPadding: 3,
      },
      headStyles: {
        fillColor: [41, 128, 185],
        textColor: 255,
        fontStyle: 'bold'
      },
      columnStyles: {
        0: { cellWidth: 25 },
        1: { cellWidth: 30 },
        2: { cellWidth: 25 },
        3: { cellWidth: 60 },
        4: { cellWidth: 30 },
        5: { cellWidth: 20 }
      }
    });

    // Instructions
    const finalY = (pdf as any).lastAutoTable.finalY + 20;
    pdf.setFont('helvetica', 'bold');
    pdf.text('INSTRUCTIONS:', 20, finalY);
    
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    const instructions = [
      '1. Bring this hall ticket to the examination hall',
      '2. Carry a valid photo ID along with this hall ticket',
      '3. Report to the examination venue 30 minutes before the exam',
      '4. Mobile phones and electronic devices are strictly prohibited',
      '5. Follow all COVID-19 safety protocols if applicable'
    ];
    
    instructions.forEach((instruction, index) => {
      pdf.text(instruction, 20, finalY + 10 + (index * 7));
    });

    // Signature blocks
    pdf.setFontSize(10);
    pdf.text('Controller of Examinations', pageWidth - 60, finalY + 50);
    pdf.line(pageWidth - 80, finalY + 48, pageWidth - 20, finalY + 48);

    // Watermark
    pdf.setTextColor(200, 200, 200);
    pdf.setFontSize(30);
    pdf.text('IIIT RAICHUR', pageWidth / 2, pdf.internal.pageSize.height / 2, {
      align: 'center',
      angle: 45
    });

    // Footer
    pdf.setTextColor(0, 0, 0);
    pdf.setFontSize(8);
    pdf.text(
      `Generated on: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`,
      20,
      pdf.internal.pageSize.height - 10
    );
    
    // Save and download
    pdf.save(`hall-ticket-${ticket.ticket_number}.pdf`);
    
    // Update download count
    await supabase
      .from('hall_tickets')
      .update({ 
        is_downloaded: true, 
        download_count: ticket.download_count + 1,
        last_downloaded_at: new Date().toISOString()
      })
      .eq('id', ticket.id);

    toast({
      title: "Success",
      description: "Hall ticket downloaded successfully",
    });
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="container mx-auto p-6">Loading...</div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="container mx-auto p-6 space-y-6">
        <div className="flex items-center gap-2">
          <FileText className="h-6 w-6" />
          <h1 className="text-3xl font-bold">My Hall Tickets</h1>
        </div>

      {hallTickets.length === 0 ? (
        <Card className="bg-background/60 backdrop-blur-sm border-border/50">
          <CardContent className="p-8 text-center">
            <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-lg text-muted-foreground">No hall tickets available</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6">
          {hallTickets.map((ticket) => {
            const examData = examSchedules[ticket.session_id] || [];
            return (
              <Card key={ticket.id} className="bg-background/60 backdrop-blur-sm border-border/50">
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <FileText className="h-5 w-5" />
                        Hall Ticket
                      </CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
                        Ticket Number: {ticket.ticket_number}
                      </p>
                    </div>
                    <Badge variant="default">Active</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">{studentProfile?.full_name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Hash className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">{studentProfile?.user_id_custom}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">
                        AY {ticket.exam_sessions?.academic_year} | Years {ticket.exam_sessions?.target_joining_years.join(', ')}
                      </span>
                    </div>
                  </div>

                  <div className="mb-6">
                    <h4 className="font-medium mb-3">Exam Schedule</h4>
                    {examData.length > 0 ? (
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Date</TableHead>
                              <TableHead>Time</TableHead>
                              <TableHead>Course</TableHead>
                              <TableHead>Venue</TableHead>
                              <TableHead>Seat</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {examData.map((exam) => (
                              <TableRow key={exam.id}>
                                <TableCell>
                                  {format(new Date(exam.exam_date), 'MMM dd, yyyy')}
                                </TableCell>
                                <TableCell>
                                  {exam.start_time} - {exam.end_time}
                                </TableCell>
                                <TableCell>
                                  <div>
                                    <div className="font-medium">{exam.course_code}</div>
                                    <div className="text-sm text-muted-foreground">
                                      {exam.course_name}
                                    </div>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <div>
                                    <div className="font-medium">{exam.venue_code}</div>
                                    <div className="text-sm text-muted-foreground">
                                      Room: {exam.room_number}
                                    </div>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <Badge variant="outline">{exam.seat_number}</Badge>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">No exams scheduled</p>
                    )}
                  </div>
                  
                  <div className="flex gap-2">
                    <Button 
                      onClick={() => generatePDF(ticket)}
                      className="flex items-center gap-2"
                    >
                      <Download className="h-4 w-4" />
                      Download PDF
                    </Button>
                    <div className="text-sm text-muted-foreground flex items-center">
                      Downloaded {ticket.download_count} times
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      </div>
    </AppLayout>
  );
}