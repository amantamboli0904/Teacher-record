import { useEffect, useMemo, useState } from 'react';
import { Download, FileStack, FileText, Printer, Save } from 'lucide-react';
import { useTeacherDesk } from '../context/TeacherDeskContext';
import { useToast } from '../components/Toast';
import {
  computeExamResults,
  computeWeightedYearlyResults,
} from '../lib/calculations';
import {
  generateExamMarksheetPdf,
  generateWeightedMarksheetPdf,
} from '../lib/pdfGenerator';
import { getFriendlyErrorMessage } from '../lib/firebase';
import { VALIDATION_LIMITS } from '../types';

export function ReportCardsView() {
  const {
    profile,
    classes,
    students,
    exams,
    marksByKey,
    gradingSettings,
    activeClassId,
    setActiveClassId,
    activeExamId,
    setActiveExamId,
    updateStudentRemarks,
  } = useTeacherDesk();
  const { showToast } = useToast();

  const [mode, setMode] = useState<'exam' | 'yearly'>('exam');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [remarkDraft, setRemarkDraft] = useState('');
  const [savingRemark, setSavingRemark] = useState(false);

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

  useEffect(() => {
    if (!classStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(classStudents[0]?.id || '');
    }
  }, [classStudents, selectedStudentId]);

  const selectedStudent = classStudents.find((s) => s.id === selectedStudentId) || classStudents[0];

  useEffect(() => {
    setRemarkDraft(selectedStudent?.remarksGeneral || '');
  }, [selectedStudent?.id, selectedStudent?.remarksGeneral]);

  const singleComputed = useMemo(() => {
    if (!activeExam) return null;
    return computeExamResults(activeExam, classStudents, marksByKey, gradingSettings);
  }, [activeExam, classStudents, marksByKey, gradingSettings]);

  const yearlyComputed = useMemo(() => {
    return computeWeightedYearlyResults(classExams, classStudents, marksByKey, gradingSettings);
  }, [classExams, classStudents, marksByKey, gradingSettings]);

  const activeSingleResult = singleComputed?.results.find(
    (r) => r.student.id === selectedStudent?.id
  );
  const activeYearlyResult = yearlyComputed.results.find(
    (r) => r.student.id === selectedStudent?.id
  );

  const handleSaveRemark = async () => {
    if (!selectedStudent) return;
    setSavingRemark(true);
    try {
      await updateStudentRemarks(selectedStudent.id, {
        remarksBehavior: selectedStudent.remarksBehavior || '',
        remarksStrengths: selectedStudent.remarksStrengths || '',
        remarksImprovement: selectedStudent.remarksImprovement || '',
        remarksGeneral: remarkDraft.trim(),
      });
      showToast(`Saved report card remark for ${selectedStudent.name}.`);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setSavingRemark(false);
    }
  };

  const handleDownloadSingle = () => {
    if (!profile || !activeClass || !selectedStudent) return;
    if (mode === 'exam' && activeSingleResult) {
      generateExamMarksheetPdf(profile, activeClass, [activeSingleResult]);
      showToast(`Downloaded PDF for ${selectedStudent.name}.`);
    } else if (mode === 'yearly' && activeYearlyResult) {
      generateWeightedMarksheetPdf(profile, activeClass, [activeYearlyResult]);
      showToast(`Downloaded yearly PDF for ${selectedStudent.name}.`);
    }
  };

  const handleDownloadBatch = () => {
    if (!profile || !activeClass) return;
    if (mode === 'exam' && singleComputed && singleComputed.results.length > 0) {
      generateExamMarksheetPdf(profile, activeClass, singleComputed.results);
      showToast(`Generated batch PDF (${singleComputed.results.length} report cards).`);
    } else if (mode === 'yearly' && yearlyComputed.results.length > 0) {
      generateWeightedMarksheetPdf(profile, activeClass, yearlyComputed.results);
      showToast(`Generated yearly batch PDF (${yearlyComputed.results.length} report cards).`);
    }
  };

  const hasData = mode === 'exam' ? Boolean(activeSingleResult?.hasAnyMarks) : Boolean(activeYearlyResult?.hasAnyData);
  const passed = mode === 'exam' ? Boolean(activeSingleResult?.passed) : Boolean(activeYearlyResult?.passed);

  const schoolInitials = (profile?.schoolName || 'TD')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#1C2421] dark:text-[#EDF1EE]">
            Report Cards
          </h1>
          <p className="mt-1 text-sm text-[#5C6660] dark:text-[#9AA69F]">
            Preview formal framed marksheets, edit remarks, print, or download single and batch PDFs.
          </p>
        </div>

        {classes.length > 0 && classStudents.length > 0 && classExams.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] px-3.5 py-2 text-xs font-medium text-[#1C2421] dark:text-[#EDF1EE] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28] whitespace-nowrap cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={handleDownloadSingle}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] px-3.5 py-2 text-xs font-medium text-[#1C2421] dark:text-[#EDF1EE] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28] whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadBatch}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2F664D] px-4 py-2 text-xs font-medium text-white hover:bg-[#25523D] whitespace-nowrap cursor-pointer"
            >
              <FileStack className="h-3.5 w-3.5" />
              Batch PDF ({classStudents.length})
            </button>
          </div>
        )}
      </div>

      {!activeClass || classStudents.length === 0 || classExams.length === 0 ? (
        <div className="no-print rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-12 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[#EBF2EE] dark:bg-[#22332B] text-[#2F664D] dark:text-[#5FA684]">
            <FileText className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
            Ready to generate report cards once marks are entered
          </h2>
          <p className="mt-1.5 text-sm text-[#5C6660] dark:text-[#9AA69F]">
            Make sure you have a class with students and at least one exam.
          </p>
        </div>
      ) : (
        <div className="grid xl:grid-cols-12 gap-6 items-start">
          {/* Controls Column */}
          <div className="no-print xl:col-span-4 space-y-4">
            <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1.5">
                  Report type
                </label>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#E8EAE5] dark:bg-[#1E2622] p-1">
                  <button
                    type="button"
                    onClick={() => setMode('exam')}
                    className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      mode === 'exam'
                        ? 'bg-white dark:bg-[#2B3732] text-[#1C2421] dark:text-[#EDF1EE] shadow-xs'
                        : 'text-[#5C6660] dark:text-[#9AA69F]'
                    }`}
                  >
                    Single exam
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('yearly')}
                    className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      mode === 'yearly'
                        ? 'bg-white dark:bg-[#2B3732] text-[#1C2421] dark:text-[#EDF1EE] shadow-xs'
                        : 'text-[#5C6660] dark:text-[#9AA69F]'
                    }`}
                  >
                    Weighted yearly
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1.5">
                  Class / Section
                </label>
                <select
                  value={activeClass.id}
                  onChange={(e) => setActiveClassId(e.target.value)}
                  className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.section ? ` - ${c.section}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {mode === 'exam' && (
                <div>
                  <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1.5">
                    Examination
                  </label>
                  <select
                    value={activeExam?.id || ''}
                    onChange={(e) => setActiveExamId(e.target.value)}
                    className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                  >
                    {classExams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1.5">
                  Student
                </label>
                <select
                  value={selectedStudent?.id || ''}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                >
                  {classStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.rollNumber} — {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 border-t border-[#E4E5E0] dark:border-[#27312C]">
                <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1.5">
                  Teacher's remark for {selectedStudent?.name?.split(' ')[0]}
                </label>
                <textarea
                  rows={3}
                  value={remarkDraft}
                  onChange={(e) => setRemarkDraft(e.target.value)}
                  maxLength={VALIDATION_LIMITS.GENERAL_REMARK_MAX}
                  placeholder="Write a personalized note printed on the report card…"
                  className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                />
                <button
                  type="button"
                  onClick={handleSaveRemark}
                  disabled={savingRemark}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[#2F664D] dark:border-[#5FA684] px-3 py-1.5 text-xs font-medium text-[#2F664D] dark:text-[#5FA684] hover:bg-[#EBF2EE] dark:hover:bg-[#22332B] cursor-pointer disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingRemark ? 'Saving…' : 'Save remark'}
                </button>
              </div>
            </div>
          </div>

          {/* Live Formal Framed Marksheet Preview (always rendered as crisp white paper) */}
          <div className="xl:col-span-8 print-only-container">
            <div className="mx-auto max-w-[794px] bg-white text-[#1C2421] p-4 sm:p-6 rounded-xl border border-[#E4E5E0] dark:border-[#27312C]">
              {/* Double Institutional Frame */}
              <div className="border-[3px] border-[#2F664D] p-1">
                <div className="border border-[#2F664D] p-5 sm:p-8 flex flex-col min-h-[760px]">
                  {/* School Header */}
                  <div className="flex items-center gap-5 pb-4 border-b-2 border-[#2F664D]">
                    {profile?.logoDataUrl ? (
                      <img
                        src={profile.logoDataUrl}
                        alt="School logo"
                        className="h-16 w-16 object-contain shrink-0 border border-[#E4E5E0] p-1 bg-white"
                      />
                    ) : (
                      <div className="h-16 w-16 shrink-0 bg-[#EBF2EE] border border-[#2F664D] flex items-center justify-center font-display text-xl font-bold text-[#2F664D]">
                        {schoolInitials || 'TD'}
                      </div>
                    )}
                    <div className="flex-1 text-center pr-0 sm:pr-16">
                      <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#2F664D]">
                        {profile?.schoolName || 'School Name (Set in Settings)'}
                      </h2>
                      <p className="mt-0.5 text-xs text-[#5C6660]">
                        {[profile?.schoolAddress, profile?.schoolPhone].filter(Boolean).join(' · ') ||
                          `Academic Session ${profile?.academicYear || '2025-2026'}`}
                      </p>
                      <p className="mt-1.5 text-xs font-semibold tracking-wider text-[#1C2421]">
                        {mode === 'exam'
                          ? 'STATEMENT OF MARKS & PROGRESS REPORT'
                          : 'ANNUAL CONSOLIDATED REPORT CARD'}
                      </p>
                    </div>
                  </div>

                  {/* Exam Banner */}
                  <div className="mt-4 bg-[#EBF2EE] px-4 py-2 flex items-center justify-between text-xs font-semibold text-[#2F664D]">
                    <span>
                      {mode === 'exam'
                        ? `${activeExam?.title || ''}${activeExam?.term ? ` — ${activeExam.term}` : ''}`
                        : 'Weighted Final Yearly Result'}
                    </span>
                    <span className="font-mono font-normal">
                      Session: {activeClass.academicYear || profile?.academicYear || '—'}
                    </span>
                  </div>

                  {/* Student Details */}
                  <div className="mt-4 flex gap-4">
                    <div className="flex-1 border border-[#C4CCC6] p-3.5 grid sm:grid-cols-2 gap-y-2 gap-x-6 text-xs">
                      <div className="flex gap-2">
                        <span className="font-semibold text-[#5C6660] w-28 shrink-0">Student Name:</span>
                        <span className="font-medium text-[#1C2421]">{selectedStudent?.name || '—'}</span>
                      </div>
                      <div className="flex gap-2">
                        <span className="font-semibold text-[#5C6660] w-24 shrink-0">Roll Number:</span>
                        <span className="font-mono tabular-nums text-[#1C2421]">{selectedStudent?.rollNumber || '—'}</span>
                      </div>
                      <div className="flex gap-2">
                        <span className="font-semibold text-[#5C6660] w-28 shrink-0">Class / Section:</span>
                        <span className="text-[#1C2421]">
                          {activeClass.name}
                          {activeClass.section ? ` - ${activeClass.section}` : ''}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <span className="font-semibold text-[#5C6660] w-24 shrink-0">Date of Birth:</span>
                        <span className="font-mono tabular-nums text-[#1C2421]">{selectedStudent?.dob || '—'}</span>
                      </div>
                      <div className="flex gap-2">
                        <span className="font-semibold text-[#5C6660] w-28 shrink-0">Parent / Guardian:</span>
                        <span className="text-[#1C2421]">{selectedStudent?.parentName || '—'}</span>
                      </div>
                      <div className="flex gap-2">
                        <span className="font-semibold text-[#5C6660] w-24 shrink-0">Gender:</span>
                        <span className="text-[#1C2421]">{selectedStudent?.gender || '—'}</span>
                      </div>
                    </div>
                    {selectedStudent?.photoDataUrl && (
                      <img
                        src={selectedStudent.photoDataUrl}
                        alt={selectedStudent.name}
                        className="w-24 h-28 object-cover border border-[#C4CCC6] shrink-0 hidden sm:block"
                      />
                    )}
                  </div>

                  {/* Marks Table */}
                  <div className="mt-5 overflow-x-auto">
                    {mode === 'exam' && activeSingleResult ? (
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#2F664D] text-white">
                            <th className="border border-[#2F664D] py-2 px-3 text-left font-semibold">Subject</th>
                            <th className="border border-[#2F664D] py-2 px-3 text-right font-semibold">Max Marks</th>
                            <th className="border border-[#2F664D] py-2 px-3 text-right font-semibold">Obtained</th>
                            <th className="border border-[#2F664D] py-2 px-3 text-right font-semibold">Percent</th>
                            <th className="border border-[#2F664D] py-2 px-3 text-center font-semibold">Grade</th>
                            <th className="border border-[#2F664D] py-2 px-3 text-center font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeSingleResult.subjects.map((sub, i) => (
                            <tr
                              key={sub.subjectId}
                              className={i % 2 === 1 ? 'bg-[#F8F9F7]' : 'bg-white'}
                            >
                              <td className="border border-[#C4CCC6] py-2 px-3 font-medium">
                                {sub.subjectName}
                              </td>
                              <td className="border border-[#C4CCC6] py-2 px-3 text-right font-mono tabular-nums">
                                {sub.maxMarks}
                              </td>
                              <td className="border border-[#C4CCC6] py-2 px-3 text-right font-mono tabular-nums font-medium">
                                {sub.absent ? 'AB' : sub.obtained !== null ? sub.obtained : '—'}
                              </td>
                              <td className="border border-[#C4CCC6] py-2 px-3 text-right font-mono tabular-nums">
                                {sub.absent ? '0.0%' : sub.percentage !== null ? `${sub.percentage}%` : '—'}
                              </td>
                              <td className="border border-[#C4CCC6] py-2 px-3 text-center font-mono font-semibold">
                                {sub.grade}
                              </td>
                              <td
                                className={`border border-[#C4CCC6] py-2 px-3 text-center font-medium ${
                                  sub.absent || sub.passed === false
                                    ? 'text-[#B9382C]'
                                    : sub.passed
                                      ? 'text-[#1E7A4C]'
                                      : 'text-[#5C6660]'
                                }`}
                              >
                                {sub.absent ? 'Absent' : sub.passed === null ? '—' : sub.passed ? 'Pass' : 'Fail'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : activeYearlyResult ? (
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#2F664D] text-white">
                            <th className="border border-[#2F664D] py-2 px-3 text-left font-semibold">Examination</th>
                            <th className="border border-[#2F664D] py-2 px-3 text-right font-semibold">Weight</th>
                            <th className="border border-[#2F664D] py-2 px-3 text-right font-semibold">Raw Score</th>
                            <th className="border border-[#2F664D] py-2 px-3 text-right font-semibold">Exam %</th>
                            <th className="border border-[#2F664D] py-2 px-3 text-right font-semibold">Weighted</th>
                            <th className="border border-[#2F664D] py-2 px-3 text-center font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeYearlyResult.examBreakdown.map((eb, i) => (
                            <tr
                              key={eb.examId}
                              className={i % 2 === 1 ? 'bg-[#F8F9F7]' : 'bg-white'}
                            >
                              <td className="border border-[#C4CCC6] py-2 px-3 font-medium">
                                {eb.examTitle}
                              </td>
                              <td className="border border-[#C4CCC6] py-2 px-3 text-right font-mono tabular-nums">
                                {eb.weightPercentage}%
                              </td>
                              <td className="border border-[#C4CCC6] py-2 px-3 text-right font-mono tabular-nums">
                                {eb.percentage !== null ? `${eb.totalObtained} / ${eb.totalMax}` : '—'}
                              </td>
                              <td className="border border-[#C4CCC6] py-2 px-3 text-right font-mono tabular-nums">
                                {eb.percentage !== null ? `${eb.percentage}%` : '—'}
                              </td>
                              <td className="border border-[#C4CCC6] py-2 px-3 text-right font-mono tabular-nums font-semibold">
                                {eb.percentage !== null ? `${eb.weightedContribution}%` : '—'}
                              </td>
                              <td className="border border-[#C4CCC6] py-2 px-3 text-center text-[#5C6660]">
                                {eb.percentage !== null ? 'Recorded' : 'Pending'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : null}
                  </div>

                  {/* Summary Bar */}
                  <div className="mt-5 border border-[#C4CCC6] bg-[#EBF2EE] grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#C4CCC6] text-center">
                    <div className="py-3 px-2">
                      <p className="text-[10px] font-medium tracking-wide text-[#5C6660]">TOTAL</p>
                      <p className="mt-1 font-mono text-sm font-bold tabular-nums">
                        {mode === 'exam' && activeSingleResult?.hasAnyMarks
                          ? `${activeSingleResult.totalObtained} / ${activeSingleResult.totalMax}`
                          : mode === 'yearly' && activeYearlyResult?.hasAnyData
                            ? `${activeYearlyResult.totalWeightApplied}% wt.`
                            : '—'}
                      </p>
                    </div>
                    <div className="py-3 px-2">
                      <p className="text-[10px] font-medium tracking-wide text-[#5C6660]">PERCENTAGE</p>
                      <p className="mt-1 font-mono text-sm font-bold tabular-nums">
                        {mode === 'exam' && activeSingleResult?.hasAnyMarks
                          ? `${activeSingleResult.percentage}%`
                          : mode === 'yearly' && activeYearlyResult?.hasAnyData
                            ? `${activeYearlyResult.finalPercentage}%`
                            : '—'}
                      </p>
                    </div>
                    <div className="py-3 px-2">
                      <p className="text-[10px] font-medium tracking-wide text-[#5C6660]">GRADE / GPA</p>
                      <p className="mt-1 font-mono text-sm font-bold tabular-nums">
                        {mode === 'exam'
                          ? `${activeSingleResult?.grade || '—'}${activeSingleResult?.hasAnyMarks ? ` (${activeSingleResult.gpa.toFixed(2)})` : ''}`
                          : `${activeYearlyResult?.grade || '—'}${activeYearlyResult?.hasAnyData ? ` (${activeYearlyResult.gpa.toFixed(2)})` : ''}`}
                      </p>
                    </div>
                    <div className="py-3 px-2">
                      <p className="text-[10px] font-medium tracking-wide text-[#5C6660]">CLASS RANK</p>
                      <p className="mt-1 font-mono text-sm font-bold tabular-nums">
                        {mode === 'exam'
                          ? activeSingleResult?.rank != null
                            ? `#${activeSingleResult.rank}`
                            : '—'
                          : activeYearlyResult?.rank != null
                            ? `#${activeYearlyResult.rank}`
                            : '—'}
                      </p>
                    </div>
                    <div className="py-3 px-2 col-span-2 sm:col-span-1">
                      <p className="text-[10px] font-medium tracking-wide text-[#5C6660]">RESULT</p>
                      <p
                        className={`mt-1 font-mono text-sm font-bold ${
                          !hasData ? 'text-[#5C6660]' : passed ? 'text-[#1E7A4C]' : 'text-[#B9382C]'
                        }`}
                      >
                        {!hasData ? 'PENDING' : passed ? 'PASS' : 'FAIL'}
                      </p>
                    </div>
                  </div>

                  {/* Attendance Summary Slot */}
                  <div className="mt-4 border border-[#C4CCC6] px-3.5 py-2.5 flex items-center gap-3 text-xs">
                    <span className="font-semibold text-[#5C6660]">Attendance Summary:</span>
                    <span className="text-[#1C2421]">
                      To be connected when Attendance module is added (Stage 2)
                    </span>
                  </div>

                  {/* Teacher Remarks */}
                  <div className="mt-4 border border-[#C4CCC6] p-3.5 min-h-[84px]">
                    <p className="text-xs font-semibold text-[#2F664D]">Teacher's Remarks</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#1C2421]">
                      {remarkDraft.trim() ||
                        [
                          selectedStudent?.remarksStrengths
                            ? `Strengths: ${selectedStudent.remarksStrengths}`
                            : '',
                          selectedStudent?.remarksImprovement
                            ? `Improvement: ${selectedStudent.remarksImprovement}`
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' ') ||
                        (mode === 'exam'
                          ? activeSingleResult?.remark
                          : activeYearlyResult?.remark) ||
                        'Keep up consistent effort and curiosity in class.'}
                    </p>
                  </div>

                  {/* Signature Footer */}
                  <div className="mt-auto pt-16 grid grid-cols-3 gap-6 text-center text-xs">
                    <div>
                      <div className="border-t border-[#1C2421] pt-2">
                        <p className="font-semibold">Class Teacher</p>
                        <p className="text-[11px] text-[#5C6660] truncate">{profile?.displayName || ''}</p>
                      </div>
                    </div>
                    <div>
                      <div className="border-t border-[#1C2421] pt-2">
                        <p className="font-semibold">Principal</p>
                        <p className="text-[11px] text-[#5C6660] truncate">{profile?.principalName || ''}</p>
                      </div>
                    </div>
                    <div>
                      <div className="border-t border-[#1C2421] pt-2">
                        <p className="font-semibold">Parent / Guardian</p>
                        <p className="text-[11px] text-[#5C6660] truncate">{selectedStudent?.parentName || ''}</p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-between text-[10px] text-[#5C6660]">
                    <span>
                      Issued on{' '}
                      {new Date().toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </span>
                    <span>TeacherDesk Official Marksheet</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
