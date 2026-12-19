import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Plus,
  Users,
} from 'lucide-react';
import { useMemo } from 'react';
import { useTeacherDesk } from '../context/TeacherDeskContext';
import { computeExamResults } from '../lib/calculations';
import type { AppRoute } from '../types';

interface OverviewViewProps {
  onNavigate: (route: AppRoute) => void;
}

export function OverviewView({ onNavigate }: OverviewViewProps) {
  const {
    profile,
    classes,
    students,
    exams,
    marksByKey,
    gradingSettings,
    activeClassId,
    activeExamId,
  } = useTeacherDesk();

  const activeClass = classes.find((c) => c.id === activeClassId) || classes[0];
  const classStudents = useMemo(
    () => (activeClass ? students.filter((s) => s.classId === activeClass.id) : []),
    [activeClass, students]
  );
  const classExams = useMemo(
    () => (activeClass ? exams.filter((e) => e.classId === activeClass.id) : []),
    [activeClass, exams]
  );
  const focusExam =
    classExams.find((e) => e.id === activeExamId) || classExams[classExams.length - 1];

  const examSnapshot = useMemo(() => {
    if (!focusExam || classStudents.length === 0) return null;
    return computeExamResults(focusExam, classStudents, marksByKey, gradingSettings);
  }, [focusExam, classStudents, marksByKey, gradingSettings]);

  const upcomingExams = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return exams
      .filter((e) => e.date && e.date >= today)
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
      .slice(0, 4);
  }, [exams]);

  const needsSetup = !profile?.schoolName?.trim();
  const setupSteps = [
    {
      done: Boolean(profile?.schoolName?.trim()),
      title: 'Complete school profile',
      desc: 'Add your school name, academic year, principal name, and logo for report cards.',
      action: () => onNavigate('settings'),
      cta: 'Open settings',
    },
    {
      done: classes.length > 0,
      title: 'Create your first class and subjects',
      desc: 'Set up sections like Grade 8 - A and list the subjects taught.',
      action: () => onNavigate('classes'),
      cta: 'Add class',
    },
    {
      done: students.length > 0,
      title: 'Add or import students',
      desc: 'Enter students individually or upload a CSV or Excel roster.',
      action: () => onNavigate('students'),
      cta: 'Manage students',
    },
    {
      done: exams.length > 0,
      title: 'Schedule an exam and enter marks',
      desc: 'Define subject max marks and weightage, then record scores in the grid.',
      action: () => onNavigate('exams'),
      cta: 'Create exam',
    },
  ];

  const completedSteps = setupSteps.filter((s) => s.done).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1C2421] dark:text-[#EDF1EE]">
            Welcome, {profile?.displayName?.split(' ')[0] || 'Teacher'}
          </h1>
          <p className="mt-1 text-sm text-[#5C6660] dark:text-[#9AA69F]">
            {profile?.schoolName
              ? `${profile.schoolName} · Academic Year ${profile.academicYear}`
              : 'Set up your school details in Settings to personalize report cards.'}
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate(classes.length === 0 ? 'classes' : 'marks')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2F664D] px-4 py-2 text-sm font-medium text-white hover:bg-[#25523D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {classes.length === 0 ? (
              <>
                <Plus className="h-4 w-4" />
                Create class
              </>
            ) : (
              <>
                <ClipboardCheck className="h-4 w-4" />
                Enter marks
              </>
            )}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-5">
          <p className="text-xs font-medium text-[#5C6660] dark:text-[#9AA69F]">Total students</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#1C2421] dark:text-[#EDF1EE]">
            {students.length}
          </p>
          <p className="mt-1 text-xs text-[#5C6660] dark:text-[#9AA69F]">
            {classes.length} {classes.length === 1 ? 'class section' : 'class sections'}
          </p>
        </div>
        <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-5">
          <p className="text-xs font-medium text-[#5C6660] dark:text-[#9AA69F]">Classes & sections</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#1C2421] dark:text-[#EDF1EE]">
            {classes.length}
          </p>
          <p className="mt-1 text-xs text-[#5C6660] dark:text-[#9AA69F]">
            {classes.reduce((acc, c) => acc + c.subjects.length, 0)} subjects configured
          </p>
        </div>
        <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-5">
          <p className="text-xs font-medium text-[#5C6660] dark:text-[#9AA69F]">Exams created</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#1C2421] dark:text-[#EDF1EE]">
            {exams.length}
          </p>
          <p className="mt-1 text-xs text-[#5C6660] dark:text-[#9AA69F]">
            {upcomingExams.length} upcoming
          </p>
        </div>
        <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-5">
          <p className="text-xs font-medium text-[#5C6660] dark:text-[#9AA69F]">
            {activeClass ? `${activeClass.name} average` : 'Class average'}
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#1C2421] dark:text-[#EDF1EE]">
            {examSnapshot && examSnapshot.results.some((r) => r.hasAnyMarks)
              ? `${examSnapshot.classAverage}%`
              : '—'}
          </p>
          <p className="mt-1 text-xs text-[#5C6660] dark:text-[#9AA69F] truncate">
            {focusExam ? focusExam.title : 'No exam selected'}
          </p>
        </div>
      </div>

      {/* Onboarding checklist when setup is incomplete */}
      {(completedSteps < setupSteps.length || needsSetup) && (
        <section className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E4E5E0] dark:border-[#27312C]">
            <div>
              <h2 className="font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
                Getting started
              </h2>
              <p className="mt-0.5 text-xs text-[#5C6660] dark:text-[#9AA69F]">
                {completedSteps} of {setupSteps.length} steps complete
              </p>
            </div>
          </div>
          <div className="divide-y divide-[#E4E5E0] dark:divide-[#27312C]">
            {setupSteps.map((step, idx) => (
              <div
                key={idx}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-mono font-medium ${
                      step.done
                        ? 'bg-[#EBF2EE] dark:bg-[#22332B] text-[#1E7A4C] dark:text-[#5FA684]'
                        : 'bg-[#F0F1ED] dark:bg-[#222C28] text-[#5C6660] dark:text-[#9AA69F]'
                    }`}
                  >
                    {step.done ? '✓' : idx + 1}
                  </span>
                  <div>
                    <p
                      className={`text-sm font-medium ${
                        step.done
                          ? 'text-[#5C6660] dark:text-[#9AA69F] line-through'
                          : 'text-[#1C2421] dark:text-[#EDF1EE]'
                      }`}
                    >
                      {step.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#5C6660] dark:text-[#9AA69F]">{step.desc}</p>
                  </div>
                </div>
                {!step.done && (
                  <button
                    type="button"
                    onClick={step.action}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2F664D] dark:text-[#5FA684] hover:underline whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                  >
                    {step.cta}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick Workspace Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            route: 'classes' as AppRoute,
            icon: BookOpen,
            title: 'Classes & subjects',
            meta: `${classes.length} active`,
            desc: 'Organize sections and assign subject max marks.',
          },
          {
            route: 'students' as AppRoute,
            icon: Users,
            title: 'Student roster',
            meta: `${students.length} enrolled`,
            desc: 'Profiles, guardian details, remarks, and CSV import.',
          },
          {
            route: 'results' as AppRoute,
            icon: GraduationCap,
            title: 'Results & rankings',
            meta: examSnapshot ? `${examSnapshot.passRate}% pass rate` : 'Auto-calculated',
            desc: 'Subject statistics, GPA, and weighted yearly totals.',
          },
          {
            route: 'report-cards' as AppRoute,
            icon: FileText,
            title: 'Report cards',
            meta: 'PDF & print',
            desc: 'Formal framed marksheets for one student or full class.',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => onNavigate(item.route)}
              className="group text-left rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-5 hover:border-[#2F664D]/50 dark:hover:border-[#5FA684]/50 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-[#2F664D] dark:text-[#5FA684]">
                <Icon className="h-5 w-5" />
                <ArrowRight className="h-4 w-4 opacity-50 group-hover:translate-x-0.5 group-hover:opacity-100 transition-transform" />
              </div>
              <p className="mt-4 font-display text-sm font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
                {item.title}
              </p>
              <p className="mt-0.5 text-xs text-[#5C6660] dark:text-[#9AA69F]">{item.meta}</p>
              <p className="mt-2 text-xs leading-relaxed text-[#5C6660] dark:text-[#9AA69F]">
                {item.desc}
              </p>
            </button>
          );
        })}
      </div>

      {/* Upcoming exams list if any */}
      {upcomingExams.length > 0 && (
        <section className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E4E5E0] dark:border-[#27312C] flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
              Upcoming exams
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('exams')}
              className="text-xs font-medium text-[#2F664D] dark:text-[#5FA684] hover:underline cursor-pointer"
            >
              View all exams
            </button>
          </div>
          <div className="divide-y divide-[#E4E5E0] dark:divide-[#27312C]">
            {upcomingExams.map((exam) => {
              const cls = classes.find((c) => c.id === exam.classId);
              return (
                <div
                  key={exam.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm"
                >
                  <div>
                    <p className="font-medium text-[#1C2421] dark:text-[#EDF1EE]">{exam.title}</p>
                    <p className="text-xs text-[#5C6660] dark:text-[#9AA69F]">
                      {cls?.name || 'Class'} · {exam.subjects.length} subjects · {exam.weightPercentage}% weight
                    </p>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-[#5C6660] dark:text-[#9AA69F] shrink-0">
                    {exam.date}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
