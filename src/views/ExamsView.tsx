import React, { useMemo, useState } from 'react';
import { Calendar, ClipboardCheck, Edit3, Plus, Trash2, X } from 'lucide-react';
import { useTeacherDesk } from '../context/TeacherDeskContext';
import { useToast } from '../components/Toast';
import { ConfirmModal } from '../components/ConfirmModal';
import { getFriendlyErrorMessage } from '../lib/firebase';
import {
  createSafeId,
  type AppRoute,
  type Exam,
  type ExamSubject,
} from '../types';

interface ExamsViewProps {
  onNavigate: (route: AppRoute) => void;
}

export function ExamsView({ onNavigate }: ExamsViewProps) {
  const {
    classes,
    exams,
    activeClassId,
    setActiveClassId,
    setActiveExamId,
    saveExam,
    deleteExam,
  } = useTeacherDesk();
  const { showToast } = useToast();

  const activeClass = classes.find((c) => c.id === activeClassId) || classes[0];
  const classExams = useMemo(
    () => (activeClass ? exams.filter((e) => e.classId === activeClass.id) : []),
    [activeClass, exams]
  );

  const totalWeight = useMemo(
    () =>
      Math.round(
        classExams.reduce((sum, e) => sum + (Number(e.weightPercentage) || 0), 0) * 100
      ) / 100,
    [classExams]
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Exam | null>(null);
  const [deleting, setDeleting] = useState<Exam | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [title, setTitle] = useState('');
  const [term, setTerm] = useState('');
  const [date, setDate] = useState('');
  const [weightPercentage, setWeightPercentage] = useState('20');
  const [subjects, setSubjects] = useState<ExamSubject[]>([]);
  const [newSubName, setNewSubName] = useState('');
  const [newSubMax, setNewSubMax] = useState('100');

  const openCreate = () => {
    if (!activeClass) return;
    setEditing(null);
    setTitle('');
    setTerm('Term 1');
    setDate(new Date().toISOString().slice(0, 10));
    const suggestedWeight = Math.max(0, Math.min(100, Math.round(100 - totalWeight)));
    setWeightPercentage(String(suggestedWeight || 20));
    setSubjects(
      activeClass.subjects.map((s) => ({
        id: s.id,
        name: s.name,
        maxMarks: s.maxMarks,
      }))
    );
    setNewSubName('');
    setNewSubMax('100');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (ex: Exam) => {
    setEditing(ex);
    setTitle(ex.title);
    setTerm(ex.term || '');
    setDate(ex.date || '');
    setWeightPercentage(String(ex.weightPercentage));
    setSubjects(ex.subjects.map((s) => ({ ...s })));
    setNewSubName('');
    setNewSubMax('100');
    setError('');
    setModalOpen(true);
  };

  const addSubject = () => {
    const trimmed = newSubName.trim();
    if (!trimmed) return;
    if (subjects.length >= 30) {
      setError('An exam can include up to 30 subjects.');
      return;
    }
    const maxNum = Number(newSubMax);
    if (!Number.isFinite(maxNum) || maxNum <= 0 || maxNum > 1000) {
      setError('Max marks must be between 1 and 1000.');
      return;
    }
    setError('');
    setSubjects((prev) => [
      ...prev,
      { id: createSafeId('sub'), name: trimmed.slice(0, 80), maxMarks: Math.round(maxNum) },
    ]);
    setNewSubName('');
    setNewSubMax('100');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass) return;
    setError('');
    if (!title.trim()) {
      setError('Please enter an exam title (for example, Midterm Exam).');
      return;
    }
    const wt = Number(weightPercentage);
    if (!Number.isFinite(wt) || wt < 0 || wt > 100) {
      setError('Weight percentage must be between 0 and 100.');
      return;
    }
    if (subjects.length === 0) {
      setError('Include at least one subject in this exam.');
      return;
    }
    if (subjects.some((s) => !s.name.trim() || s.maxMarks <= 0)) {
      setError('Every subject needs a name and max marks greater than 0.');
      return;
    }

    setBusy(true);
    try {
      const saved = await saveExam(
        {
          classId: activeClass.id,
          title: title.trim(),
          term: term.trim(),
          date,
          weightPercentage: wt,
          subjects,
        },
        editing?.id
      );
      setActiveExamId(saved.id);
      setModalOpen(false);
      showToast(editing ? `Updated ${saved.title}.` : `Created ${saved.title}.`);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteExam(deleting.id);
      showToast(`Deleted ${deleting.title}.`);
      setDeleting(null);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#1C2421] dark:text-[#EDF1EE]">
            Exams
          </h1>
          <p className="mt-1 text-sm text-[#5C6660] dark:text-[#9AA69F]">
            Schedule tests, configure max marks per subject, and assign weightage for yearly results.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {classes.length > 0 && (
            <>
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
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2F664D] px-4 py-2 text-sm font-medium text-white hover:bg-[#25523D] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                New exam
              </button>
            </>
          )}
        </div>
      </div>

      {classes.length === 0 ? (
        <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-12 text-center">
          <p className="font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
            Create a class before scheduling exams
          </p>
          <p className="mt-1.5 text-sm text-[#5C6660] dark:text-[#9AA69F]">
            Add a class section and its subjects first so exams can pull them in automatically.
          </p>
        </div>
      ) : classExams.length === 0 ? (
        <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-12 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[#EBF2EE] dark:bg-[#22332B] text-[#2F664D] dark:text-[#5FA684]">
            <Calendar className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
            No exams for {activeClass?.name} yet
          </h2>
          <p className="mt-1.5 text-sm text-[#5C6660] dark:text-[#9AA69F] max-w-sm mx-auto">
            Create exams like Unit Test 1 (20%), Midterm (30%), and Final (50%) to compute a weighted yearly result.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#2F664D] px-4 py-2 text-sm font-medium text-white hover:bg-[#25523D] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Create first exam
          </button>
        </div>
      ) : (
        <>
          <div className="rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="text-[#5C6660] dark:text-[#9AA69F]">
              Total configured exam weightage for{' '}
              <strong className="text-[#1C2421] dark:text-[#EDF1EE]">{activeClass?.name}</strong>
            </span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                Math.abs(totalWeight - 100) < 0.01
                  ? 'text-[#1E7A4C] dark:text-[#5FA684]'
                  : 'text-[#B86B11]'
              }`}
            >
              {totalWeight}% {Math.abs(totalWeight - 100) < 0.01 ? '· Balanced' : '· Recommended: 100%'}
            </span>
          </div>

          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
            {classExams.map((ex) => {
              const totalMax = ex.subjects.reduce((s, sub) => s + (Number(sub.maxMarks) || 0), 0);
              return (
                <div
                  key={ex.id}
                  className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-5 flex flex-col"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE] truncate">
                        {ex.title}
                      </h2>
                      <p className="mt-1 text-xs text-[#5C6660] dark:text-[#9AA69F]">
                        {[ex.term, ex.date].filter(Boolean).join(' · ') || 'No date set'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(ex)}
                        aria-label={`Edit ${ex.title}`}
                        className="rounded-md p-1.5 text-[#5C6660] hover:bg-[#F0F1ED] hover:text-[#1C2421] dark:text-[#9AA69F] dark:hover:bg-[#222C28] dark:hover:text-[#EDF1EE] cursor-pointer"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(ex)}
                        aria-label={`Delete ${ex.title}`}
                        className="rounded-md p-1.5 text-[#5C6660] hover:bg-[#FDF2F1] hover:text-[#B9382C] dark:text-[#9AA69F] dark:hover:bg-[#2E1816] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t border-[#E4E5E0] dark:border-[#27312C] grid grid-cols-3 gap-3 text-xs">
                    <div>
                      <p className="text-[#5C6660] dark:text-[#9AA69F]">Subjects</p>
                      <p className="mt-0.5 font-mono font-semibold tabular-nums text-[#1C2421] dark:text-[#EDF1EE]">
                        {ex.subjects.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#5C6660] dark:text-[#9AA69F]">Max total</p>
                      <p className="mt-0.5 font-mono font-semibold tabular-nums text-[#1C2421] dark:text-[#EDF1EE]">
                        {totalMax}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#5C6660] dark:text-[#9AA69F]">Weight</p>
                      <p className="mt-0.5 font-mono font-semibold tabular-nums text-[#1C2421] dark:text-[#EDF1EE]">
                        {ex.weightPercentage}%
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-[#E4E5E0] dark:border-[#27312C] flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveExamId(ex.id);
                        onNavigate('results');
                      }}
                      className="text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] hover:text-[#1C2421] dark:hover:text-[#EDF1EE] cursor-pointer"
                    >
                      View results
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveExamId(ex.id);
                        onNavigate('marks');
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2F664D] dark:text-[#5FA684] hover:underline cursor-pointer"
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" />
                      Enter marks
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Exam Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-xl rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] overflow-hidden my-auto"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E5E0] dark:border-[#27312C]">
              <h2 className="font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
                {editing ? 'Edit exam' : `New exam — ${activeClass?.name}`}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="text-[#5C6660] hover:text-[#1C2421] dark:text-[#9AA69F] dark:hover:text-[#EDF1EE] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#EBC6C2] dark:border-[#5C2A25] bg-[#FDF2F1] dark:bg-[#2E1816] px-3.5 py-2 text-xs text-[#9E2E24] dark:text-[#F4ACA6]"
                >
                  {error}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
                    Exam title *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Unit Test 1, Midterm, Final Exam"
                    maxLength={120}
                    className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
                    Term / Category
                  </label>
                  <input
                    type="text"
                    value={term}
                    onChange={(e) => setTerm(e.target.value)}
                    placeholder="e.g., Term 1"
                    maxLength={60}
                    className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
                    Exam date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
                    Yearly result weightage (%) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={weightPercentage}
                    onChange={(e) => setWeightPercentage(e.target.value)}
                    className="w-32 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm font-mono tabular-nums text-[#1C2421] dark:text-[#EDF1EE]"
                  />
                  <p className="mt-1 text-xs text-[#5C6660] dark:text-[#9AA69F]">
                    Used when computing the weighted final yearly result (for example: Unit Test 20%, Midterm 30%, Final 50%).
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E4E5E0] dark:border-[#27312C]">
                <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-2">
                  Subjects & max marks ({subjects.length})
                </label>
                <div className="space-y-2 mb-3">
                  {subjects.map((sub, idx) => (
                    <div key={sub.id} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={sub.name}
                        onChange={(e) =>
                          setSubjects((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, name: e.target.value.slice(0, 80) } : item
                            )
                          )
                        }
                        className="flex-1 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-1.5 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                      />
                      <input
                        type="number"
                        min={1}
                        max={1000}
                        value={sub.maxMarks}
                        onChange={(e) =>
                          setSubjects((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, maxMarks: Math.max(1, Number(e.target.value) || 1) }
                                : item
                            )
                          )
                        }
                        className="w-24 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-2.5 py-1.5 text-sm font-mono tabular-nums text-right text-[#1C2421] dark:text-[#EDF1EE]"
                      />
                      <button
                        type="button"
                        onClick={() => setSubjects((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Remove ${sub.name}`}
                        className="p-1.5 text-[#5C6660] hover:text-[#B9382C] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-dashed border-[#E4E5E0] dark:border-[#27312C]">
                  <input
                    type="text"
                    value={newSubName}
                    onChange={(e) => setNewSubName(e.target.value)}
                    placeholder="Add subject"
                    className="flex-1 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-[#F7F7F5] dark:bg-[#111614] px-3 py-1.5 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                  />
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={newSubMax}
                    onChange={(e) => setNewSubMax(e.target.value)}
                    placeholder="Max"
                    className="w-24 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-[#F7F7F5] dark:bg-[#111614] px-2.5 py-1.5 text-sm font-mono tabular-nums text-right text-[#1C2421] dark:text-[#EDF1EE]"
                  />
                  <button
                    type="button"
                    onClick={addSubject}
                    className="rounded-lg border border-[#E4E5E0] dark:border-[#27312C] px-3 py-1.5 text-xs font-medium text-[#1C2421] dark:text-[#EDF1EE] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28] cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-[#E4E5E0] dark:border-[#27312C] bg-[#F7F7F5]/60 dark:bg-[#111614]/40">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-[#E4E5E0] dark:border-[#27312C] px-4 py-2 text-sm font-medium text-[#1C2421] dark:text-[#EDF1EE] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#2F664D] px-4 py-2 text-sm font-medium text-white hover:bg-[#25523D] cursor-pointer disabled:opacity-60"
              >
                {busy ? 'Saving…' : editing ? 'Save exam' : 'Create exam'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleting)}
        title={`Delete ${deleting?.title}?`}
        description="This permanently removes this exam and all marks entered for it."
        confirmLabel="Delete exam"
        danger
        busy={busy}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
