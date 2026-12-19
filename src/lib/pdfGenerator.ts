import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { ClassSection, TeacherProfile } from '../types';
import type { StudentExamResult, WeightedStudentResult } from './calculations';

const BRAND_RGB: [number, number, number] = [47, 102, 77]; // #2F664D botanical green
const INK_RGB: [number, number, number] = [28, 36, 33]; // #1C2421
const MUTED_RGB: [number, number, number] = [92, 102, 96]; // #5C6660
const SAGE_FILL: [number, number, number] = [235, 242, 238]; // #EBF2EE
const BORDER_RGB: [number, number, number] = [196, 204, 198];
const PASS_RGB: [number, number, number] = [30, 122, 76];
const FAIL_RGB: [number, number, number] = [185, 56, 44];

interface MarksheetDrawOptions {
  doc: jsPDF;
  profile: TeacherProfile;
  cls: ClassSection;
  titleLabel: string;
  subtitleLabel: string;
  studentName: string;
  rollNumber: string;
  dob?: string;
  gender?: string;
  parentName?: string;
  parentContact?: string;
  photoDataUrl?: string;
  remarksText: string;
  attendanceSummary?: string;
  rows: (string | number)[][];
  columns: string[];
  totalText: string;
  percentageText: string;
  gradeText: string;
  gpaText: string;
  rankText: string;
  resultPassed: boolean;
  hasData: boolean;
}

function drawFormalMarksheetPage(opts: MarksheetDrawOptions) {
  const { doc, profile, cls } = opts;
  const pageW = doc.internal.pageSize.getWidth(); // 210mm A4
  const pageH = doc.internal.pageSize.getHeight(); // 297mm A4

  // Formal double frame
  doc.setDrawColor(...BRAND_RGB);
  doc.setLineWidth(1.2);
  doc.rect(8, 8, pageW - 16, pageH - 16);
  doc.setLineWidth(0.35);
  doc.rect(10.5, 10.5, pageW - 21, pageH - 21);

  // Subtle corner ticks inside the double frame
  const c = 3;
  doc.setLineWidth(0.6);
  const corners = [
    [10.5, 10.5, 1, 1],
    [pageW - 10.5, 10.5, -1, 1],
    [10.5, pageH - 10.5, 1, -1],
    [pageW - 10.5, pageH - 10.5, -1, -1],
  ];
  corners.forEach(([x, y, dx, dy]) => {
    doc.line(x, y + dy * c, x + dx * c, y + dy * c);
    doc.line(x + dx * c, y, x + dx * c, y + dy * c);
  });

  // Header band
  let y = 18;
  const leftMargin = 18;
  const rightEdge = pageW - 18;

  if (profile.logoDataUrl && profile.logoDataUrl.startsWith('data:image/')) {
    try {
      doc.addImage(profile.logoDataUrl, 'JPEG', leftMargin, y - 1, 20, 20);
    } catch {
      // Fallback monogram drawn silently
      doc.setFillColor(...SAGE_FILL);
      doc.rect(leftMargin, y - 1, 20, 20, 'F');
    }
  } else {
    doc.setFillColor(...SAGE_FILL);
    doc.setDrawColor(...BRAND_RGB);
    doc.setLineWidth(0.4);
    doc.rect(leftMargin, y - 1, 20, 20, 'FD');
    doc.setTextColor(...BRAND_RGB);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    const initials = (profile.schoolName || 'TD')
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('');
    doc.text(initials || 'TD', leftMargin + 10, y + 11, { align: 'center' });
  }

  doc.setTextColor(...BRAND_RGB);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(profile.schoolName || 'School Name', pageW / 2 + 4, y + 5, {
    align: 'center',
    maxWidth: 126,
  });

  doc.setTextColor(...MUTED_RGB);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const subParts = [profile.schoolAddress, profile.schoolPhone].filter(Boolean);
  if (subParts.length > 0) {
    doc.text(subParts.join('  ·  '), pageW / 2 + 4, y + 11, {
      align: 'center',
      maxWidth: 126,
    });
  } else {
    doc.text(`Academic Session ${profile.academicYear || '2025-2026'}`, pageW / 2 + 4, y + 11, {
      align: 'center',
    });
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...INK_RGB);
  doc.text(opts.titleLabel.toUpperCase(), pageW / 2 + 4, y + 17.5, {
    align: 'center',
  });

  y += 24;
  doc.setDrawColor(...BRAND_RGB);
  doc.setLineWidth(0.5);
  doc.line(leftMargin, y, rightEdge, y);

  // Exam title banner
  y += 5;
  doc.setFillColor(...SAGE_FILL);
  doc.rect(leftMargin, y, rightEdge - leftMargin, 8, 'F');
  doc.setTextColor(...BRAND_RGB);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(opts.subtitleLabel, leftMargin + 4, y + 5.4);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Session: ${cls.academicYear || profile.academicYear || '—'}`,
    rightEdge - 4,
    y + 5.4,
    { align: 'right' }
  );

  // Student Details Block
  y += 12;
  const hasPhoto = Boolean(opts.photoDataUrl && opts.photoDataUrl.startsWith('data:image/'));
  const infoRight = hasPhoto ? rightEdge - 27 : rightEdge;

  doc.setDrawColor(...BORDER_RGB);
  doc.setLineWidth(0.3);
  doc.rect(leftMargin, y, infoRight - leftMargin, 26);

  doc.setFontSize(9);
  const col1Label = leftMargin + 4;
  const col1Val = leftMargin + 31;
  const col2Label = leftMargin + 82;
  const col2Val = leftMargin + 109;

  const drawField = (lx: number, vx: number, fy: number, label: string, val: string, maxW = 48) => {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...MUTED_RGB);
    doc.text(label, lx, fy);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...INK_RGB);
    doc.text(val || '—', vx, fy, { maxWidth: maxW });
  };

  drawField(col1Label, col1Val, y + 7, 'Student Name:', opts.studentName, 48);
  drawField(col2Label, col2Val, y + 7, 'Roll Number:', opts.rollNumber, 36);
  drawField(
    col1Label,
    col1Val,
    y + 14.5,
    'Class / Section:',
    `${cls.name}${cls.section ? ` - ${cls.section}` : ''}`,
    48
  );
  drawField(col2Label, col2Val, y + 14.5, 'Date of Birth:', opts.dob || '—', 36);
  drawField(col1Label, col1Val, y + 22, 'Parent / Guardian:', opts.parentName || '—', 48);
  drawField(col2Label, col2Val, y + 22, 'Gender:', opts.gender || '—', 36);

  if (hasPhoto && opts.photoDataUrl) {
    doc.setDrawColor(...BORDER_RGB);
    doc.rect(rightEdge - 23, y, 23, 26);
    try {
      doc.addImage(opts.photoDataUrl, 'JPEG', rightEdge - 22.3, y + 0.7, 21.6, 24.6);
    } catch {
      // skip invalid image
    }
  }

  // Marks Table
  y += 32;
  autoTable(doc, {
    startY: y,
    margin: { left: leftMargin, right: 18 },
    head: [opts.columns],
    body: opts.rows,
    theme: 'grid',
    headStyles: {
      fillColor: BRAND_RGB,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
      halign: 'left',
      cellPadding: 3.2,
    },
    bodyStyles: {
      textColor: INK_RGB,
      fontSize: 9,
      cellPadding: 3.0,
      lineColor: BORDER_RGB,
      lineWidth: 0.25,
    },
    alternateRowStyles: {
      fillColor: [248, 249, 247],
    },
    columnStyles: {
      0: { halign: 'left', cellWidth: 'auto' },
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'center' },
      5: { halign: 'center' },
    },
  });

  // Position below table
  const lastY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 60;
  y = lastY + 7;

  // Summary strip
  const boxCount = 5;
  const boxW = (rightEdge - leftMargin) / boxCount;
  doc.setDrawColor(...BORDER_RGB);
  doc.setFillColor(...SAGE_FILL);
  doc.rect(leftMargin, y, rightEdge - leftMargin, 18, 'FD');

  const summaryItems = [
    { label: 'Total Marks', value: opts.totalText, color: INK_RGB },
    { label: 'Percentage', value: opts.percentageText, color: INK_RGB },
    { label: 'Grade / GPA', value: `${opts.gradeText}  (${opts.gpaText})`, color: INK_RGB },
    { label: 'Class Rank', value: opts.rankText, color: INK_RGB },
    {
      label: 'Final Result',
      value: !opts.hasData ? 'PENDING' : opts.resultPassed ? 'PASS' : 'FAIL',
      color: !opts.hasData ? MUTED_RGB : opts.resultPassed ? PASS_RGB : FAIL_RGB,
    },
  ];

  summaryItems.forEach((item, idx) => {
    const bx = leftMargin + idx * boxW;
    if (idx > 0) {
      doc.setDrawColor(...BORDER_RGB);
      doc.line(bx, y, bx, y + 18);
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED_RGB);
    doc.text(item.label.toUpperCase(), bx + boxW / 2, y + 6, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...item.color);
    doc.text(item.value, bx + boxW / 2, y + 13.5, { align: 'center' });
  });

  // Attendance Row
  y += 24;
  doc.setDrawColor(...BORDER_RGB);
  doc.rect(leftMargin, y, rightEdge - leftMargin, 10);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED_RGB);
  doc.text('Attendance Summary:', leftMargin + 4, y + 6.4);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...INK_RGB);
  doc.text(
    opts.attendanceSummary || 'To be recorded in Attendance module (Stage 2)',
    leftMargin + 40,
    y + 6.4
  );

  // Teacher Remarks
  y += 16;
  doc.setDrawColor(...BORDER_RGB);
  doc.rect(leftMargin, y, rightEdge - leftMargin, 28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...BRAND_RGB);
  doc.text("Teacher's Remarks", leftMargin + 4, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...INK_RGB);
  const remarkLines = doc.splitTextToSize(
    opts.remarksText || 'Keep up consistent effort and curiosity in class.',
    rightEdge - leftMargin - 8
  );
  doc.text(remarkLines.slice(0, 4), leftMargin + 4, y + 12.5);

  // Signature Footer anchored near bottom inside frame
  const sigY = pageH - 36;
  const sigW = 46;
  const sigPositions = [
    { x: leftMargin + 2, label: 'Class Teacher', sub: profile.displayName || '' },
    { x: pageW / 2 - sigW / 2, label: 'Principal', sub: profile.principalName || '' },
    { x: rightEdge - sigW - 2, label: 'Parent / Guardian', sub: opts.parentName || '' },
  ];

  doc.setDrawColor(...INK_RGB);
  doc.setLineWidth(0.35);
  sigPositions.forEach((sp) => {
    doc.line(sp.x, sigY, sp.x + sigW, sigY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...INK_RGB);
    doc.text(sp.label, sp.x + sigW / 2, sigY + 5, { align: 'center' });
    if (sp.sub) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...MUTED_RGB);
      doc.text(sp.sub, sp.x + sigW / 2, sigY + 9, { align: 'center', maxWidth: sigW });
    }
  });

  // Footer issue date
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED_RGB);
  doc.text(
    `Issued on ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`,
    leftMargin,
    pageH - 14
  );
  doc.text('Generated with TeacherDesk', rightEdge, pageH - 14, { align: 'right' });
}

function buildExamRemarks(result: StudentExamResult): string {
  const s = result.student;
  const parts: string[] = [];
  if (s.remarksGeneral?.trim()) parts.push(s.remarksGeneral.trim());
  if (s.remarksStrengths?.trim()) parts.push(`Strengths: ${s.remarksStrengths.trim()}`);
  if (s.remarksImprovement?.trim()) parts.push(`Improvement: ${s.remarksImprovement.trim()}`);
  if (s.remarksBehavior?.trim()) parts.push(`Conduct: ${s.remarksBehavior.trim()}`);
  return parts.length > 0 ? parts.join('  ') : `${result.remark}.`;
}

export function generateExamMarksheetPdf(
  profile: TeacherProfile,
  cls: ClassSection,
  results: StudentExamResult[],
  filename?: string
) {
  if (results.length === 0) return;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  results.forEach((r, idx) => {
    if (idx > 0) doc.addPage();
    const rows = r.subjects.map((sub) => [
      sub.subjectName,
      sub.maxMarks,
      sub.absent ? 'AB' : sub.obtained !== null ? sub.obtained : '—',
      sub.absent ? '0.0%' : sub.percentage !== null ? `${sub.percentage}%` : '—',
      sub.grade,
      sub.absent ? 'Absent' : sub.passed === null ? '—' : sub.passed ? 'Pass' : 'Fail',
    ]);

    drawFormalMarksheetPage({
      doc,
      profile,
      cls,
      titleLabel: 'Statement of Marks & Progress Report',
      subtitleLabel: `${r.exam.title}${r.exam.term ? ` — ${r.exam.term}` : ''}`,
      studentName: r.student.name,
      rollNumber: r.student.rollNumber,
      dob: r.student.dob,
      gender: r.student.gender,
      parentName: r.student.parentName,
      parentContact: r.student.parentContact,
      photoDataUrl: r.student.photoDataUrl,
      remarksText: buildExamRemarks(r),
      rows,
      columns: ['Subject', 'Max Marks', 'Obtained', 'Percent', 'Grade', 'Status'],
      totalText: r.hasAnyMarks ? `${r.totalObtained} / ${r.totalMax}` : '—',
      percentageText: r.hasAnyMarks ? `${r.percentage}%` : '—',
      gradeText: r.grade,
      gpaText: r.hasAnyMarks ? r.gpa.toFixed(2) : '—',
      rankText: r.rank !== null ? `#${r.rank}` : '—',
      resultPassed: r.passed,
      hasData: r.hasAnyMarks,
    });
  });

  const safeName =
    filename ||
    (results.length === 1
      ? `${results[0].student.rollNumber}_${results[0].student.name}_${results[0].exam.title}.pdf`
      : `${cls.name}_${results[0].exam.title}_Batch_Report_Cards.pdf`);
  doc.save(safeName.replace(/[^a-zA-Z0-9_.-]+/g, '_'));
}

export function generateWeightedMarksheetPdf(
  profile: TeacherProfile,
  cls: ClassSection,
  results: WeightedStudentResult[],
  filename?: string
) {
  if (results.length === 0) return;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  results.forEach((r, idx) => {
    if (idx > 0) doc.addPage();
    const rows = r.examBreakdown.map((eb) => [
      eb.examTitle,
      `${eb.weightPercentage}%`,
      eb.percentage !== null ? `${eb.totalObtained} / ${eb.totalMax}` : '—',
      eb.percentage !== null ? `${eb.percentage}%` : '—',
      eb.percentage !== null ? `${eb.weightedContribution}%` : '—',
      eb.percentage !== null ? 'Recorded' : 'Pending',
    ]);

    const s = r.student;
    const remarks =
      [
        s.remarksGeneral?.trim(),
        s.remarksStrengths?.trim() ? `Strengths: ${s.remarksStrengths.trim()}` : '',
        s.remarksImprovement?.trim() ? `Improvement: ${s.remarksImprovement.trim()}` : '',
      ]
        .filter(Boolean)
        .join('  ') || `${r.remark}.`;

    drawFormalMarksheetPage({
      doc,
      profile,
      cls,
      titleLabel: 'Annual Consolidated Report Card',
      subtitleLabel: 'Weighted Final Yearly Result',
      studentName: r.student.name,
      rollNumber: r.student.rollNumber,
      dob: r.student.dob,
      gender: r.student.gender,
      parentName: r.student.parentName,
      parentContact: r.student.parentContact,
      photoDataUrl: r.student.photoDataUrl,
      remarksText: remarks,
      rows,
      columns: ['Examination', 'Weight', 'Raw Score', 'Exam %', 'Weighted', 'Status'],
      totalText: r.hasAnyData ? `${r.totalWeightApplied}% wt.` : '—',
      percentageText: r.hasAnyData ? `${r.finalPercentage}%` : '—',
      gradeText: r.grade,
      gpaText: r.hasAnyData ? r.gpa.toFixed(2) : '—',
      rankText: r.rank !== null ? `#${r.rank}` : '—',
      resultPassed: r.passed,
      hasData: r.hasAnyData,
    });
  });

  const safeName =
    filename ||
    (results.length === 1
      ? `${results[0].student.rollNumber}_${results[0].student.name}_Yearly_Report_Card.pdf`
      : `${cls.name}_Yearly_Batch_Report_Cards.pdf`);
  doc.save(safeName.replace(/[^a-zA-Z0-9_.-]+/g, '_'));
}
