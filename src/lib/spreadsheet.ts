import * as XLSX from 'xlsx';
import type { GenderOption, StudentRecord } from '../types';
import type { StudentExamResult, WeightedStudentResult } from './calculations';

export interface ImportedStudentRow {
  rollNumber: string;
  name: string;
  dob: string;
  gender: GenderOption;
  parentName: string;
  parentContact: string;
  address: string;
}

export function downloadStudentTemplate(format: 'csv' | 'xlsx' = 'csv') {
  const sampleRows = [
    {
      'Roll Number': '01',
      'Full Name': 'Aarav Patel',
      'Date of Birth': '2012-04-15',
      Gender: 'Male',
      'Parent Name': 'Rohan Patel',
      'Parent Contact': '+1 555-0142',
      Address: '24 Oakwood Lane',
    },
    {
      'Roll Number': '02',
      'Full Name': 'Maya Lin',
      'Date of Birth': '2012-08-22',
      Gender: 'Female',
      'Parent Name': 'David Lin',
      'Parent Contact': '+1 555-0198',
      Address: '118 Maple Street',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Students');
  if (format === 'xlsx') {
    XLSX.writeFile(wb, 'TeacherDesk_Students_Template.xlsx');
  } else {
    XLSX.writeFile(wb, 'TeacherDesk_Students_Template.csv', { bookType: 'csv' });
  }
}

function normalizeGender(val: string): GenderOption {
  const v = val.trim().toLowerCase();
  if (v === 'female' || v === 'f') return 'Female';
  if (v === 'male' || v === 'm') return 'Male';
  if (v === 'other' || v === 'o') return 'Other';
  return '';
}

function pickField(row: Record<string, unknown>, candidates: string[]): string {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    const found = keys.find(
      (k) => k.trim().toLowerCase().replace(/[^a-z0-9]/g, '') === cand.toLowerCase().replace(/[^a-z0-9]/g, '')
    );
    if (found && row[found] !== undefined && row[found] !== null) {
      return String(row[found]).trim();
    }
  }
  return '';
}

export async function parseStudentsFile(file: File): Promise<{
  rows: ImportedStudentRow[];
  skipped: number;
}> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) throw new Error('The uploaded file appears to be empty.');

  const ws = wb.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
  if (rawRows.length === 0) {
    throw new Error('No student rows were found. Make sure the first row has column headers.');
  }

  const rows: ImportedStudentRow[] = [];
  let skipped = 0;

  for (const raw of rawRows) {
    const name = pickField(raw, ['Full Name', 'Name', 'Student Name', 'Student']);
    const rollNumber = pickField(raw, ['Roll Number', 'Roll No', 'Roll', 'RollNumber', 'ID']);
    if (!name || !rollNumber) {
      skipped += 1;
      continue;
    }
    rows.push({
      rollNumber: rollNumber.slice(0, 32),
      name: name.slice(0, 120),
      dob: pickField(raw, ['Date of Birth', 'DOB', 'Birthdate', 'Birth Date']).slice(0, 20),
      gender: normalizeGender(pickField(raw, ['Gender', 'Sex'])),
      parentName: pickField(raw, ['Parent Name', 'Guardian Name', 'Guardian', 'Father Name', 'Mother Name']).slice(0, 120),
      parentContact: pickField(raw, ['Parent Contact', 'Phone', 'Contact', 'Mobile', 'Guardian Contact']).slice(0, 40),
      address: pickField(raw, ['Address', 'Home Address', 'Location']).slice(0, 300),
    });
  }

  if (rows.length === 0) {
    throw new Error('No valid rows found. Each row needs at least "Roll Number" and "Full Name".');
  }

  return { rows, skipped };
}

export function exportExamResultsToSpreadsheet(
  className: string,
  examTitle: string,
  results: StudentExamResult[],
  format: 'xlsx' | 'csv' = 'xlsx'
) {
  const rows = results.map((r) => {
    const base: Record<string, string | number> = {
      Rank: r.rank ?? '—',
      'Roll No': r.student.rollNumber,
      'Student Name': r.student.name,
    };
    r.subjects.forEach((s) => {
      base[`${s.subjectName} (${s.maxMarks})`] = s.absent
        ? 'AB'
        : s.obtained !== null
          ? s.obtained
          : '';
    });
    base['Total Obtained'] = r.hasAnyMarks ? r.totalObtained : '';
    base['Total Max'] = r.totalMax;
    base['Percentage %'] = r.hasAnyMarks ? r.percentage : '';
    base['Grade'] = r.grade;
    base['GPA'] = r.hasAnyMarks ? r.gpa : '';
    base['Result'] = r.hasAnyMarks ? (r.passed ? 'Pass' : 'Fail') : 'Pending';
    base['Remarks'] = r.student.remarksGeneral || r.remark;
    return base;
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Results');
  const safeBase = `${className}_${examTitle}`.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 60);
  if (format === 'csv') {
    XLSX.writeFile(wb, `${safeBase}_Results.csv`, { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, `${safeBase}_Results.xlsx`);
  }
}

export function exportWeightedResultsToSpreadsheet(
  className: string,
  results: WeightedStudentResult[],
  format: 'xlsx' | 'csv' = 'xlsx'
) {
  const rows = results.map((r) => {
    const base: Record<string, string | number> = {
      Rank: r.rank ?? '—',
      'Roll No': r.student.rollNumber,
      'Student Name': r.student.name,
    };
    r.examBreakdown.forEach((eb) => {
      base[`${eb.examTitle} (${eb.weightPercentage}%)`] =
        eb.percentage !== null ? `${eb.percentage}%` : '';
    });
    base['Weighted Final %'] = r.hasAnyData ? r.finalPercentage : '';
    base['Grade'] = r.grade;
    base['GPA'] = r.hasAnyData ? r.gpa : '';
    base['Result'] = r.hasAnyData ? (r.passed ? 'Pass' : 'Fail') : 'Pending';
    return base;
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Yearly Results');
  const safeBase = `${className}_Yearly_Results`.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 60);
  if (format === 'csv') {
    XLSX.writeFile(wb, `${safeBase}.csv`, { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, `${safeBase}.xlsx`);
  }
}

export function exportStudentsRoster(className: string, students: StudentRecord[]) {
  const rows = students.map((s) => ({
    'Roll Number': s.rollNumber,
    'Full Name': s.name,
    'Date of Birth': s.dob || '',
    Gender: s.gender || '',
    'Parent Name': s.parentName || '',
    'Parent Contact': s.parentContact || '',
    Address: s.address || '',
    Behavior: s.remarksBehavior || '',
    Strengths: s.remarksStrengths || '',
    'Improvement Areas': s.remarksImprovement || '',
    'General Remarks': s.remarksGeneral || '',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Students');
  const safeBase = `${className}_Roster`.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 60);
  XLSX.writeFile(wb, `${safeBase}.xlsx`);
}
