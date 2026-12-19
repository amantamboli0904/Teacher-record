import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Edit3,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useTeacherDesk } from '../context/TeacherDeskContext';
import { useToast } from '../components/Toast';
import { ConfirmModal } from '../components/ConfirmModal';
import { compressImageToDataUrl } from '../lib/imageUtils';
import { getFriendlyErrorMessage } from '../lib/firebase';
import {
  downloadStudentTemplate,
  exportStudentsRoster,
  parseStudentsFile,
  type ImportedStudentRow,
} from '../lib/spreadsheet';
import {
  VALIDATION_LIMITS,
  type GenderOption,
  type StudentRecord,
} from '../types';

export function StudentsView() {
  const {
    classes,
    students,
    activeClassId,
    setActiveClassId,
    saveStudent,
    deleteStudent,
    updateStudentRemarks,
    bulkImportStudents,
  } = useTeacherDesk();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState<string>(activeClassId || 'all');
  const [sortBy, setSortBy] = useState<'roll' | 'name'>('roll');

  // Student add/edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudentRecord | null>(null);
  const [deleting, setDeleting] = useState<StudentRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const [name, setName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [classId, setClassId] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<GenderOption>('');
  const [parentName, setParentName] = useState('');
  const [parentContact, setParentContact] = useState('');
  const [address, setAddress] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');

  // Remarks modal
  const [remarkStudent, setRemarkStudent] = useState<StudentRecord | null>(null);
  const [remBehavior, setRemBehavior] = useState('');
  const [remStrengths, setRemStrengths] = useState('');
  const [remImprovement, setRemImprovement] = useState('');
  const [remGeneral, setRemGeneral] = useState('');

  // Bulk import modal
  const [importOpen, setImportOpen] = useState(false);
  const [importClassId, setImportClassId] = useState('');
  const [importRows, setImportRows] = useState<ImportedStudentRow[]>([]);
  const [importSkipped, setImportSkipped] = useState(0);
  const [importError, setImportError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const visibleStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => {
        if (filterClass !== 'all' && s.classId !== filterClass) return false;
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.rollNumber.toLowerCase().includes(q) ||
          (s.parentName || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        return a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true });
      });
  }, [students, filterClass, search, sortBy]);

  const openCreate = () => {
    const targetCls = filterClass !== 'all' ? filterClass : activeClassId || classes[0]?.id || '';
    setEditing(null);
    setName('');
    setRollNumber('');
    setClassId(targetCls);
    setDob('');
    setGender('');
    setParentName('');
    setParentContact('');
    setAddress('');
    setPhotoDataUrl('');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (s: StudentRecord) => {
    setEditing(s);
    setName(s.name);
    setRollNumber(s.rollNumber);
    setClassId(s.classId);
    setDob(s.dob || '');
    setGender(s.gender || '');
    setParentName(s.parentName || '');
    setParentContact(s.parentContact || '');
    setAddress(s.address || '');
    setPhotoDataUrl(s.photoDataUrl || '');
    setFormError('');
    setModalOpen(true);
  };

  const openRemarks = (s: StudentRecord) => {
    setRemarkStudent(s);
    setRemBehavior(s.remarksBehavior || '');
    setRemStrengths(s.remarksStrengths || '');
    setRemImprovement(s.remarksImprovement || '');
    setRemGeneral(s.remarksGeneral || '');
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(
        file,
        240,
        VALIDATION_LIMITS.PHOTO_MAX_CHARS,
        0.78
      );
      setPhotoDataUrl(compressed);
      setFormError('');
    } catch (err) {
      setFormError(getFriendlyErrorMessage(err));
    }
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!classId) {
      setFormError('Please select a class for this student.');
      return;
    }
    if (!name.trim()) {
      setFormError('Please enter the student name.');
      return;
    }
    if (!rollNumber.trim()) {
      setFormError('Please enter a roll number.');
      return;
    }
    const duplicate = students.find(
      (s) =>
        s.classId === classId &&
        s.rollNumber.trim().toLowerCase() === rollNumber.trim().toLowerCase() &&
        s.id !== editing?.id
    );
    if (duplicate) {
      setFormError(`Roll number "${rollNumber.trim()}" already belongs to ${duplicate.name} in this class.`);
      return;
    }

    setBusy(true);
    try {
      await saveStudent(
        {
          classId,
          name: name.trim(),
          rollNumber: rollNumber.trim(),
          dob,
          gender,
          parentName: parentName.trim(),
          parentContact: parentContact.trim(),
          address: address.trim(),
          photoDataUrl,
          remarksBehavior: editing?.remarksBehavior || '',
          remarksStrengths: editing?.remarksStrengths || '',
          remarksImprovement: editing?.remarksImprovement || '',
          remarksGeneral: editing?.remarksGeneral || '',
        },
        editing?.id
      );
      setModalOpen(false);
      showToast(editing ? `Updated ${name.trim()}.` : `Added ${name.trim()}.`);
    } catch (err) {
      setFormError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRemarks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remarkStudent) return;
    setBusy(true);
    try {
      await updateStudentRemarks(remarkStudent.id, {
        remarksBehavior: remBehavior,
        remarksStrengths: remStrengths,
        remarksImprovement: remImprovement,
        remarksGeneral: remGeneral,
      });
      showToast(`Saved remarks for ${remarkStudent.name}.`);
      setRemarkStudent(null);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteStudent(deleting.id);
      showToast(`Deleted ${deleting.name}.`);
      setDeleting(null);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const openImport = () => {
    setImportClassId(filterClass !== 'all' ? filterClass : activeClassId || classes[0]?.id || '');
    setImportRows([]);
    setImportSkipped(0);
    setImportError('');
    setImportOpen(true);
  };

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    try {
      const parsed = await parseStudentsFile(file);
      setImportRows(parsed.rows);
      setImportSkipped(parsed.skipped);
    } catch (err) {
      setImportError(getFriendlyErrorMessage(err));
      setImportRows([]);
    }
    e.target.value = '';
  };

  const handleConfirmImport = async () => {
    if (!importClassId) {
      setImportError('Choose a target class before importing.');
      return;
    }
    if (importRows.length === 0) return;
    setBusy(true);
    try {
      const count = await bulkImportStudents(importClassId, importRows);
      setFilterClass(importClassId);
      setActiveClassId(importClassId);
      setImportOpen(false);
      showToast(`Imported ${count} students.`);
    } catch (err) {
      setImportError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const activeFilterName =
    filterClass === 'all'
      ? 'All Classes'
      : classes.find((c) => c.id === filterClass)?.name || 'Class';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#1C2421] dark:text-[#EDF1EE]">
            Students
          </h1>
          <p className="mt-1 text-sm text-[#5C6660] dark:text-[#9AA69F]">
            Manage student profiles, guardian contact info, remarks, and bulk imports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {classes.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => exportStudentsRoster(activeFilterName, visibleStudents)}
                disabled={visibleStudents.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] px-3.5 py-2 text-sm font-medium text-[#1C2421] dark:text-[#EDF1EE] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                Export
              </button>
              <button
                type="button"
                onClick={openImport}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] px-3.5 py-2 text-sm font-medium text-[#1C2421] dark:text-[#EDF1EE] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                Import CSV
              </button>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2F664D] px-4 py-2 text-sm font-medium text-white hover:bg-[#25523D] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add student
              </button>
            </>
          )}
        </div>
      </div>

      {classes.length === 0 ? (
        <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-12 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[#EBF2EE] dark:bg-[#22332B] text-[#2F664D] dark:text-[#5FA684]">
            <Users className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
            Create a class first
          </h2>
          <p className="mt-1.5 text-sm text-[#5C6660] dark:text-[#9AA69F] max-w-sm mx-auto">
            Students belong to a class section. Go to Classes & Subjects to create your first class.
          </p>
        </div>
      ) : (
        <>
          {/* Filter toolbar */}
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5C6660] dark:text-[#9AA69F]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, roll number, or parent…"
                className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] pl-9 pr-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE] focus:outline-none focus:ring-2 focus:ring-[#2F664D]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={filterClass}
                onChange={(e) => {
                  setFilterClass(e.target.value);
                  if (e.target.value !== 'all') setActiveClassId(e.target.value);
                }}
                aria-label="Filter by class"
                className="rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
              >
                <option value="all">All classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.section ? ` - ${c.section}` : ''}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'roll' | 'name')}
                aria-label="Sort students"
                className="rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
              >
                <option value="roll">Sort: Roll number</option>
                <option value="name">Sort: Name (A–Z)</option>
              </select>
            </div>
          </div>

          {/* Student Table */}
          {visibleStudents.length === 0 ? (
            <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-12 text-center">
              <h2 className="font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
                {search ? 'No students match your search' : 'No students in this class yet'}
              </h2>
              <p className="mt-1.5 text-sm text-[#5C6660] dark:text-[#9AA69F]">
                {search
                  ? 'Try clearing your search or switching the class filter.'
                  : 'Add students one by one or import them from a CSV or Excel file.'}
              </p>
              {!search && (
                <div className="mt-5 flex items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={openImport}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] px-4 py-2 text-sm font-medium text-[#1C2421] dark:text-[#EDF1EE] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28] cursor-pointer"
                  >
                    <Upload className="h-4 w-4" />
                    Import CSV/Excel
                  </button>
                  <button
                    type="button"
                    onClick={openCreate}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2F664D] px-4 py-2 text-sm font-medium text-white hover:bg-[#25523D] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    Add student
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4E5E0] dark:border-[#27312C] bg-[#F7F7F5] dark:bg-[#111614]/60 text-xs font-medium text-[#5C6660] dark:text-[#9AA69F]">
                      <th className="py-3 px-4 whitespace-nowrap">Roll</th>
                      <th className="py-3 px-4 whitespace-nowrap">Student</th>
                      <th className="py-3 px-4 whitespace-nowrap">Class</th>
                      <th className="py-3 px-4 whitespace-nowrap hidden md:table-cell">Guardian</th>
                      <th className="py-3 px-4 whitespace-nowrap hidden lg:table-cell">Contact</th>
                      <th className="py-3 px-4 whitespace-nowrap text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E5E0] dark:divide-[#27312C] text-sm">
                    {visibleStudents.map((s) => {
                      const cls = classes.find((c) => c.id === s.classId);
                      const hasNotes = Boolean(
                        s.remarksGeneral || s.remarksBehavior || s.remarksStrengths || s.remarksImprovement
                      );
                      return (
                        <tr
                          key={s.id}
                          className="hover:bg-[#F7F7F5]/70 dark:hover:bg-[#1F2925]/60 transition-colors"
                        >
                          <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-[#5C6660] dark:text-[#9AA69F] whitespace-nowrap">
                            {s.rollNumber}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="flex items-center gap-3">
                              {s.photoDataUrl ? (
                                <img
                                  src={s.photoDataUrl}
                                  alt={s.name}
                                  referrerPolicy="no-referrer"
                                  className="h-8 w-8 rounded-full object-cover shrink-0 border border-[#E4E5E0] dark:border-[#27312C]"
                                />
                              ) : (
                                <div className="h-8 w-8 rounded-full bg-[#EBF2EE] dark:bg-[#22332B] text-[#2F664D] dark:text-[#5FA684] flex items-center justify-center text-xs font-semibold shrink-0">
                                  {s.name.slice(0, 1).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="font-medium text-[#1C2421] dark:text-[#EDF1EE] truncate">
                                  {s.name}
                                </p>
                                <p className="text-xs text-[#5C6660] dark:text-[#9AA69F] truncate">
                                  {[s.gender, s.dob].filter(Boolean).join(' · ') || '—'}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-xs text-[#5C6660] dark:text-[#9AA69F] whitespace-nowrap">
                            {cls ? `${cls.name}${cls.section ? ` - ${cls.section}` : ''}` : '—'}
                          </td>
                          <td className="py-2.5 px-4 text-xs text-[#1C2421] dark:text-[#EDF1EE] hidden md:table-cell">
                            {s.parentName || '—'}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-[#5C6660] dark:text-[#9AA69F] hidden lg:table-cell whitespace-nowrap">
                            {s.parentContact || '—'}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openRemarks(s)}
                                title={hasNotes ? 'Edit remarks & notes' : 'Add remarks & notes'}
                                aria-label={`Remarks for ${s.name}`}
                                className={`rounded-md p-1.5 cursor-pointer transition-colors ${
                                  hasNotes
                                    ? 'text-[#2F664D] dark:text-[#5FA684] hover:bg-[#EBF2EE] dark:hover:bg-[#22332B]'
                                    : 'text-[#5C6660] dark:text-[#9AA69F] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28]'
                                }`}
                              >
                                <MessageSquare className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEdit(s)}
                                aria-label={`Edit ${s.name}`}
                                className="rounded-md p-1.5 text-[#5C6660] hover:bg-[#F0F1ED] hover:text-[#1C2421] dark:text-[#9AA69F] dark:hover:bg-[#222C28] dark:hover:text-[#EDF1EE] cursor-pointer"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleting(s)}
                                aria-label={`Delete ${s.name}`}
                                className="rounded-md p-1.5 text-[#5C6660] hover:bg-[#FDF2F1] hover:text-[#B9382C] dark:text-[#9AA69F] dark:hover:bg-[#2E1816] cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-2.5 border-t border-[#E4E5E0] dark:border-[#27312C] text-xs text-[#5C6660] dark:text-[#9AA69F]">
                Showing {visibleStudents.length} {visibleStudents.length === 1 ? 'student' : 'students'}
              </div>
            </div>
          )}
        </>
      )}

      {/* Add / Edit Student Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveStudent}
            className="w-full max-w-2xl rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] overflow-hidden my-auto"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E5E0] dark:border-[#27312C]">
              <h2 className="font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
                {editing ? 'Edit student profile' : 'Add student'}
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
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {formError && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#EBC6C2] dark:border-[#5C2A25] bg-[#FDF2F1] dark:bg-[#2E1816] px-3.5 py-2 text-xs text-[#9E2E24] dark:text-[#F4ACA6]"
                >
                  {formError}
                </div>
              )}

              <div className="flex items-center gap-4 pb-2">
                {photoDataUrl ? (
                  <img
                    src={photoDataUrl}
                    alt="Student preview"
                    className="h-14 w-14 rounded-full object-cover border border-[#E4E5E0] dark:border-[#27312C]"
                  />
                ) : (
                  <div className="h-14 w-14 rounded-full bg-[#F0F1ED] dark:bg-[#222C28] flex items-center justify-center text-xs text-[#5C6660] dark:text-[#9AA69F]">
                    Photo
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <label className="rounded-lg border border-[#E4E5E0] dark:border-[#27312C] px-3 py-1.5 text-xs font-medium text-[#1C2421] dark:text-[#EDF1EE] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28] cursor-pointer">
                    Upload photo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoChange}
                      className="sr-only"
                    />
                  </label>
                  {photoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setPhotoDataUrl('')}
                      className="text-xs text-[#5C6660] hover:text-[#B9382C] cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
                    Full name *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={VALIDATION_LIMITS.NAME_MAX}
                    placeholder="e.g., Maya Lin"
                    className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
                    Roll number *
                  </label>
                  <input
                    type="text"
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    maxLength={VALIDATION_LIMITS.ROLL_MAX}
                    placeholder="e.g., 01"
                    className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm font-mono text-[#1C2421] dark:text-[#EDF1EE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
                    Class / Section *
                  </label>
                  <select
                    value={classId}
                    onChange={(e) => setClassId(e.target.value)}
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
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
                      Date of birth
                    </label>
                    <input
                      type="date"
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-2.5 py-2 text-xs text-[#1C2421] dark:text-[#EDF1EE]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
                      Gender
                    </label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value as GenderOption)}
                      className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-2.5 py-2 text-xs text-[#1C2421] dark:text-[#EDF1EE]"
                    >
                      <option value="">Select</option>
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
                    Parent / Guardian name
                  </label>
                  <input
                    type="text"
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    maxLength={VALIDATION_LIMITS.NAME_MAX}
                    className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
                    Parent contact
                  </label>
                  <input
                    type="text"
                    value={parentContact}
                    onChange={(e) => setParentContact(e.target.value)}
                    maxLength={VALIDATION_LIMITS.CONTACT_MAX}
                    placeholder="Phone or email"
                    className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
                    Address
                  </label>
                  <textarea
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    maxLength={VALIDATION_LIMITS.ADDRESS_MAX}
                    className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                  />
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
                className="rounded-lg bg-[#2F664D] px-4 py-2 text-sm font-medium text-white hover:bg-[#25523D] cursor-pointer disabled:opacity-60"
              >
                {busy ? 'Saving…' : editing ? 'Save changes' : 'Add student'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Qualitative Remarks Modal */}
      {remarkStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveRemarks}
            className="w-full max-w-lg rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] overflow-hidden my-auto"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E5E0] dark:border-[#27312C]">
              <div>
                <h2 className="font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
                  Remarks & notes
                </h2>
                <p className="text-xs text-[#5C6660] dark:text-[#9AA69F]">
                  {remarkStudent.name} · Roll {remarkStudent.rollNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRemarkStudent(null)}
                aria-label="Close modal"
                className="text-[#5C6660] hover:text-[#1C2421] dark:text-[#9AA69F] dark:hover:text-[#EDF1EE] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
                  Behavior & conduct
                </label>
                <input
                  type="text"
                  value={remBehavior}
                  onChange={(e) => setRemBehavior(e.target.value)}
                  maxLength={VALIDATION_LIMITS.REMARK_MAX}
                  placeholder="e.g., Respectful, attentive during group discussions"
                  className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
                  Strengths
                </label>
                <textarea
                  rows={2}
                  value={remStrengths}
                  onChange={(e) => setRemStrengths(e.target.value)}
                  maxLength={VALIDATION_LIMITS.REMARK_MAX}
                  placeholder="e.g., Strong analytical thinking in science labs"
                  className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
                  Improvement areas
                </label>
                <textarea
                  rows={2}
                  value={remImprovement}
                  onChange={(e) => setRemImprovement(e.target.value)}
                  maxLength={VALIDATION_LIMITS.REMARK_MAX}
                  placeholder="e.g., Practice timed writing exercises before finals"
                  className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
                  Report card remark
                </label>
                <textarea
                  rows={2}
                  value={remGeneral}
                  onChange={(e) => setRemGeneral(e.target.value)}
                  maxLength={VALIDATION_LIMITS.GENERAL_REMARK_MAX}
                  placeholder="Summary remark printed directly on the student's report card"
                  className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-[#E4E5E0] dark:border-[#27312C] bg-[#F7F7F5]/60 dark:bg-[#111614]/40">
              <button
                type="button"
                onClick={() => setRemarkStudent(null)}
                className="rounded-lg border border-[#E4E5E0] dark:border-[#27312C] px-4 py-2 text-sm font-medium text-[#1C2421] dark:text-[#EDF1EE] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#2F664D] px-4 py-2 text-sm font-medium text-white hover:bg-[#25523D] cursor-pointer disabled:opacity-60"
              >
                {busy ? 'Saving…' : 'Save remarks'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bulk Import Modal */}
      {importOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] overflow-hidden my-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E5E0] dark:border-[#27312C]">
              <h2 className="font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
                Bulk import students
              </h2>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                aria-label="Close modal"
                className="text-[#5C6660] hover:text-[#1C2421] dark:text-[#9AA69F] dark:hover:text-[#EDF1EE] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1.5">
                    Import into class
                  </label>
                  <select
                    value={importClassId}
                    onChange={(e) => setImportClassId(e.target.value)}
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
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => downloadStudentTemplate('csv')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] px-3 py-2 text-xs font-medium text-[#1C2421] dark:text-[#EDF1EE] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    CSV template
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadStudentTemplate('xlsx')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] px-3 py-2 text-xs font-medium text-[#1C2421] dark:text-[#EDF1EE] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Excel template
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-dashed border-[#CBD0C9] dark:border-[#34403A] bg-[#F7F7F5] dark:bg-[#111614] p-6 text-center">
                <p className="text-sm font-medium text-[#1C2421] dark:text-[#EDF1EE]">
                  Select a CSV or Excel (.xlsx, .xls) file
                </p>
                <p className="mt-1 text-xs text-[#5C6660] dark:text-[#9AA69F]">
                  Required columns: Roll Number, Full Name. Optional: Date of Birth, Gender, Parent Name, Parent Contact, Address.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFilePicked}
                  className="sr-only"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#2F664D] px-4 py-2 text-sm font-medium text-white hover:bg-[#25523D] cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  Choose file
                </button>
              </div>

              {importError && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#EBC6C2] dark:border-[#5C2A25] bg-[#FDF2F1] dark:bg-[#2E1816] px-3.5 py-2 text-xs text-[#9E2E24] dark:text-[#F4ACA6]"
                >
                  {importError}
                </div>
              )}

              {importRows.length > 0 && (
                <div>
                  <p className="text-xs text-[#5C6660] dark:text-[#9AA69F] mb-2">
                    Ready to import <strong className="text-[#1C2421] dark:text-[#EDF1EE]">{importRows.length}</strong> students
                    {importSkipped > 0 ? ` (${importSkipped} incomplete rows skipped)` : ''}
                  </p>
                  <div className="rounded-lg border border-[#E4E5E0] dark:border-[#27312C] max-h-56 overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#F7F7F5] dark:bg-[#111614] border-b border-[#E4E5E0] dark:border-[#27312C] text-[#5C6660] dark:text-[#9AA69F]">
                        <tr>
                          <th className="py-2 px-3">Roll</th>
                          <th className="py-2 px-3">Name</th>
                          <th className="py-2 px-3">Parent</th>
                          <th className="py-2 px-3">Contact</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E5E0] dark:divide-[#27312C]">
                        {importRows.slice(0, 20).map((r, i) => (
                          <tr key={i}>
                            <td className="py-1.5 px-3 font-mono tabular-nums">{r.rollNumber}</td>
                            <td className="py-1.5 px-3">{r.name}</td>
                            <td className="py-1.5 px-3 text-[#5C6660] dark:text-[#9AA69F]">{r.parentName || '—'}</td>
                            <td className="py-1.5 px-3 font-mono text-[#5C6660] dark:text-[#9AA69F]">{r.parentContact || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
            <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-[#E4E5E0] dark:border-[#27312C] bg-[#F7F7F5]/60 dark:bg-[#111614]/40">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-lg border border-[#E4E5E0] dark:border-[#27312C] px-4 py-2 text-sm font-medium text-[#1C2421] dark:text-[#EDF1EE] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || importRows.length === 0}
                onClick={handleConfirmImport}
                className="rounded-lg bg-[#2F664D] px-4 py-2 text-sm font-medium text-white hover:bg-[#25523D] cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Importing…' : `Import ${importRows.length || ''} students`}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleting)}
        title={`Delete ${deleting?.name}?`}
        description="This permanently removes the student profile, remarks, and all entered marks across exams."
        confirmLabel="Delete student"
        danger
        busy={busy}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
