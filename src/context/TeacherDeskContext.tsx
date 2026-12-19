import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  reloadUserWithToken,
  testConnection,
} from '../lib/firebase';
import {
  createSafeId,
  DEFAULT_GRADING_SETTINGS,
  type ClassSection,
  type Exam,
  type GenderOption,
  type GradingSettings,
  type MarkSheetEntry,
  type ScoreCell,
  type StudentRecord,
  type TeacherProfile,
} from '../types';
import type { ImportedStudentRow } from '../lib/spreadsheet';

interface TeacherDeskContextValue {
  user: User | null;
  emailVerified: boolean;
  recheckEmailVerification: () => Promise<boolean>;
  authReady: boolean;
  loadingData: boolean;
  profile: TeacherProfile | null;
  gradingSettings: GradingSettings;
  classes: ClassSection[];
  students: StudentRecord[];
  exams: Exam[];
  marksByKey: Record<string, MarkSheetEntry>;
  loadingMarks: boolean;
  activeClassId: string;
  setActiveClassId: (id: string) => void;
  activeExamId: string;
  setActiveExamId: (id: string) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  refreshMarksForClass: (classId: string) => Promise<void>;
  saveProfile: (data: Partial<Omit<TeacherProfile, 'teacherId' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  saveGradingSettings: (data: Omit<GradingSettings, 'teacherId' | 'updatedAt'>) => Promise<void>;
  saveClass: (data: Omit<ClassSection, 'teacherId' | 'createdAt' | 'updatedAt' | 'id'>, existingId?: string) => Promise<ClassSection>;
  deleteClass: (classId: string) => Promise<void>;
  saveStudent: (data: Omit<StudentRecord, 'teacherId' | 'createdAt' | 'updatedAt' | 'id'>, existingId?: string) => Promise<StudentRecord>;
  deleteStudent: (studentId: string) => Promise<void>;
  updateStudentRemarks: (
    studentId: string,
    remarks: Pick<StudentRecord, 'remarksBehavior' | 'remarksStrengths' | 'remarksImprovement' | 'remarksGeneral'>
  ) => Promise<void>;
  bulkImportStudents: (classId: string, rows: ImportedStudentRow[]) => Promise<number>;
  saveExam: (data: Omit<Exam, 'teacherId' | 'createdAt' | 'updatedAt' | 'id'>, existingId?: string) => Promise<Exam>;
  deleteExam: (examId: string) => Promise<void>;
  saveMarksBatch: (
    classId: string,
    examId: string,
    updates: { studentId: string; scores: Record<string, ScoreCell> }[]
  ) => Promise<void>;
}

const TeacherDeskContext = createContext<TeacherDeskContextValue | null>(null);

export function useTeacherDesk() {
  const ctx = useContext(TeacherDeskContext);
  if (!ctx) throw new Error('useTeacherDesk must be used inside TeacherDeskProvider');
  return ctx;
}

function getCurrentAcademicYear(): string {
  const now = new Date();
  const y = now.getFullYear();
  return now.getMonth() >= 6 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

export function TeacherDeskProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [loadingMarks, setLoadingMarks] = useState(false);

  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [gradingSettings, setGradingSettings] = useState<GradingSettings>({
    teacherId: '',
    ...DEFAULT_GRADING_SETTINGS,
  });
  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [marksByKey, setMarksByKey] = useState<Record<string, MarkSheetEntry>>({});

  const [activeClassId, setActiveClassIdState] = useState<string>('');
  const [activeExamId, setActiveExamIdState] = useState<string>('');

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
      return 'dark';
    }
    return 'light';
  });

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.toggle('dark', next === 'dark');
      try {
        localStorage.setItem('teacherdesk-theme', next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const setActiveClassId = useCallback((id: string) => {
    setActiveClassIdState(id);
    try {
      localStorage.setItem('teacherdesk-active-class', id);
    } catch {
      // ignore
    }
  }, []);

  const setActiveExamId = useCallback((id: string) => {
    setActiveExamIdState(id);
    try {
      localStorage.setItem('teacherdesk-active-exam', id);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setEmailVerified(Boolean(firebaseUser?.emailVerified));
      setAuthReady(true);
      if (!firebaseUser) {
        setProfile(null);
        setClasses([]);
        setStudents([]);
        setExams([]);
        setMarksByKey({});
        setActiveClassIdState('');
        setActiveExamIdState('');
      }
    });
    return unsub;
  }, []);

  const recheckEmailVerification = useCallback(async () => {
    const verified = await reloadUserWithToken();
    setEmailVerified(verified);
    return verified;
  }, []);

  const refreshMarksForClass = useCallback(
    async (classId: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid || !classId) return;
      const path = `teachers/${uid}/marks`;
      setLoadingMarks(true);
      try {
        const q = query(
          collection(db, path),
          where('teacherId', '==', uid),
          where('classId', '==', classId),
          limit(1000)
        );
        const snap = await getDocs(q);
        setMarksByKey((prev) => {
          const next = { ...prev };
          // Clear existing marks for this class before hydrating fresh copy
          Object.keys(next).forEach((k) => {
            if (next[k].classId === classId) delete next[k];
          });
          snap.forEach((docSnap) => {
            const data = docSnap.data() as Omit<MarkSheetEntry, 'id'>;
            const entry: MarkSheetEntry = { id: docSnap.id, ...data };
            next[`${entry.examId}_${entry.studentId}`] = entry;
          });
          return next;
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, path);
      } finally {
        setLoadingMarks(false);
      }
    },
    []
  );

  // Load teacher data once on verified sign-in
  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !uid || !emailVerified) return;

    let cancelled = false;
    async function hydrateTeacherData(teacherId: string) {
      setLoadingData(true);
      try {
        // 1. Profile
        const profilePath = `teachers/${teacherId}`;
        let loadedProfile: TeacherProfile | null = null;
        try {
          const profSnap = await getDoc(doc(db, profilePath));
          if (profSnap.exists()) {
            loadedProfile = profSnap.data() as TeacherProfile;
          } else {
            const defaultProfile: TeacherProfile = {
              teacherId,
              email: user?.email || 'teacher@school.edu',
              displayName: (user?.displayName || 'Teacher').slice(0, 120),
              schoolName: '',
              academicYear: getCurrentAcademicYear(),
              principalName: '',
              schoolAddress: '',
              schoolPhone: '',
              logoDataUrl: '',
            };
            await setDoc(doc(db, profilePath), {
              ...defaultProfile,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            loadedProfile = defaultProfile;
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, profilePath);
        }

        // 2. Grading settings
        const settingsPath = `teachers/${teacherId}/settings/grading`;
        let loadedSettings: GradingSettings = {
          teacherId,
          ...DEFAULT_GRADING_SETTINGS,
        };
        try {
          const setSnap = await getDoc(doc(db, settingsPath));
          if (setSnap.exists()) {
            loadedSettings = setSnap.data() as GradingSettings;
          } else {
            await setDoc(doc(db, settingsPath), {
              teacherId,
              passingPercentage: DEFAULT_GRADING_SETTINGS.passingPercentage,
              gpaScaleMax: DEFAULT_GRADING_SETTINGS.gpaScaleMax,
              gradeTiers: DEFAULT_GRADING_SETTINGS.gradeTiers,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, settingsPath);
        }

        // 3. Classes, Students, Exams (scoped + bounded)
        const classesPath = `teachers/${teacherId}/classes`;
        const studentsPath = `teachers/${teacherId}/students`;
        const examsPath = `teachers/${teacherId}/exams`;

        const [clsSnap, stuSnap, exSnap] = await Promise.all([
          getDocs(query(collection(db, classesPath), where('teacherId', '==', teacherId), limit(50))).catch((e) =>
            handleFirestoreError(e, OperationType.LIST, classesPath)
          ),
          getDocs(query(collection(db, studentsPath), where('teacherId', '==', teacherId), limit(500))).catch((e) =>
            handleFirestoreError(e, OperationType.LIST, studentsPath)
          ),
          getDocs(query(collection(db, examsPath), where('teacherId', '==', teacherId), limit(150))).catch((e) =>
            handleFirestoreError(e, OperationType.LIST, examsPath)
          ),
        ]);

        if (cancelled) return;

        const clsList: ClassSection[] = clsSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ClassSection, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name));

        const stuList: StudentRecord[] = stuSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentRecord, 'id'>) }))
          .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true }));

        const exList: Exam[] = exSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Exam, 'id'>) }))
          .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

        setProfile(loadedProfile);
        setGradingSettings(loadedSettings);
        setClasses(clsList);
        setStudents(stuList);
        setExams(exList);

        let savedClass = '';
        let savedExam = '';
        try {
          savedClass = localStorage.getItem('teacherdesk-active-class') || '';
          savedExam = localStorage.getItem('teacherdesk-active-exam') || '';
        } catch {
          // ignore
        }
        const resolvedClassId = clsList.some((c) => c.id === savedClass)
          ? savedClass
          : clsList[0]?.id || '';
        setActiveClassIdState(resolvedClassId);

        const classExams = exList.filter((e) => e.classId === resolvedClassId);
        const resolvedExamId = classExams.some((e) => e.id === savedExam)
          ? savedExam
          : classExams[0]?.id || '';
        setActiveExamIdState(resolvedExamId);

        if (resolvedClassId) {
          await refreshMarksForClass(resolvedClassId);
        }
      } finally {
        if (!cancelled) setLoadingData(false);
      }
    }

    hydrateTeacherData(uid);
    return () => {
      cancelled = true;
    };
  }, [authReady, emailVerified, user?.uid, user?.email, user?.displayName, refreshMarksForClass]);

  // Keep marks & exam selection synced when active class changes
  useEffect(() => {
    if (!authReady || !emailVerified || !user?.uid || !activeClassId) return;
    const classExams = exams.filter((e) => e.classId === activeClassId);
    if (!classExams.some((e) => e.id === activeExamId)) {
      setActiveExamIdState(classExams[0]?.id || '');
    }
    refreshMarksForClass(activeClassId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeClassId]);

  const saveProfile = useCallback(
    async (data: Partial<Omit<TeacherProfile, 'teacherId' | 'createdAt' | 'updatedAt'>>) => {
      const uid = auth.currentUser?.uid;
      if (!uid || !profile) return;
      const path = `teachers/${uid}`;
      const payload = {
        displayName: (data.displayName ?? profile.displayName).trim().slice(0, 120),
        schoolName: (data.schoolName ?? profile.schoolName).trim().slice(0, 160),
        academicYear: (data.academicYear ?? profile.academicYear).trim().slice(0, 32),
        principalName: (data.principalName ?? profile.principalName ?? '').trim().slice(0, 120),
        schoolAddress: (data.schoolAddress ?? profile.schoolAddress ?? '').trim().slice(0, 300),
        schoolPhone: (data.schoolPhone ?? profile.schoolPhone ?? '').trim().slice(0, 40),
        logoDataUrl: (data.logoDataUrl ?? profile.logoDataUrl ?? '').slice(0, 120000),
        email: (data.email ?? profile.email).trim().slice(0, 200),
      };
      try {
        await updateDoc(doc(db, path), { ...payload, updatedAt: serverTimestamp() });
        setProfile((prev) => (prev ? { ...prev, ...payload } : prev));
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [profile]
  );

  const saveGradingSettings = useCallback(
    async (data: Omit<GradingSettings, 'teacherId' | 'updatedAt'>) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const path = `teachers/${uid}/settings/grading`;
      try {
        await updateDoc(doc(db, path), {
          passingPercentage: Number(data.passingPercentage),
          gpaScaleMax: Number(data.gpaScaleMax),
          gradeTiers: data.gradeTiers,
          updatedAt: serverTimestamp(),
        });
        setGradingSettings({ teacherId: uid, ...data });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    []
  );

  const saveClass = useCallback(
    async (
      data: Omit<ClassSection, 'teacherId' | 'createdAt' | 'updatedAt' | 'id'>,
      existingId?: string
    ): Promise<ClassSection> => {
      const uid = auth.currentUser?.uid;
      if (!uid) throw new Error('Please sign in first.');
      const id = existingId || createSafeId('cls');
      const path = `teachers/${uid}/classes/${id}`;
      const clean = {
        name: data.name.trim().slice(0, 100),
        section: (data.section || '').trim().slice(0, 40),
        academicYear: (data.academicYear || profile?.academicYear || '').trim().slice(0, 32),
        room: (data.room || '').trim().slice(0, 40),
        subjects: data.subjects.slice(0, 30).map((s) => ({
          id: s.id || createSafeId('sub'),
          name: s.name.trim().slice(0, 80),
          code: (s.code || '').trim().slice(0, 16),
          maxMarks: Math.max(1, Math.min(1000, Number(s.maxMarks) || 100)),
        })),
      };

      try {
        if (existingId) {
          await updateDoc(doc(db, path), { ...clean, updatedAt: serverTimestamp() });
        } else {
          await setDoc(doc(db, path), {
            teacherId: uid,
            ...clean,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      }

      const saved: ClassSection = { id, teacherId: uid, ...clean };
      setClasses((prev) => {
        const next = existingId
          ? prev.map((c) => (c.id === id ? saved : c))
          : [...prev, saved];
        return next.sort((a, b) => a.name.localeCompare(b.name));
      });
      if (!existingId && !activeClassId) {
        setActiveClassId(id);
      }
      return saved;
    },
    [activeClassId, profile?.academicYear, setActiveClassId]
  );

  const deleteClass = useCallback(
    async (classId: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const base = `teachers/${uid}`;
      try {
        const batch = writeBatch(db);
        // Cascade delete marks, exams, students tied to this class
        const relatedStudents = students.filter((s) => s.classId === classId);
        const relatedExams = exams.filter((e) => e.classId === classId);
        const marksSnap = await getDocs(
          query(
            collection(db, `${base}/marks`),
            where('teacherId', '==', uid),
            where('classId', '==', classId),
            limit(400)
          )
        );
        marksSnap.forEach((m) => batch.delete(m.ref));
        relatedExams.forEach((e) => batch.delete(doc(db, `${base}/exams/${e.id}`)));
        relatedStudents.forEach((s) => batch.delete(doc(db, `${base}/students/${s.id}`)));
        batch.delete(doc(db, `${base}/classes/${classId}`));
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${base}/classes/${classId}`);
      }

      const remaining = classes.filter((c) => c.id !== classId);
      setClasses(remaining);
      setStudents((prev) => prev.filter((s) => s.classId !== classId));
      setExams((prev) => prev.filter((e) => e.classId !== classId));
      setMarksByKey((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((k) => {
          if (next[k].classId === classId) delete next[k];
        });
        return next;
      });
      if (activeClassId === classId) {
        setActiveClassId(remaining[0]?.id || '');
      }
    },
    [activeClassId, classes, exams, setActiveClassId, students]
  );

  const saveStudent = useCallback(
    async (
      data: Omit<StudentRecord, 'teacherId' | 'createdAt' | 'updatedAt' | 'id'>,
      existingId?: string
    ): Promise<StudentRecord> => {
      const uid = auth.currentUser?.uid;
      if (!uid) throw new Error('Please sign in first.');
      const id = existingId || createSafeId('stu');
      const path = `teachers/${uid}/students/${id}`;
      const clean = {
        classId: data.classId,
        name: data.name.trim().slice(0, 120),
        rollNumber: data.rollNumber.trim().slice(0, 32),
        dob: (data.dob || '').trim().slice(0, 20),
        gender: (data.gender || '') as GenderOption,
        parentName: (data.parentName || '').trim().slice(0, 120),
        parentContact: (data.parentContact || '').trim().slice(0, 40),
        address: (data.address || '').trim().slice(0, 300),
        photoDataUrl: (data.photoDataUrl || '').slice(0, 90000),
        remarksBehavior: (data.remarksBehavior || '').trim().slice(0, 500),
        remarksStrengths: (data.remarksStrengths || '').trim().slice(0, 500),
        remarksImprovement: (data.remarksImprovement || '').trim().slice(0, 500),
        remarksGeneral: (data.remarksGeneral || '').trim().slice(0, 600),
      };

      try {
        if (existingId) {
          await updateDoc(doc(db, path), { ...clean, updatedAt: serverTimestamp() });
        } else {
          await setDoc(doc(db, path), {
            teacherId: uid,
            ...clean,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      }

      const saved: StudentRecord = { id, teacherId: uid, ...clean };
      setStudents((prev) => {
        const next = existingId
          ? prev.map((s) => (s.id === id ? saved : s))
          : [...prev, saved];
        return next.sort((a, b) =>
          a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true })
        );
      });
      return saved;
    },
    []
  );

  const deleteStudent = useCallback(async (studentId: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const path = `teachers/${uid}/students/${studentId}`;
    try {
      await deleteDoc(doc(db, path));
      // Best-effort cleanup of student's mark entries
      const mSnap = await getDocs(
        query(
          collection(db, `teachers/${uid}/marks`),
          where('teacherId', '==', uid),
          where('studentId', '==', studentId),
          limit(100)
        )
      );
      if (!mSnap.empty) {
        const batch = writeBatch(db);
        mSnap.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
    setStudents((prev) => prev.filter((s) => s.id !== studentId));
    setMarksByKey((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => {
        if (next[k].studentId === studentId) delete next[k];
      });
      return next;
    });
  }, []);

  const updateStudentRemarks = useCallback(
    async (
      studentId: string,
      remarks: Pick<
        StudentRecord,
        'remarksBehavior' | 'remarksStrengths' | 'remarksImprovement' | 'remarksGeneral'
      >
    ) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const path = `teachers/${uid}/students/${studentId}`;
      const payload = {
        remarksBehavior: (remarks.remarksBehavior || '').trim().slice(0, 500),
        remarksStrengths: (remarks.remarksStrengths || '').trim().slice(0, 500),
        remarksImprovement: (remarks.remarksImprovement || '').trim().slice(0, 500),
        remarksGeneral: (remarks.remarksGeneral || '').trim().slice(0, 600),
      };
      try {
        await updateDoc(doc(db, path), { ...payload, updatedAt: serverTimestamp() });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
      setStudents((prev) =>
        prev.map((s) => (s.id === studentId ? { ...s, ...payload } : s))
      );
    },
    []
  );

  const bulkImportStudents = useCallback(
    async (classId: string, rows: ImportedStudentRow[]): Promise<number> => {
      const uid = auth.currentUser?.uid;
      if (!uid) throw new Error('Please sign in first.');
      const path = `teachers/${uid}/students`;
      const created: StudentRecord[] = [];

      // Chunk writes in batches of 400 (Firestore max 500)
      for (let i = 0; i < rows.length; i += 400) {
        const chunk = rows.slice(i, i + 400);
        const batch = writeBatch(db);
        chunk.forEach((row) => {
          const id = createSafeId('stu');
          const clean = {
            classId,
            name: row.name.trim().slice(0, 120),
            rollNumber: row.rollNumber.trim().slice(0, 32),
            dob: (row.dob || '').trim().slice(0, 20),
            gender: (row.gender || '') as GenderOption,
            parentName: (row.parentName || '').trim().slice(0, 120),
            parentContact: (row.parentContact || '').trim().slice(0, 40),
            address: (row.address || '').trim().slice(0, 300),
            photoDataUrl: '',
            remarksBehavior: '',
            remarksStrengths: '',
            remarksImprovement: '',
            remarksGeneral: '',
          };
          batch.set(doc(db, `${path}/${id}`), {
            teacherId: uid,
            ...clean,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          created.push({ id, teacherId: uid, ...clean });
        });
        try {
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }

      setStudents((prev) =>
        [...prev, ...created].sort((a, b) =>
          a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true })
        )
      );
      return created.length;
    },
    []
  );

  const saveExam = useCallback(
    async (
      data: Omit<Exam, 'teacherId' | 'createdAt' | 'updatedAt' | 'id'>,
      existingId?: string
    ): Promise<Exam> => {
      const uid = auth.currentUser?.uid;
      if (!uid) throw new Error('Please sign in first.');
      const id = existingId || createSafeId('exm');
      const path = `teachers/${uid}/exams/${id}`;
      const clean = {
        classId: data.classId,
        title: data.title.trim().slice(0, 120),
        term: (data.term || '').trim().slice(0, 60),
        date: (data.date || '').trim().slice(0, 20),
        weightPercentage: Math.max(0, Math.min(100, Number(data.weightPercentage) || 0)),
        subjects: data.subjects.slice(0, 30).map((s) => ({
          id: s.id || createSafeId('sub'),
          name: s.name.trim().slice(0, 80),
          maxMarks: Math.max(1, Math.min(1000, Number(s.maxMarks) || 100)),
        })),
      };

      try {
        if (existingId) {
          await updateDoc(doc(db, path), {
            title: clean.title,
            term: clean.term,
            date: clean.date,
            weightPercentage: clean.weightPercentage,
            subjects: clean.subjects,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, path), {
            teacherId: uid,
            ...clean,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      }

      const saved: Exam = { id, teacherId: uid, ...clean };
      setExams((prev) => {
        const next = existingId
          ? prev.map((e) => (e.id === id ? saved : e))
          : [...prev, saved];
        return next.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
      });
      if (!existingId && data.classId === activeClassId) {
        setActiveExamId(id);
      }
      return saved;
    },
    [activeClassId, setActiveExamId]
  );

  const deleteExam = useCallback(
    async (examId: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const base = `teachers/${uid}`;
      try {
        const batch = writeBatch(db);
        const mSnap = await getDocs(
          query(
            collection(db, `${base}/marks`),
            where('teacherId', '==', uid),
            where('examId', '==', examId),
            limit(400)
          )
        );
        mSnap.forEach((d) => batch.delete(d.ref));
        batch.delete(doc(db, `${base}/exams/${examId}`));
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${base}/exams/${examId}`);
      }

      const remaining = exams.filter((e) => e.id !== examId);
      setExams(remaining);
      setMarksByKey((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((k) => {
          if (next[k].examId === examId) delete next[k];
        });
        return next;
      });
      if (activeExamId === examId) {
        const nextForClass = remaining.filter((e) => e.classId === activeClassId);
        setActiveExamId(nextForClass[0]?.id || '');
      }
    },
    [activeClassId, activeExamId, exams, setActiveExamId]
  );

  const saveMarksBatch = useCallback(
    async (
      classId: string,
      examId: string,
      updates: { studentId: string; scores: Record<string, ScoreCell> }[]
    ) => {
      const uid = auth.currentUser?.uid;
      if (!uid || updates.length === 0) return;
      const base = `teachers/${uid}/marks`;

      try {
        for (let i = 0; i < updates.length; i += 400) {
          const chunk = updates.slice(i, i + 400);
          const batch = writeBatch(db);
          chunk.forEach(({ studentId, scores }) => {
            const docId = `${examId}_${studentId}`;
            const ref = doc(db, `${base}/${docId}`);
            const existsLocally = Boolean(marksByKey[docId]);
            if (existsLocally) {
              batch.update(ref, {
                scores,
                updatedAt: serverTimestamp(),
              });
            } else {
              batch.set(ref, {
                teacherId: uid,
                classId,
                examId,
                studentId,
                scores,
                updatedAt: serverTimestamp(),
              });
            }
          });
          await batch.commit();
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, base);
      }

      setMarksByKey((prev) => {
        const next = { ...prev };
        updates.forEach(({ studentId, scores }) => {
          const docId = `${examId}_${studentId}`;
          next[docId] = {
            id: docId,
            teacherId: uid,
            classId,
            examId,
            studentId,
            scores,
          };
        });
        return next;
      });
    },
    [marksByKey]
  );

  return (
    <TeacherDeskContext.Provider
      value={{
        user,
        emailVerified,
        recheckEmailVerification,
        authReady,
        loadingData,
        profile,
        gradingSettings,
        classes,
        students,
        exams,
        marksByKey,
        loadingMarks,
        activeClassId,
        setActiveClassId,
        activeExamId,
        setActiveExamId,
        theme,
        toggleTheme,
        refreshMarksForClass,
        saveProfile,
        saveGradingSettings,
        saveClass,
        deleteClass,
        saveStudent,
        deleteStudent,
        updateStudentRemarks,
        bulkImportStudents,
        saveExam,
        deleteExam,
        saveMarksBatch,
      }}
    >
      {children}
    </TeacherDeskContext.Provider>
  );
}
