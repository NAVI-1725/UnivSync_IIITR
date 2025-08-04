import jsPDF from 'jspdf';
import 'jspdf-autotable';

interface TranscriptData {
  student: {
    full_name: string;
    user_id_custom: string;
    branch: string;
    year: number;
    joining_year: number;
    graduation_year?: number;
    is_alumni: boolean;
  };
  stats: {
    cgpa: number;
    totalCredits: number;
    totalSemesters: number;
  };
  ranking?: {
    rank_in_branch: number;
    total_students_branch: number;
    rank_in_batch: number;
    total_students_batch: number;
    branch: string;
  };
  semesters: Array<{
    semester: number;
    year: string;
    courses: Array<{
      course_code: string;
      course_name: string;
      credits: number;
      grade: string;
    }>;
    semesterGPA: number;
    totalCredits: number;
  }>;
}

export const generateEnhancedTranscriptPDF = (data: TranscriptData, options?: {
  selectedSemester?: number;
  exportType?: 'all' | 'year';
  selectedYear?: number;
}) => {
  const doc = new jsPDF();
  const { student, stats, ranking, semesters } = data;
  const { selectedSemester, exportType = 'all', selectedYear } = options || {};
  
  // Filter data based on export options
  let filteredSemesters = semesters;
  if (selectedSemester) {
    filteredSemesters = semesters.filter(s => s.semester === selectedSemester);
  } else if (exportType === 'year' && selectedYear) {
    filteredSemesters = semesters.filter(s => {
      const year = Math.ceil(s.semester / 2);
      return year === selectedYear;
    });
  }

  // Add institutional logo and branding
  const addHeader = (doc: jsPDF, pageNumber: number, totalPages: number) => {
    doc.setFontSize(24);
    doc.setFont("helvetica", "bold");
    doc.text('INDIAN INSTITUTE OF INFORMATION TECHNOLOGY', 105, 20, { align: 'center' });
    
    doc.setFontSize(18);
    doc.text('RAICHUR - 584 104, KARNATAKA, INDIA', 105, 30, { align: 'center' });
    
    // Add decorative line
    doc.setLineWidth(0.5);
    doc.line(20, 35, 190, 35);
    
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text('OFFICIAL ACADEMIC TRANSCRIPT', 105, 45, { align: 'center' });
    
    // Add status watermark for alumni
    if (student.is_alumni) {
      doc.setFontSize(8);
      doc.setTextColor(128, 128, 128);
      doc.text('ALUMNI COPY - FINAL TRANSCRIPT', 105, 50, { align: 'center' });
      doc.setTextColor(0, 0, 0);
    } else {
      doc.setFontSize(8);
      doc.setTextColor(255, 0, 0);
      doc.text('PROVISIONAL TRANSCRIPT', 105, 50, { align: 'center' });
      doc.setTextColor(0, 0, 0);
    }
    
    // Page numbering
    doc.setFontSize(8);
    doc.text(`Page ${pageNumber} of ${totalPages}`, 190, 15, { align: 'right' });
  };

  const addStudentInfo = (doc: jsPDF) => {
    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    
    // Student details section
    doc.setFont("helvetica", "bold");
    doc.text('STUDENT INFORMATION', 20, 70);
    doc.setFont("helvetica", "normal");
    
    const studentInfo = [
      ['Full Name:', student.full_name],
      ['Student ID:', student.user_id_custom],
      ['Branch/Program:', `${student.branch?.toUpperCase()} - Bachelor of Technology`],
      ['Year of Admission:', student.joining_year.toString()],
      ['Current Status:', student.is_alumni ? `Graduated (${student.graduation_year})` : `Active - Year ${student.year}`]
    ];

    let yPos = 80;
    studentInfo.forEach(([label, value]) => {
      doc.setFont("helvetica", "normal");
      doc.text(label, 25, yPos);
      doc.setFont("helvetica", "bold");
      doc.text(value, 80, yPos);
      yPos += 8;
    });

    // Academic summary section
    doc.setFont("helvetica", "bold");
    doc.text('ACADEMIC SUMMARY', 120, 70);
    doc.setFont("helvetica", "normal");
    
    const academicInfo = [
      ['CGPA:', stats.cgpa.toFixed(2)],
      ['Total Credits:', stats.totalCredits.toString()],
      ['Semesters Completed:', stats.totalSemesters.toString()],
      ...(ranking ? [
        ['Branch Rank:', `${ranking.rank_in_branch} of ${ranking.total_students_branch}`],
        ['Batch Rank:', `${ranking.rank_in_batch} of ${ranking.total_students_batch}`]
      ] : [])
    ];

    yPos = 80;
    academicInfo.forEach(([label, value]) => {
      doc.setFont("helvetica", "normal");
      doc.text(label, 125, yPos);
      doc.setFont("helvetica", "bold");
      doc.text(value, 160, yPos);
      yPos += 8;
    });

    return Math.max(yPos + 15, 135);
  };

  const addFooter = (doc: jsPDF, pageNumber: number) => {
    const pageHeight = doc.internal.pageSize.height;
    
    // Add institutional seal area (placeholder)
    doc.setFontSize(8);
    doc.text('REGISTRAR SEAL', 30, pageHeight - 30);
    doc.rect(25, pageHeight - 40, 40, 15);
    
    // Add signature area
    doc.text('REGISTRAR SIGNATURE', 140, pageHeight - 30);
    doc.line(135, pageHeight - 35, 185, pageHeight - 35);
    
    // Add generation info
    doc.setFontSize(7);
    doc.text(`Generated on: ${new Date().toLocaleDateString('en-IN')} at ${new Date().toLocaleTimeString('en-IN')}`, 20, pageHeight - 15);
    doc.text('This is a computer-generated document. No signature required.', 20, pageHeight - 10);
    doc.text('© IIIT Raichur ERP System', 105, pageHeight - 5, { align: 'center' });
  };

  // Start document generation
  let currentPage = 1;
  const totalPages = Math.ceil(filteredSemesters.length / 2) + 1; // Estimate

  addHeader(doc, currentPage, totalPages);
  let yPosition = addStudentInfo(doc);

  // Add semester data with handling for missing semesters
  if (filteredSemesters.length === 0) {
    doc.setFontSize(12);
    doc.text('No semester data available for the selected criteria.', 20, yPosition);
    yPosition += 20;
  } else {
    filteredSemesters.forEach((semester, index) => {
    // Check if we need a new page
    if (yPosition > 220) {
      addFooter(doc, currentPage);
      doc.addPage();
      currentPage++;
      addHeader(doc, currentPage, totalPages);
      yPosition = 70;
    }

    // Semester header
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(`Semester ${semester.semester} (${semester.year})`, 20, yPosition);
    doc.text(`GPA: ${semester.semesterGPA}`, 160, yPosition);
    doc.text(`Credits: ${semester.totalCredits}`, 160, yPosition + 8);
    
    yPosition += 20;

    // Course table
    const tableData = semester.courses.map(course => [
      course.course_code,
      course.course_name,
      course.credits.toString(),
      course.grade
    ]);

    (doc as any).autoTable({
      startY: yPosition,
      head: [['Course Code', 'Course Name', 'Credits', 'Grade']],
      body: tableData,
      margin: { left: 20, right: 20 },
      styles: { 
        fontSize: 9,
        cellPadding: 3
      },
      headStyles: { 
        fillColor: [41, 128, 185],
        textColor: 255,
        fontStyle: 'bold'
      },
      alternateRowStyles: {
        fillColor: [245, 245, 245]
      },
      didDrawPage: (data: any) => {
        yPosition = data.cursor.y + 15;
      }
    });
    });
  }

  // Add final footer
  addFooter(doc, currentPage);

  // Generate filename
  const timestamp = new Date().toISOString().split('T')[0];
  let filename = 'Transcript_';
  filename += `${student.full_name.replace(/\s+/g, '_')}_`;
  filename += `${student.user_id_custom}_`;
  
  if (selectedSemester) {
    filename += `Sem${selectedSemester}_`;
  } else if (exportType === 'year' && selectedYear) {
    filename += `Year${selectedYear}_`;
  } else {
    filename += 'Complete_';
  }
  
  filename += `${timestamp}.pdf`;

  return { doc, filename };
};