export type GenderOption = '' | 'Female' | 'Male' | 'Other';

export interface GradeTier {
  id: string;
  label: string;
  minPercentage: number;
  maxPercentage: number;
  gpa: number;
  remark: string;
}

export interface GradingSettings {
  teacherId: string;
  passingPercentage: number;
  gpaScaleMax: number;
  gradeTiers: GradeTier[];
  updatedAt?: unknown;
}

export interface TeacherProfile {
  teacherId: string;
  email: string;
  displayName: string;
  schoolName: string;
  academicYear: string;
  principalName?: string;
  schoolAddress?: string;
  schoolPhone?: string;
  logoDataUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubjectDefinition {
  id: string;
  name: string;
  code: string;
  maxMarks: number;
}

export interface ClassSection {
  id: string;
  teacherId: string;
  name: string;
  section?: string;
  academicYear?: string;
  room?: string;
  subjects: SubjectDefinition[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentRecord {
  id: string;
  teacherId: string;
  classId: string;
  name: string;
  rollNumber: string;
  dob?: string;
  gender?: GenderOption;
  parentName?: string;
  parentContact?: string;
  address?: string;
  photoDataUrl?: string;
  remarksBehavior?: string;
  remarksStrengths?: string;
  remarksImprovement?: string;
  remarksGeneral?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExamSubject {
  id: string;
  name: string;
  maxMarks: number;
}

export interface Exam {
  id: string;
  teacherId: string;
  classId: string;
  title: string;
  term?: string;
  date?: string;
  weightPercentage: number;
  subjects: ExamSubject[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ScoreCell {
  value: number | null;
  absent: boolean;
}

export interface MarkSheetEntry {
  id: string;
  teacherId: string;
  classId: string;
  examId: string;
  studentId: string;
  scores: Record<string, ScoreCell>;
  updatedAt?: unknown;
}

export type AppRoute =
  | 'overview'
  | 'classes'
  | 'students'
  | 'exams'
  | 'marks'
  | 'results'
  | 'report-cards'
  | 'settings';

export const DEFAULT_GRADE_TIERS: GradeTier[] = [
  { id: 't1', label: 'A+', minPercentage: 90, maxPercentage: 100, gpa: 4.0, remark: 'Outstanding' },
  { id: 't2', label: 'A', minPercentage: 80, maxPercentage: 89.99, gpa: 3.7, remark: 'Excellent' },
  { id: 't3', label: 'B+', minPercentage: 70, maxPercentage: 79.99, gpa: 3.3, remark: 'Very Good' },
  { id: 't4', label: 'B', minPercentage: 60, maxPercentage: 69.99, gpa: 3.0, remark: 'Good' },
  { id: 't5', label: 'C', minPercentage: 50, maxPercentage: 59.99, gpa: 2.3, remark: 'Satisfactory' },
  { id: 't6', label: 'D', minPercentage: 40, maxPercentage: 49.99, gpa: 1.7, remark: 'Pass' },
  { id: 't7', label: 'F', minPercentage: 0, maxPercentage: 39.99, gpa: 0.0, remark: 'Below Pass' },
];

export const DEFAULT_GRADING_SETTINGS: Omit<GradingSettings, 'teacherId'> = {
  passingPercentage: 40,
  gpaScaleMax: 4.0,
  gradeTiers: DEFAULT_GRADE_TIERS,
};

export const VALIDATION_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  NAME_MAX: 120,
  SCHOOL_MAX: 160,
  YEAR_MAX: 32,
  ROLL_MAX: 32,
  CONTACT_MAX: 40,
  ADDRESS_MAX: 300,
  REMARK_MAX: 500,
  GENERAL_REMARK_MAX: 600,
  LOGO_MAX_CHARS: 115000,
  PHOTO_MAX_CHARS: 85000,
  MAX_SUBJECTS: 30,
};

export function createSafeId(prefix = 'rec'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}
