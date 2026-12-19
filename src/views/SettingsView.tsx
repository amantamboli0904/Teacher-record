import React, { useEffect, useState } from 'react';
import { Plus, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import { useTeacherDesk } from '../context/TeacherDeskContext';
import { useToast } from '../components/Toast';
import { compressImageToDataUrl } from '../lib/imageUtils';
import { getFriendlyErrorMessage } from '../lib/firebase';
import {
  createSafeId,
  DEFAULT_GRADE_TIERS,
  VALIDATION_LIMITS,
  type GradeTier,
} from '../types';

export function SettingsView() {
  const { profile, gradingSettings, saveProfile, saveGradingSettings } = useTeacherDesk();
  const { showToast } = useToast();

  // School & Teacher profile
  const [displayName, setDisplayName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [principalName, setPrincipalName] = useState('');
  const [schoolAddress, setSchoolAddress] = useState('');
  const [schoolPhone, setSchoolPhone] = useState('');
  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileErr, setProfileErr] = useState('');

  // Grading scale
  const [passingPercentage, setPassingPercentage] = useState('40');
  const [gpaScaleMax, setGpaScaleMax] = useState('4');
  const [tiers, setTiers] = useState<GradeTier[]>([]);
  const [savingScale, setSavingScale] = useState(false);
  const [scaleErr, setScaleErr] = useState('');

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setSchoolName(profile.schoolName || '');
      setAcademicYear(profile.academicYear || '');
      setPrincipalName(profile.principalName || '');
      setSchoolAddress(profile.schoolAddress || '');
      setSchoolPhone(profile.schoolPhone || '');
      setLogoDataUrl(profile.logoDataUrl || '');
    }
  }, [profile]);

  useEffect(() => {
    setPassingPercentage(String(gradingSettings.passingPercentage));
    setGpaScaleMax(String(gradingSettings.gpaScaleMax));
    setTiers(gradingSettings.gradeTiers.map((t) => ({ ...t })));
  }, [gradingSettings]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfileErr('');
    try {
      const compressed = await compressImageToDataUrl(
        file,
        280,
        VALIDATION_LIMITS.LOGO_MAX_CHARS,
        0.82
      );
      setLogoDataUrl(compressed);
    } catch (err) {
      setProfileErr(getFriendlyErrorMessage(err));
    }
    e.target.value = '';
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileErr('');
    if (!displayName.trim()) {
      setProfileErr('Please enter your name.');
      return;
    }
    setSavingProfile(true);
    try {
      await saveProfile({
        displayName: displayName.trim(),
        schoolName: schoolName.trim(),
        academicYear: academicYear.trim(),
        principalName: principalName.trim(),
        schoolAddress: schoolAddress.trim(),
        schoolPhone: schoolPhone.trim(),
        logoDataUrl,
      });
      showToast('Profile and school details saved.');
    } catch (err) {
      setProfileErr(getFriendlyErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveScale = async (e: React.FormEvent) => {
    e.preventDefault();
    setScaleErr('');
    const pass = Number(passingPercentage);
    const gpaMax = Number(gpaScaleMax);
    if (!Number.isFinite(pass) || pass < 0 || pass > 100) {
      setScaleErr('Passing percentage must be between 0 and 100.');
      return;
    }
    if (!Number.isFinite(gpaMax) || gpaMax <= 0 || gpaMax > 10) {
      setScaleErr('GPA scale maximum must be between 0.1 and 10.');
      return;
    }
    if (tiers.length === 0) {
      setScaleErr('Add at least one grade tier.');
      return;
    }
    for (const t of tiers) {
      if (!t.label.trim()) {
        setScaleErr('Every grade tier must have a label (like A+ or B).');
        return;
      }
      if (t.minPercentage < 0 || t.maxPercentage > 100 || t.minPercentage > t.maxPercentage) {
        setScaleErr(`Invalid range on grade "${t.label}": min must be <= max within 0–100.`);
        return;
      }
    }

    setSavingScale(true);
    try {
      await saveGradingSettings({
        passingPercentage: pass,
        gpaScaleMax: gpaMax,
        gradeTiers: [...tiers].sort((a, b) => b.minPercentage - a.minPercentage),
      });
      showToast('Grading scale and pass mark updated.');
    } catch (err) {
      setScaleErr(getFriendlyErrorMessage(err));
    } finally {
      setSavingScale(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#1C2421] dark:text-[#EDF1EE]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[#5C6660] dark:text-[#9AA69F]">
          Configure your teacher profile, school letterhead for report cards, and grading scale.
        </p>
      </div>

      {/* School & Teacher Profile */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-6 space-y-5"
      >
        <div className="pb-3 border-b border-[#E4E5E0] dark:border-[#27312C]">
          <h2 className="font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
            Teacher & school profile
          </h2>
          <p className="mt-0.5 text-xs text-[#5C6660] dark:text-[#9AA69F]">
            Printed in the header and signature footer of every generated PDF marksheet.
          </p>
        </div>

        {profileErr && (
          <div
            role="alert"
            className="rounded-lg border border-[#EBC6C2] dark:border-[#5C2A25] bg-[#FDF2F1] dark:bg-[#2E1816] px-3.5 py-2 text-xs text-[#9E2E24] dark:text-[#F4ACA6]"
          >
            {profileErr}
          </div>
        )}

        <div className="flex items-center gap-5">
          {logoDataUrl ? (
            <img
              src={logoDataUrl}
              alt="School logo"
              className="h-16 w-16 rounded-lg object-contain border border-[#E4E5E0] dark:border-[#27312C] bg-white p-1"
            />
          ) : (
            <div className="h-16 w-16 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-[#F0F1ED] dark:bg-[#222C28] flex items-center justify-center text-xs text-[#5C6660] dark:text-[#9AA69F]">
              Logo
            </div>
          )}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] px-3 py-1.5 text-xs font-medium text-[#1C2421] dark:text-[#EDF1EE] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28] cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                Upload school logo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="sr-only"
                />
              </label>
              {logoDataUrl && (
                <button
                  type="button"
                  onClick={() => setLogoDataUrl('')}
                  className="text-xs text-[#5C6660] hover:text-[#B9382C] cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#5C6660] dark:text-[#9AA69F]">
              PNG or JPG. Automatically resized for crisp PDF marksheet headers.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
              Teacher name *
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={VALIDATION_LIMITS.NAME_MAX}
              className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
              Account email
            </label>
            <input
              type="text"
              value={profile?.email || ''}
              disabled
              className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-[#F7F7F5] dark:bg-[#111614]/60 px-3 py-2 text-sm text-[#5C6660] dark:text-[#9AA69F]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
              School name
            </label>
            <input
              type="text"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              placeholder="e.g., Oakridge Public School"
              maxLength={VALIDATION_LIMITS.SCHOOL_MAX}
              className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
              Academic year
            </label>
            <input
              type="text"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              placeholder="e.g., 2025-2026"
              maxLength={VALIDATION_LIMITS.YEAR_MAX}
              className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
              Principal name
            </label>
            <input
              type="text"
              value={principalName}
              onChange={(e) => setPrincipalName(e.target.value)}
              maxLength={VALIDATION_LIMITS.NAME_MAX}
              className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
              School phone
            </label>
            <input
              type="text"
              value={schoolPhone}
              onChange={(e) => setSchoolPhone(e.target.value)}
              maxLength={VALIDATION_LIMITS.CONTACT_MAX}
              className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
              School address
            </label>
            <input
              type="text"
              value={schoolAddress}
              onChange={(e) => setSchoolAddress(e.target.value)}
              maxLength={VALIDATION_LIMITS.ADDRESS_MAX}
              className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm text-[#1C2421] dark:text-[#EDF1EE]"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2F664D] px-4 py-2 text-sm font-medium text-white hover:bg-[#25523D] cursor-pointer disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingProfile ? 'Saving…' : 'Save profile'}
          </button>
        </div>
      </form>

      {/* Grading Scale & Pass Mark */}
      <form
        onSubmit={handleSaveScale}
        className="rounded-xl border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#18201D] p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E4E5E0] dark:border-[#27312C]">
          <div>
            <h2 className="font-display text-base font-semibold text-[#1C2421] dark:text-[#EDF1EE]">
              Grading scale & passing mark
            </h2>
            <p className="mt-0.5 text-xs text-[#5C6660] dark:text-[#9AA69F]">
              Changes recalculate grades, GPA, and pass/fail status immediately across all views.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setPassingPercentage('40');
              setGpaScaleMax('4');
              setTiers(DEFAULT_GRADE_TIERS.map((t) => ({ ...t })));
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] px-3 py-1.5 text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] hover:text-[#1C2421] dark:hover:text-[#EDF1EE] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset defaults
          </button>
        </div>

        {scaleErr && (
          <div
            role="alert"
            className="rounded-lg border border-[#EBC6C2] dark:border-[#5C2A25] bg-[#FDF2F1] dark:bg-[#2E1816] px-3.5 py-2 text-xs text-[#9E2E24] dark:text-[#F4ACA6]"
          >
            {scaleErr}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4 max-w-md">
          <div>
            <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
              Minimum passing mark (%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={passingPercentage}
              onChange={(e) => setPassingPercentage(e.target.value)}
              className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm font-mono tabular-nums text-[#1C2421] dark:text-[#EDF1EE]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C6660] dark:text-[#9AA69F] mb-1">
              GPA scale maximum
            </label>
            <input
              type="number"
              min={1}
              max={10}
              step="0.5"
              value={gpaScaleMax}
              onChange={(e) => setGpaScaleMax(e.target.value)}
              className="w-full rounded-lg border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-3 py-2 text-sm font-mono tabular-nums text-[#1C2421] dark:text-[#EDF1EE]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E4E5E0] dark:border-[#27312C] text-[#5C6660] dark:text-[#9AA69F]">
                <th className="py-2 pr-2 font-medium">Grade</th>
                <th className="py-2 px-2 font-medium">Min %</th>
                <th className="py-2 px-2 font-medium">Max %</th>
                <th className="py-2 px-2 font-medium">GPA</th>
                <th className="py-2 px-2 font-medium">Descriptor</th>
                <th className="py-2 pl-2 text-right font-medium">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E5E0] dark:divide-[#27312C]">
              {tiers.map((tier, idx) => (
                <tr key={tier.id}>
                  <td className="py-2 pr-2">
                    <input
                      type="text"
                      value={tier.label}
                      maxLength={8}
                      onChange={(e) =>
                        setTiers((prev) =>
                          prev.map((t, i) => (i === idx ? { ...t, label: e.target.value } : t))
                        )
                      }
                      className="w-16 rounded-md border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-2 py-1.5 font-mono font-semibold text-[#1C2421] dark:text-[#EDF1EE]"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={tier.minPercentage}
                      onChange={(e) =>
                        setTiers((prev) =>
                          prev.map((t, i) =>
                            i === idx ? { ...t, minPercentage: Number(e.target.value) } : t
                          )
                        )
                      }
                      className="w-20 rounded-md border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-2 py-1.5 font-mono tabular-nums text-right text-[#1C2421] dark:text-[#EDF1EE]"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={tier.maxPercentage}
                      onChange={(e) =>
                        setTiers((prev) =>
                          prev.map((t, i) =>
                            i === idx ? { ...t, maxPercentage: Number(e.target.value) } : t
                          )
                        )
                      }
                      className="w-20 rounded-md border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-2 py-1.5 font-mono tabular-nums text-right text-[#1C2421] dark:text-[#EDF1EE]"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="number"
                      min={0}
                      max={10}
                      step="0.1"
                      value={tier.gpa}
                      onChange={(e) =>
                        setTiers((prev) =>
                          prev.map((t, i) => (i === idx ? { ...t, gpa: Number(e.target.value) } : t))
                        )
                      }
                      className="w-20 rounded-md border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-2 py-1.5 font-mono tabular-nums text-right text-[#1C2421] dark:text-[#EDF1EE]"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="text"
                      value={tier.remark}
                      maxLength={40}
                      onChange={(e) =>
                        setTiers((prev) =>
                          prev.map((t, i) => (i === idx ? { ...t, remark: e.target.value } : t))
                        )
                      }
                      className="w-full min-w-[130px] rounded-md border border-[#E4E5E0] dark:border-[#27312C] bg-white dark:bg-[#111614] px-2.5 py-1.5 text-[#1C2421] dark:text-[#EDF1EE]"
                    />
                  </td>
                  <td className="py-2 pl-2 text-right">
                    <button
                      type="button"
                      onClick={() => setTiers((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove ${tier.label}`}
                      className="p-1.5 text-[#5C6660] hover:text-[#B9382C] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            disabled={tiers.length >= 15}
            onClick={() =>
              setTiers((prev) => [
                ...prev,
                {
                  id: createSafeId('tier'),
                  label: 'N',
                  minPercentage: 0,
                  maxPercentage: 0,
                  gpa: 0,
                  remark: 'Custom',
                },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E5E0] dark:border-[#27312C] px-3 py-1.5 text-xs font-medium text-[#1C2421] dark:text-[#EDF1EE] hover:bg-[#F0F1ED] dark:hover:bg-[#222C28] cursor-pointer disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add grade tier
          </button>

          <button
            type="submit"
            disabled={savingScale}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2F664D] px-4 py-2 text-sm font-medium text-white hover:bg-[#25523D] cursor-pointer disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingScale ? 'Saving…' : 'Save grading scale'}
          </button>
        </div>
      </form>
    </div>
  );
}
