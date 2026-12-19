import { useMemo, useState } from 'react';
import { Download, GraduationCap } from 'lucide-react';
import { useTeacherDesk } from '../context/TeacherDeskContext';
import {
  computeExamResults,
  computeWeightedYearlyResults,
} from '../lib/calculations';
import {
  exportExamResultsToSpreadsheet,
  exportWeightedResultsToSpreadsheet,
} from '../lib/spreadsheet';

export function ResultsView() {
  const {
    classes,
    students,
    exams,
    marksByKey,
    gradingSettings,
    activeClassId,
    setActiveClassId,
    activeExamId,
    setActiveExamId,
  } = useTeacherDesk();

  const [mode, setMode] = useState<'exam' | 'yearly'>('exam');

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

  const singleComputed = useMemo(() => {
    if (!activeExam) return null;
    return computeExamResults(activeExam, classStudents, marksByKey, gradingSettings);
  }, [activeExam, classStudents, marksByKey, gradingSettings]);

  const yearlyComputed = useMemo(() => {
    return computeWeightedYearlyResults(classExams, classStudents, marksByKey, gradingSettings);
  }, [classExams, classStudents, marksByKey, gradingSettings]);

  const highestPercent = useMemo(() => {
    if (mode === 'exam' && singleComputed) {
      const graded = singleComputed.results.filter((r) => r.hasAnyMarks);
      return graded.length > 0 ? Math.max(...graded.map((r) => r.percentage)) : 0;
    }
    if (mode === 'yearly') {
      const graded = yearlyComputed.results.filter((r) => r.hasAnyData);
      return graded.length > 0 ? Math.max(...graded.map((r) => r.finalPercentage)) : 0;
    }
    return 0;
  }, [mode, singleComputed, yearlyComputed]);

  const handleExport = (format: 'xlsx' | 'csv') => {
    if (!activeClass) return;
    if (mode === 'exam' && activeExam && singleComputed) {
      exportExamResultsToSpreadsheet(activeClass.name, activeExam.title, singleComputed.results, format);
    } else if (mode === 'yearly') {
      exportWeightedResultsToSpreadsheet(activeClass.name, yearlyComputed.results, format);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#1C2421] dark:text-[#EDF1EE]">
            Results & Calculations
          </h1>
          <p className="mt-1 text-sm text-[#5C6660] dark:text-[#9AA69F]">
            Automatic totals, percentages, grades, GPA, tie-aware ranks, and weighted yearly results.
          </p>
        </div>

        {classes.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-[#E8EAE5] dark:bg-[#1E2622] p-1">
              <button
                type="button"
                onClick={() => setMode('exam')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'exam'
                    ? 'bg-white dark:bg-[#2B3732] text-[#1C2421] dark:text-[#EDF1EE] shadow-xs'
                    : 'text-[#5C6660] dark:text-[#9AA69F] hover:text-[#1C2421] dark:hover:text-[#EDF1EE]'
                }`}
              >
                Single exam
              </button>
              <button
                type="button"
                onClick={() => setMode('yearly')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'yearly'
                    ? 'bg-white dark:bg-[#2B3732] text-[#1C2421] dark:text-[#EDF1EE] shadow-xs'
                    : 'text-[#5C6660] dark:text-[#9AA69F] hover:text-[#1C2421] dark:hover:text-[#EDF1EE]'
                }`}
              >
                Weighted yearly
              </button>
            </div>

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

            {mode === 'exam' && classExams.length > 0 && (
              <select
                value={activeExam?.id || ''}
                onChange={(e) => setActiveExamId(e.target.value)}
                aria-label="Select exam"
                className="rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
              >
                {classExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => handleExport('xlsx')}
              disabled={classStudents.length === 0 || classExams.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] px-3 py-2 text-xs font-medium text-[#1C2421] dark:text-[#EDF1EE] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28] whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Excel
            </button>
            <button
              type="button"
              onClick={() => handleExport('csv')}
              disabled={classStudents.length === 0 || classExams.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] px-3 py-2 text-xs font-medium text-[#1C2421] dark:text-[#EDF1EE] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28] whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          </div>
        )}
      </div>

      {!activeClass || classExams.length === 0 || classStudents.length === 0 ? (
        <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-12 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[#EBF2EE] dark:bg-[#22332B] text-[#2F664D] dark:text-[#5FA684]">
            <GraduationCap className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
            No calculated results available yet
          </h2>
          <p className="mt-1.5 text-sm text-[#5C6660] dark:text-[#9AA69F]">
            Add students, create an exam, and enter marks to see live rankings and subject statistics here.
          </p>
        </div>
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-5">
              <p className="text-xs font-medium text-[#5C6660] dark:text-[#9AA69F]">Class average</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1C2421] dark:text-[#EDF1EE]">
                {mode === 'exam' ? singleComputed?.classAverage ?? 0 : yearlyComputed.classAverage}%
              </p>
            </div>
            <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-5">
              <p className="text-xs font-medium text-[#5C6660] dark:text-[#9AA69F]">Pass rate</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1C2421] dark:text-[#EDF1EE]">
                {mode === 'exam' ? singleComputed?.passRate ?? 0 : yearlyComputed.passRate}%
              </p>
            </div>
            <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-5">
              <p className="text-xs font-medium text-[#5C6660] dark:text-[#9AA69F]">Highest score</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1C2421] dark:text-[#EDF1EE]">
                {highestPercent}%
              </p>
            </div>
            <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-5">
              <p className="text-xs font-medium text-[#5C6660] dark:text-[#9AA69F]">
                {mode === 'exam' ? 'Passing threshold' : 'Configured weights'}
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1C2421] dark:text-[#EDF1EE]">
                {mode === 'exam'
                  ? `${gradingSettings.passingPercentage}%`
                  : `${yearlyComputed.totalConfiguredWeight}%`}
              </p>
            </div>
          </div>

          {mode === 'exam' && singleComputed && (
            <>
              {/* Student Ranking Table */}
              <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E4E5E0] dark:border-[#27312C] flex items-center justify-between">
                  <h2 className="font-display text-sm font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
                    Student rankings — {activeExam?.title}
                  </h2>
                  <span className="text-xs text-[#5C6660] dark:text-[#9AA69F]">
                    Pass mark: {gradingSettings.passingPercentage}%
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E4E5E0] dark:border-[#27312C] bg-[#F7F7F5] dark:bg-[#111614]/60 text-xs font-medium text-[#5C6660] dark:text-[#9AA69F]">
                        <th className="py-2.5 px-4 text-center whitespace-nowrap">Rank</th>
                        <th className="py-2.5 px-4 whitespace-nowrap">Roll</th>
                        <th className="py-2.5 px-4 whitespace-nowrap">Student</th>
                        {activeExam?.subjects.map((sub) => (
                          <th key={sub.id} className="py-2.5 px-3 text-right whitespace-nowrap">
                            {sub.name}
                          </th>
                        ))}
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">Total</th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">%</th>
                        <th className="py-2.5 px-3 text-center whitespace-nowrap">Grade</th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">GPA</th>
                        <th className="py-2.5 px-4 text-center whitespace-nowrap">Result</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E5E0] dark:divide-[#27312C] text-xs">
                      {[...singleComputed.results]
                        .sort((a, b) => (a.rank ?? 9999) - (b.rank ?? 9999))
                        .map((r) => (
                          <tr key={r.student.id} className="hover:bg-[#F7F7F5]/60 dark:hover:bg-[#1F2925]/50">
                            <td className="py-2.5 px-4 text-center font-mono font-semibold tabular-nums">
                              {r.rank !== null ? `#${r.rank}` : '—'}
                            </td>
                            <td className="py-2.5 px-4 font-mono tabular-nums text-[#5C6660] dark:text-[#9AA69F]">
                              {r.student.rollNumber}
                            </td>
                            <td className="py-2.5 px-4 font-medium text-[#1C2421] dark:text-[#EDF1EE] whitespace-nowrap">
                              {r.student.name}
                            </td>
                            {r.subjects.map((s) => (
                              <td
                                key={s.subjectId}
                                className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                                  s.absent
                                    ? 'text-[#B9382C] font-semibold'
                                    : s.passed === false
                                      ? 'text-[#B9382C]'
                                      : 'text-[#1C2421] dark:text-[#EDF1EE]'
                                }`}
                              >
                                {s.absent ? 'AB' : s.obtained !== null ? s.obtained : '—'}
                              </td>
                            ))}
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium">
                              {r.hasAnyMarks ? `${r.totalObtained}/${r.totalMax}` : '—'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                              {r.hasAnyMarks ? `${r.percentage}%` : '—'}
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono font-semibold">
                              {r.grade}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                              {r.hasAnyMarks ? r.gpa.toFixed(2) : '—'}
                            </td>
                            <td
                              className={`py-2.5 px-4 text-center font-medium whitespace-nowrap ${
                                !r.hasAnyMarks
                                  ? 'text-[#5C6660] dark:text-[#9AA69F]'
                                  : r.passed
                                    ? 'text-[#1E7A4C] dark:text-[#5FA684]'
                                    : 'text-[#B9382C]'
                              }`}
                            >
                              {!r.hasAnyMarks ? 'Pending' : r.passed ? 'Pass' : 'Fail'}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Subject-wise Statistics */}
              <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E4E5E0] dark:border-[#27312C]">
                  <h2 className="font-display text-sm font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
                    Subject-wise statistics
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E4E5E0] dark:border-[#27312C] bg-[#F7F7F5] dark:bg-[#111614]/60 text-xs font-medium text-[#5C6660] dark:text-[#9AA69F]">
                        <th className="py-2.5 px-4">Subject</th>
                        <th className="py-2.5 px-4 text-right">Max</th>
                        <th className="py-2.5 px-4 text-right">Appeared</th>
                        <th className="py-2.5 px-4 text-right">Absent</th>
                        <th className="py-2.5 px-4 text-right">Average</th>
                        <th className="py-2.5 px-4 text-right">Highest</th>
                        <th className="py-2.5 px-4 text-right">Lowest</th>
                        <th className="py-2.5 px-4 text-right">Pass %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E5E0] dark:divide-[#27312C] text-xs">
                      {singleComputed.subjectStats.map((st) => (
                        <tr key={st.subjectId}>
                          <td className="py-2.5 px-4 font-medium text-[#1C2421] dark:text-[#EDF1EE]">
                            {st.subjectName}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#5C6660] dark:text-[#9AA69F]">
                            {st.maxMarks}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">{st.appearedCount}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#5C6660] dark:text-[#9AA69F]">
                            {st.absentCount}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium">
                            {st.appearedCount > 0 ? st.average : '—'}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#1E7A4C] dark:text-[#5FA684]">
                            {st.appearedCount > 0 ? st.highest : '—'}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#B9382C]">
                            {st.appearedCount > 0 ? st.lowest : '—'}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">
                            {st.appearedCount > 0 ? `${st.passPercentage}%` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {mode === 'yearly' && (
            <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E4E5E0] dark:border-[#27312C] flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
                  Weighted final yearly results — {activeClass.name}
                </h2>
                <span className="text-xs text-[#5C6660] dark:text-[#9AA69F]">
                  {classExams.map((e) => `${e.title} (${e.weightPercentage}%)`).join(' · ')}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4E5E0] dark:border-[#27312C] bg-[#F7F7F5] dark:bg-[#111614]/60 text-xs font-medium text-[#5C6660] dark:text-[#9AA69F]">
                      <th className="py-2.5 px-4 text-center whitespace-nowrap">Rank</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Roll</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Student</th>
                      {classExams.map((ex) => (
                        <th key={ex.id} className="py-2.5 px-3 text-right whitespace-nowrap">
                          {ex.title} ({ex.weightPercentage}%)
                        </th>
                      ))}
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Final %</th>
                      <th className="py-2.5 px-3 text-center whitespace-nowrap">Grade</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">GPA</th>
                      <th className="py-2.5 px-4 text-center whitespace-nowrap">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E5E0] dark:divide-[#27312C] text-xs">
                    {[...yearlyComputed.results]
                      .sort((a, b) => (a.rank ?? 9999) - (b.rank ?? 9999))
                      .map((r) => (
                        <tr key={r.student.id} className="hover:bg-[#F7F7F5]/60 dark:hover:bg-[#1F2925]/50">
                          <td className="py-2.5 px-4 text-center font-mono font-semibold tabular-nums">
                            {r.rank !== null ? `#${r.rank}` : '—'}
                          </td>
                          <td className="py-2.5 px-4 font-mono tabular-nums text-[#5C6660] dark:text-[#9AA69F]">
                            {r.student.rollNumber}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-[#1C2421] dark:text-[#EDF1EE] whitespace-nowrap">
                            {r.student.name}
                          </td>
                          {r.examBreakdown.map((eb) => (
                            <td
                              key={eb.examId}
                              className="py-2.5 px-3 text-right font-mono tabular-nums text-[#5C6660] dark:text-[#9AA69F]"
                            >
                              {eb.percentage !== null ? `${eb.percentage}%` : '—'}
                            </td>
                          ))}
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
                            {r.hasAnyData ? `${r.finalPercentage}%` : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-semibold">{r.grade}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {r.hasAnyData ? r.gpa.toFixed(2) : '—'}
                          </td>
                          <td
                            className={`py-2.5 px-4 text-center font-medium whitespace-nowrap ${
                              !r.hasAnyData
                                ? 'text-[#5C6660] dark:text-[#9AA69F]'
                                : r.passed
                                  ? 'text-[#1E7A4C] dark:text-[#5FA684]'
                                  : 'text-[#B9382C]'
                            }`}
                          >
                            {!r.hasAnyData ? 'Pending' : r.passed ? 'Pass' : 'Fail'}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
