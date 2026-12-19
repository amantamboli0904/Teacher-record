import React, { useState } from 'react';
import { BookOpen, Edit3, Plus, Trash2, X } from 'lucide-react';
import { useTeacherDesk } from '../context/TeacherDeskContext';
import { useToast } from '../components/Toast';
import { ConfirmModal } from '../components/ConfirmModal';
import { getFriendlyErrorMessage } from '../lib/firebase';
import {
  createSafeId,
  type ClassSection,
  type SubjectDefinition,
} from '../types';

export function ClassesView() {
  const {
    classes,
    students,
    exams,
    profile,
    activeClassId,
    setActiveClassId,
    saveClass,
    deleteClass,
  } = useTeacherDesk();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClassSection | null>(null);
  const [deleting, setDeleting] = useState<ClassSection | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Form state
  const [name, setName] = useState('');
  const [section, setSection] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [room, setRoom] = useState('');
  const [subjects, setSubjects] = useState<SubjectDefinition[]>([]);
  const [newSubName, setNewSubName] = useState('');
  const [newSubCode, setNewSubCode] = useState('');
  const [newSubMax, setNewSubMax] = useState('100');

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSection('');
    setAcademicYear(profile?.academicYear || '');
    setRoom('');
    setSubjects([
      { id: createSafeId('sub'), name: 'Mathematics', code: 'MATH', maxMarks: 100 },
      { id: createSafeId('sub'), name: 'Science', code: 'SCI', maxMarks: 100 },
      { id: createSafeId('sub'), name: 'English', code: 'ENG', maxMarks: 100 },
    ]);
    setNewSubName('');
    setNewSubCode('');
    setNewSubMax('100');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (cls: ClassSection) => {
    setEditing(cls);
    setName(cls.name);
    setSection(cls.section || '');
    setAcademicYear(cls.academicYear || profile?.academicYear || '');
    setRoom(cls.room || '');
    setSubjects(cls.subjects.map((s) => ({ ...s })));
    setNewSubName('');
    setNewSubCode('');
    setNewSubMax('100');
    setError('');
    setModalOpen(true);
  };

  const addSubjectRow = () => {
    const trimmed = newSubName.trim();
    if (!trimmed) {
      setError('Enter a subject name before adding.');
      return;
    }
    if (subjects.length >= 30) {
      setError('A class can have up to 30 subjects.');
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
      {
        id: createSafeId('sub'),
        name: trimmed.slice(0, 80),
        code: (newSubCode.trim() || trimmed.slice(0, 4).toUpperCase()).slice(0, 16),
        maxMarks: Math.round(maxNum),
      },
    ]);
    setNewSubName('');
    setNewSubCode('');
    setNewSubMax('100');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Please enter a class name (for example, Grade 8 - A).');
      return;
    }
    if (subjects.length === 0) {
      setError('Add at least one subject for this class.');
      return;
    }
    setBusy(true);
    try {
      const saved = await saveClass(
        {
          name: name.trim(),
          section: section.trim(),
          academicYear: academicYear.trim(),
          room: room.trim(),
          subjects,
        },
        editing?.id
      );
      setActiveClassId(saved.id);
      setModalOpen(false);
      showToast(editing ? `Updated ${saved.name}.` : `Created ${saved.name}.`);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteClass(deleting.id);
      showToast(`Removed ${deleting.name} and its linked records.`);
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
            Classes & Subjects
          </h1>
          <p className="mt-1 text-sm text-[#5C6660] dark:text-[#9AA69F]">
            Organize each class section and define the subjects taught in it.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-[#2F664D] px-4 py-2 text-sm font-medium text-white hover:bg-[#25523D] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          New class
        </button>
      </div>

      {classes.length === 0 ? (
        <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-12 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[#EBF2EE] dark:bg-[#22332B] text-[#2F664D] dark:text-[#5FA684]">
            <BookOpen className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
            No classes created yet
          </h2>
          <p className="mt-1.5 text-sm text-[#5C6660] dark:text-[#9AA69F] max-w-sm mx-auto">
            Create your first class section—like Grade 8 - A—to start adding students, scheduling exams, and entering marks.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#2F664D] px-4 py-2 text-sm font-medium text-white hover:bg-[#25523D] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Create first class
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {classes.map((cls) => {
            const stuCount = students.filter((s) => s.classId === cls.id).length;
            const exCount = exams.filter((e) => e.classId === cls.id).length;
            const isActive = cls.id === activeClassId;
            return (
              <div
                key={cls.id}
                className={`rounded-xl border bg-white dark:bg-[#18201D] p-5 flex flex-col transition-colors ${
                  isActive
                    ? 'border-[#2F664D] dark:border-[#5FA684]'
                    : 'border-[#E4E5E0] dark:border-[#27312C]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <button
                      type="button"
                      onClick={() => setActiveClassId(cls.id)}
                      className="text-left font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE] hover:text-[#2F664D] dark:hover:text-[#5FA684] transition-colors cursor-pointer"
                    >
                      {cls.name}
                      {cls.section ? ` - ${cls.section}` : ''}
                    </button>
                    <p className="mt-1 text-xs text-[#5C6660] dark:text-[#9AA69F]">
                      {stuCount} {stuCount === 1 ? 'student' : 'students'} · {exCount}{' '}
                      {exCount === 1 ? 'exam' : 'exams'}
                      {cls.room ? ` · Room ${cls.room}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(cls)}
                      aria-label={`Edit ${cls.name}`}
                      className="rounded-md p-1.5 text-[#5C6660] hover:bg-[#F0F1ED] hover:text-[#1C2421] dark:text-[#9AA69F] dark:hover:bg-[#222C28] dark:hover:text-[#EDF1EE] cursor-pointer"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(cls)}
                      aria-label={`Delete ${cls.name}`}
                      className="rounded-md p-1.5 text-[#5C6660] hover:bg-[#FDF2F1] hover:text-[#B9382C] dark:text-[#9AA69F] dark:hover:bg-[#2E1816] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-[#E4E5E0] dark:border-[#27312C] flex-1">
                  <p className="text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-2">
                    Subjects ({cls.subjects.length})
                  </p>
                  <div className="divide-y divide-[#E4E5E0]/60 dark:divide-[#27312C]/70">
                    {cls.subjects.slice(0, 6).map((sub) => (
                      <div
                        key={sub.id}
                        className="py-1.5 flex items-center justify-between text-xs"
                      >
                        <span className="text-[#1C2421] dark:text-[#EDF1EE] truncate pr-2">
                          {sub.name}
                          {sub.code ? (
                            <span className="ml-1.5 text-[#5C6660] dark:text-[#9AA69F] font-mono">
                              {sub.code}
                            </span>
                          ) : null}
                        </span>
                        <span className="font-mono tabular-nums text-[#5C6660] dark:text-[#9AA69F] shrink-0">
                          /{sub.maxMarks}
                        </span>
                      </div>
                    ))}
                    {cls.subjects.length > 6 && (
                      <p className="pt-1.5 text-xs text-[#5C6660] dark:text-[#9AA69F]">
                        +{cls.subjects.length - 6} more subjects
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#E4E5E0] dark:border-[#27312C] flex items-center justify-between">
                  <span className="text-xs text-[#5C6660] dark:text-[#9AA69F]">
                    {cls.academicYear || profile?.academicYear || '—'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveClassId(cls.id)}
                    className={`text-xs font-medium cursor-pointer ${
                      isActive
                        ? 'text-[#2F664D] dark:text-[#5FA684]'
                        : 'text-[#5C6660] dark:text-[#9AA69F] hover:text-[#1C2421] dark:hover:text-[#EDF1EE]'
                    }`}
                  >
                    {isActive ? 'Active class' : 'Set active'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Class Create / Edit Modal */}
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
                {editing ? 'Edit class & subjects' : 'Create new class'}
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
                <div>
                  <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1.5">
                    Class name *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Grade 8"
                    maxLength={100}
                    className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE] focus:outline-none focus:ring-2 focus:ring-[#2F664D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1.5">
                    Section
                  </label>
                  <input
                    type="text"
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    placeholder="e.g., A"
                    maxLength={40}
                    className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE] focus:outline-none focus:ring-2 focus:ring-[#2F664D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1.5">
                    Academic year
                  </label>
                  <input
                    type="text"
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    placeholder="e.g., 2025-2026"
                    maxLength={32}
                    className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE] focus:outline-none focus:ring-2 focus:ring-[#2F664D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1.5">
                    Room number
                  </label>
                  <input
                    type="text"
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    placeholder="e.g., 204"
                    maxLength={40}
                    className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE] focus:outline-none focus:ring-2 focus:ring-[#2F664D]"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-[#E4E5E0] dark:border-[#27312C]">
                <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-2">
                  Subjects & default max marks ({subjects.length})
                </label>

                <div className="space-y-2 mb-3">
                  {subjects.map((sub, idx) => (
                    <div
                      key={sub.id}
                      className="flex items-center gap-2 text-sm"
                    >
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
                        aria-label="Subject name"
                        className="flex-1 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-1.5 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                      />
                      <input
                        type="text"
                        value={sub.code}
                        onChange={(e) =>
                          setSubjects((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, code: e.target.value.slice(0, 16) } : item
                            )
                          )
                        }
                        aria-label="Subject code"
                        placeholder="Code"
                        className="w-20 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-2.5 py-1.5 text-xs font-mono text-[#1C2421] dark:text-[#EDF1EE]"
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
                        aria-label="Max marks"
                        className="w-20 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-2.5 py-1.5 text-xs font-mono tabular-nums text-right text-[#1C2421] dark:text-[#EDF1EE]"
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

                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-2 border-t border-dashed border-[#E4E5E0] dark:border-[#27312C]">
                  <input
                    type="text"
                    value={newSubName}
                    onChange={(e) => setNewSubName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addSubjectRow();
                      }
                    }}
                    placeholder="Add subject (e.g., History)"
                    className="flex-1 min-w-[140px] rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-[#F7F7F5] dark:bg-[#111614] px-3 py-1.5 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                  />
                  <input
                    type="text"
                    value={newSubCode}
                    onChange={(e) => setNewSubCode(e.target.value)}
                    placeholder="Code"
                    className="w-20 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-[#F7F7F5] dark:bg-[#111614] px-2.5 py-1.5 text-xs font-mono text-[#1C2421] dark:text-[#EDF1EE]"
                  />
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={newSubMax}
                    onChange={(e) => setNewSubMax(e.target.value)}
                    placeholder="Max"
                    className="w-20 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-[#F7F7F5] dark:bg-[#111614] px-2.5 py-1.5 text-xs font-mono tabular-nums text-right text-[#1C2421] dark:text-[#EDF1EE]"
                  />
                  <button
                    type="button"
                    onClick={addSubjectRow}
                    className="rounded-lg border border-[#E4E5E0] dark:border-[#27312C] px-3 py-1.5 text-xs font-medium text-[#1C2421] dark:text-[#EDF1EE] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28] whitespace-nowrap cursor-pointer"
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
                className="rounded-lg border border-[#E4E5E0] dark:border-[#27312C] px-4 py-2 text-sm font-medium text-[#1C2421] dark:text-[#EDF1EE] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#2F664D] px-4 py-2 text-sm font-medium text-white hover:bg-[#25523D] transition-colors cursor-pointer disabled:opacity-60"
              >
                {busy ? 'Saving…' : editing ? 'Save changes' : 'Create class'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleting)}
        title={`Delete ${deleting?.name}?`}
        description="This permanently removes this class along with its enrolled students, exams, and entered marks. Download any report cards or spreadsheets first if needed."
        confirmLabel="Delete class"
        danger
        busy={busy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
