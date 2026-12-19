import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ClipboardCheck, Loader2, Save } from 'lucide-react';
import { useTeacherDesk } from '../context/TeacherDeskContext';
import { useToast } from '../components/Toast';
import { computeExamResults } from '../lib/calculations';
import { getFriendlyErrorMessage } from '../lib/firebase';
import type { ScoreCell } from '../types';

export function MarksEntryView() {
  const {
    classes,
    students,
    exams,
    marksByKey,
    loadingMarks,
    gradingSettings,
    activeClassId,
    setActiveClassId,
    activeExamId,
    setActiveExamId,
    saveMarksBatch,
  } = useTeacherDesk();
  const { showToast } = useToast();

  const activeClass = classes.find((c) => c.id === activeClassId) || classes[0];
  const classStudents = useMemo(
    () =>
      activeClass
        ? students
            .filter((s) => s.classId === activeClass.id)
            .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true }))
        : [],
    [activeClass, students]
  );
  const classExams = useMemo(
    () => (activeClass ? exams.filter((e) => e.classId === activeClass.id) : []),
    [activeClass, exams]
  );
  const activeExam = classExams.find((e) => e.id === activeExamId) || classExams[0];

  // Local draft state keyed by studentId -> subjectId -> ScoreCell
  const [draftScores, setDraftScores] = useState<Record<string, Record<string, ScoreCell>>>({});
  const [dirtyStudentIds, setDirtyStudentIds] = useState<Set<string>>(new Set());
  const [saveState, setSaveState] = useState<'idle' | 'dirty' | 'saving' | 'saved' | 'error'>('idle');
  const [cellErrors, setCellErrors] = useState<Record<string, string>>({});
  const saveTimerRef = useRef<number | null>(null);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Hydrate drafts whenever active exam or loaded marks change (without clobbering dirty edits)
  useEffect(() => {
    if (!activeExam) {
      setDraftScores({});
      setDirtyStudentIds(new Set());
      setCellErrors({});
      setSaveState('idle');
      return;
    }
    const next: Record<string, Record<string, ScoreCell>> = {};
    classStudents.forEach((stu) => {
      const entry = marksByKey[`${activeExam.id}_${stu.id}`];
      const map: Record<string, ScoreCell> = {};
      activeExam.subjects.forEach((sub) => {
        const existing = entry?.scores?.[sub.id];
        map[sub.id] = existing
          ? { value: existing.value ?? null, absent: Boolean(existing.absent) }
          : { value: null, absent: false };
      });
      next[stu.id] = map;
    });
    setDraftScores(next);
    setDirtyStudentIds(new Set());
    setCellErrors({});
    setSaveState('idle');
  }, [activeExam?.id, classStudents.length, loadingMarks]); // eslint-disable-line react-hooks/exhaustive-deps

  const flushSave = useCallback(
    async (idsToSave: Set<string>) => {
      if (!activeClass || !activeExam || idsToSave.size === 0) return;
      if (Object.keys(cellErrors).length > 0) {
        setSaveState('error');
        return;
      }

      setSaveState('saving');
      const updates = Array.from(idsToSave).map((studentId) => ({
        studentId,
        scores: draftScores[studentId] || {},
      }));
      try {
        await saveMarksBatch(activeClass.id, activeExam.id, updates);
        setDirtyStudentIds(new Set());
        setSaveState('saved');
      } catch (err) {
        setSaveState('error');
        showToast(getFriendlyErrorMessage(err), 'error');
      }
    },
    [activeClass, activeExam, cellErrors, draftScores, saveMarksBatch, showToast]
  );

  // Debounced auto-save (>= 1.2s pause)
  useEffect(() => {
    if (dirtyStudentIds.size === 0 || Object.keys(cellErrors).length > 0) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      flushSave(dirtyStudentIds);
    }, 1200);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [dirtyStudentIds, cellErrors, flushSave]);

  // Live calculations mirroring unsaved draft values immediately
  const liveMarksMap = useMemo(() => {
    if (!activeExam || !activeClass) return marksByKey;
    const merged = { ...marksByKey };
    classStudents.forEach((stu) => {
      if (draftScores[stu.id]) {
        merged[`${activeExam.id}_${stu.id}`] = {
          id: `${activeExam.id}_${stu.id}`,
          teacherId: activeExam.teacherId,
          classId: activeClass.id,
          examId: activeExam.id,
          studentId: stu.id,
          scores: draftScores[stu.id],
        };
      }
    });
    return merged;
  }, [activeClass, activeExam, classStudents, draftScores, marksByKey]);

  const computed = useMemo(() => {
    if (!activeExam) return null;
    return computeExamResults(activeExam, classStudents, liveMarksMap, gradingSettings);
  }, [activeExam, classStudents, liveMarksMap, gradingSettings]);

  const updateCellValue = (studentId: string, subjectId: string, raw: string, maxMarks: number) => {
    const errKey = `${studentId}_${subjectId}`;
    const trimmed = raw.trim();

    if (trimmed === '') {
      setCellErrors((prev) => {
        const next = { ...prev };
        delete next[errKey];
        return next;
      });
      setDraftScores((prev) => ({
        ...prev,
        [studentId]: {
          ...prev[studentId],
          [subjectId]: { value: null, absent: false },
        },
      }));
      setDirtyStudentIds((prev) => new Set(prev).add(studentId));
      setSaveState('dirty');
      return;
    }

    if (trimmed.toLowerCase() === 'ab' || trimmed.toLowerCase() === 'a') {
      setCellErrors((prev) => {
        const next = { ...prev };
        delete next[errKey];
        return next;
      });
      setDraftScores((prev) => ({
        ...prev,
        [studentId]: {
          ...prev[studentId],
          [subjectId]: { value: null, absent: true },
        },
      }));
      setDirtyStudentIds((prev) => new Set(prev).add(studentId));
      setSaveState('dirty');
      return;
    }

    const num = Number(trimmed);
    if (Number.isNaN(num) || num < 0) {
      setCellErrors((prev) => ({ ...prev, [errKey]: 'Enter 0 or higher' }));
      setSaveState('error');
      return;
    }
    if (num > maxMarks) {
      setCellErrors((prev) => ({ ...prev, [errKey]: `Max ${maxMarks}` }));
      setSaveState('error');
      return;
    }

    setCellErrors((prev) => {
      const next = { ...prev };
      delete next[errKey];
      return next;
    });
    setDraftScores((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        [subjectId]: { value: num, absent: false },
      },
    }));
    setDirtyStudentIds((prev) => new Set(prev).add(studentId));
    setSaveState('dirty');
  };

  const toggleAbsent = (studentId: string, subjectId: string) => {
    const errKey = `${studentId}_${subjectId}`;
    setCellErrors((prev) => {
      const next = { ...prev };
      delete next[errKey];
      return next;
    });
    setDraftScores((prev) => {
      const cur = prev[studentId]?.[subjectId] || { value: null, absent: false };
      return {
        ...prev,
        [studentId]: {
          ...prev[studentId],
          [subjectId]: { value: cur.absent ? null : null, absent: !cur.absent },
        },
      };
    });
    setDirtyStudentIds((prev) => new Set(prev).add(studentId));
    setSaveState('dirty');
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIdx: number,
    colIdx: number
  ) => {
    if (!activeExam) return;
    let nextRow = rowIdx;
    let nextCol = colIdx;
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      nextRow = Math.min(classStudents.length - 1, rowIdx + 1);
      e.preventDefault();
    } else if (e.key === 'ArrowUp') {
      nextRow = Math.max(0, rowIdx - 1);
      e.preventDefault();
    } else if (e.key === 'ArrowRight' && e.currentTarget.selectionStart === e.currentTarget.value.length) {
      nextCol = Math.min(activeExam.subjects.length - 1, colIdx + 1);
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && e.currentTarget.selectionStart === 0) {
      nextCol = Math.max(0, colIdx - 1);
      e.preventDefault();
    } else {
      return;
    }
    const target = inputRefs.current[`${nextRow}_${nextCol}`];
    if (target) {
      target.focus();
      target.select();
    }
  };

  const errorCount = Object.keys(cellErrors).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#1C2421] dark:text-[#EDF1EE]">
            Marks Entry
          </h1>
          <p className="mt-1 text-sm text-[#5C6660] dark:text-[#9AA69F]">
            Spreadsheet-style grid with auto-save, max-mark validation, and Absent (AB) status.
          </p>
        </div>

        {classes.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={activeClass?.id || ''}
              onChange={(e) => setActiveClassId(e.target.value)}
              aria-label="Select class"
              className="rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.section ? ` - ${c.section}` : ''}
                </option>
              ))}
            </select>

            <select
              value={activeExam?.id || ''}
              onChange={(e) => setActiveExamId(e.target.value)}
              disabled={classExams.length === 0}
              aria-label="Select exam"
              className="rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE] disabled:opacity-50"
            >
              {classExams.length === 0 ? (
                <option value="">No exams</option>
              ) : (
                classExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title}
                  </option>
                ))
              )}
            </select>

            <button
              type="button"
              onClick={() => flushSave(dirtyStudentIds)}
              disabled={dirtyStudentIds.size === 0 || errorCount > 0 || saveState === 'saving'}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2F664D] px-4 py-2 text-sm font-medium text-white hover:bg-[#25523D] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              Save now
            </button>
          </div>
        )}
      </div>

      {!activeClass || !activeExam ? (
        <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-12 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[#EBF2EE] dark:bg-[#22332B] text-[#2F664D] dark:text-[#5FA684]">
            <ClipboardCheck className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
            {!activeClass ? 'Create a class first' : 'Create an exam to start entering marks'}
          </h2>
          <p className="mt-1.5 text-sm text-[#5C6660] dark:text-[#9AA69F]">
            Once a class has students and an exam, this spreadsheet opens automatically.
          </p>
        </div>
      ) : classStudents.length === 0 ? (
        <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-12 text-center">
          <h2 className="font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
            No students enrolled in {activeClass.name}
          </h2>
          <p className="mt-1.5 text-sm text-[#5C6660] dark:text-[#9AA69F]">
            Add or import students into this class before entering marks.
          </p>
        </div>
      ) : (
        <>
          {/* Compact toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#5C6660] dark:text-[#9AA69F]">
            <p>
              Use <span className="font-mono text-[#1C2421] dark:text-[#EDF1EE]">Enter</span> /{' '}
              <span className="font-mono text-[#1C2421] dark:text-[#EDF1EE]">Tab</span> / arrow keys to move cells. Click <strong className="text-[#1C2421] dark:text-[#EDF1EE]">AB</strong> or type <span className="font-mono">AB</span> for Absent.
            </p>
            <div className="flex items-center gap-2 font-medium">
              {loadingMarks && (
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Loading marks…
                </span>
              )}
              {!loadingMarks && errorCount > 0 && (
                <span className="text-[#B9382C]">
                  {errorCount} invalid {errorCount === 1 ? 'cell' : 'cells'} — fix to save
                </span>
              )}
              {!loadingMarks && errorCount === 0 && saveState === 'saving' && (
                <span className="inline-flex items-center gap-1.5 text-[#2F664D] dark:text-[#5FA684]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Saving changes…
                </span>
              )}
              {!loadingMarks && errorCount === 0 && saveState === 'dirty' && (
                <span className="text-[#B86B11]">Unsaved changes (auto-saving…)</span>
              )}
              {!loadingMarks && errorCount === 0 && saveState === 'saved' && (
                <span className="inline-flex items-center gap-1 text-[#1E7A4C] dark:text-[#5FA684]">
                  <Check className="h-3.5 w-3.5" />
                  All changes saved
                </span>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E5E0] dark:border-[#27312C] bg-[#F7F7F5] dark:bg-[#111614]/70 text-xs font-medium text-[#5C6660] dark:text-[#9AA69F]">
                    <th className="sticky left-0 z-10 bg-[#F7F7F5] dark:bg-[#151B18] py-3 px-3 whitespace-nowrap border-r border-[#E4E5E0] dark:border-[#27312C]">
                      Roll
                    </th>
                    <th className="sticky left-[56px] z-10 bg-[#F7F7F5] dark:bg-[#151B18] py-3 px-3 whitespace-nowrap border-r border-[#E4E5E0] dark:border-[#27312C] min-w-[170px]">
                      Student
                    </th>
                    {activeExam.subjects.map((sub) => (
                      <th
                        key={sub.id}
                        className="py-2.5 px-2.5 text-center whitespace-nowrap min-w-[116px]"
                      >
                        <div className="text-[#1C2421] dark:text-[#EDF1EE] font-semibold truncate max-w-[130px] mx-auto">
                          {sub.name}
                        </div>
                        <div className="font-mono text-[11px] font-normal tabular-nums text-[#5C6660] dark:text-[#9AA69F]">
                          Max {sub.maxMarks}
                        </div>
                      </th>
                    ))}
                    <th className="py-3 px-3 text-right whitespace-nowrap border-l border-[#E4E5E0] dark:border-[#27312C]">
                      Total
                    </th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">%</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E5E0] dark:divide-[#27312C] text-sm">
                  {classStudents.map((stu, rowIdx) => {
                    const rowRes = computed?.results[rowIdx];
                    return (
                      <tr
                        key={stu.id}
                        className="hover:bg-[#F7F7F5]/60 dark:hover:bg-[#1F2925]/50 transition-colors"
                      >
                        <td className="sticky left-0 z-10 bg-white dark:bg-[#18201D] py-2 px-3 font-mono text-xs tabular-nums text-[#5C6660] dark:text-[#9AA69F] border-r border-[#E4E5E0] dark:border-[#27312C]">
                          {stu.rollNumber}
                        </td>
                        <td className="sticky left-[56px] z-10 bg-white dark:bg-[#18201D] py-2 px-3 font-medium text-[#1C2421] dark:text-[#EDF1EE] border-r border-[#E4E5E0] dark:border-[#27312C] truncate max-w-[200px]">
                          {stu.name}
                        </td>
                        {activeExam.subjects.map((sub, colIdx) => {
                          const cell = draftScores[stu.id]?.[sub.id] || {
                            value: null,
                            absent: false,
                          };
                          const errKey = `${stu.id}_${sub.id}`;
                          const errMsg = cellErrors[errKey];
                          const displayVal = cell.absent
                            ? 'AB'
                            : cell.value !== null && cell.value !== undefined
                              ? String(cell.value)
                              : '';

                          return (
                            <td key={sub.id} className="py-1.5 px-2 align-top">
                              <div className="flex items-center gap-1">
                                <input
                                  ref={(el) => {
                                    inputRefs.current[`${rowIdx}_${colIdx}`] = el;
                                  }}
                                  type="text"
                                  inputMode="decimal"
                                  value={displayVal}
                                  onChange={(e) =>
                                    updateCellValue(stu.id, sub.id, e.target.value, sub.maxMarks)
                                  }
                                  onKeyDown={(e) => handleKeyDown(e, rowIdx, colIdx)}
                                  placeholder="—"
                                  aria-label={`${stu.name} ${sub.name} marks out of ${sub.maxMarks}`}
                                  className={`w-full min-w-[58px] rounded-md border px-2 py-1.5 text-right font-mono text-xs tabular-nums focus:outline-none focus:ring-2 ${
                                    errMsg
                                      ? 'border-[#B9382C] bg-[#FDF2F1] dark:bg-[#2E1816] text-[#9E2E24] dark:text-[#F4ACA6] focus:ring-[#B9382C]'
                                      : cell.absent
                                        ? 'border-[#E6C9C6] dark:border-[#5C2A25] bg-[#FDF2F1]/70 dark:bg-[#2E1816]/60 text-[#B9382C] text-center font-semibold focus:ring-[#B9382C]'
                                        : 'border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] text-[#1C2421] dark:text-[#EDF1EE] focus:ring-[#2F664D]'
                                  }`}
                                />
                                <button
                                  type="button"
                                  onClick={() => toggleAbsent(stu.id, sub.id)}
                                  title={cell.absent ? 'Clear Absent' : 'Mark Absent'}
                                  className={`rounded-md border px-1.5 py-1.5 text-[10px] font-mono font-semibold transition-colors cursor-pointer shrink-0 ${
                                    cell.absent
                                      ? 'border-[#B9382C] bg-[#B9382C] text-white'
                                      : 'border-[#E4E5E0] dark:border-[#27312C] text-[#5C6660] dark:text-[#9AA69F] hover:text-[#B9382C] hover:border-[#E6C9C6]'
                                  }`}
                                >
                                  AB
                                </button>
                              </div>
                              {errMsg && (
                                <p className="mt-0.5 text-[10px] text-[#B9382C] leading-tight">
                                  {errMsg}
                                </p>
                              )}
                            </td>
                          );
                        })}
                        <td className="py-2 px-3 text-right font-mono text-xs tabular-nums text-[#1C2421] dark:text-[#EDF1EE] border-l border-[#E4E5E0] dark:border-[#27312C] whitespace-nowrap">
                          {rowRes?.hasAnyMarks ? `${rowRes.totalObtained}/${rowRes.totalMax}` : '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-xs tabular-nums text-[#1C2421] dark:text-[#EDF1EE] whitespace-nowrap">
                          {rowRes?.hasAnyMarks ? `${rowRes.percentage}%` : '—'}
                        </td>
                        <td
                          className={`py-2 px-3 text-center font-mono text-xs font-semibold whitespace-nowrap ${
                            !rowRes?.hasAnyMarks
                              ? 'text-[#5C6660] dark:text-[#9AA69F]'
                              : rowRes.passed
                                ? 'text-[#1E7A4C] dark:text-[#5FA684]'
                                : 'text-[#B9382C]'
                          }`}
                        >
                          {rowRes?.grade || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
