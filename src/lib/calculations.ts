import type {
  Exam,
  GradeTier,
  GradingSettings,
  MarkSheetEntry,
  StudentRecord,
} from '../types';

export interface SubjectScoreSummary {
  subjectId: string;
  subjectName: string;
  maxMarks: number;
  obtained: number | null;
  absent: boolean;
  percentage: number | null;
  passed: boolean | null;
  grade: string;
}

export interface StudentExamResult {
  student: StudentRecord;
  exam: Exam;
  subjects: SubjectScoreSummary[];
  totalObtained: number;
  totalMax: number;
  percentage: number;
  grade: string;
  gpa: number;
  remark: string;
  passed: boolean;
  hasAnyMarks: boolean;
  absentCount: number;
  rank: number | null;
}

export interface SubjectStats {
  subjectId: string;
  subjectName: string;
  maxMarks: number;
  appearedCount: number;
  absentCount: number;
  average: number;
  highest: number;
  lowest: number;
  passCount: number;
  passPercentage: number;
}

export interface WeightedExamBreakdown {
  examId: string;
  examTitle: string;
  weightPercentage: number;
  percentage: number | null;
  weightedContribution: number;
  totalObtained: number;
  totalMax: number;
}

export interface WeightedStudentResult {
  student: StudentRecord;
  examBreakdown: WeightedExamBreakdown[];
  subjectTotals: {
    subjectName: string;
    weightedPercentage: number;
    grade: string;
    passed: boolean;
  }[];
  totalWeightApplied: number;
  finalPercentage: number;
  grade: string;
  gpa: number;
  remark: string;
  passed: boolean;
  hasAnyData: boolean;
  rank: number | null;
}

export function round2(num: number): number {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

export function lookupGradeTier(
  percentage: number,
  settings: Pick<GradingSettings, 'gradeTiers' | 'gpaScaleMax'>
): GradeTier {
  const sorted = [...settings.gradeTiers].sort(
    (a, b) => b.minPercentage - a.minPercentage
  );
  const clamped = Math.max(0, Math.min(100, percentage));
  for (const tier of sorted) {
    if (clamped >= tier.minPercentage && clamped <= tier.maxPercentage + 0.009) {
      return tier;
    }
  }
  if (sorted.length > 0) {
    return clamped >= sorted[0].minPercentage ? sorted[0] : sorted[sorted.length - 1];
  }
  return {
    id: 'fallback',
    label: clamped >= 40 ? 'P' : 'F',
    minPercentage: 0,
    maxPercentage: 100,
    gpa: clamped >= 40 ? settings.gpaScaleMax : 0,
    remark: clamped >= 40 ? 'Pass' : 'Below Pass',
  };
}

export function assignTieAwareRanks<T extends { hasData: boolean; score: number }>(
  items: T[]
): (number | null)[] {
  const indexed = items
    .map((item, idx) => ({ idx, ...item }))
    .filter((i) => i.hasData)
    .sort((a, b) => b.score - a.score);

  const ranks: (number | null)[] = new Array(items.length).fill(null);
  let currentRank = 1;
  for (let i = 0; i < indexed.length; i++) {
    if (i > 0 && Math.abs(indexed[i].score - indexed[i - 1].score) > 0.001) {
      currentRank = i + 1;
    }
    ranks[indexed[i].idx] = currentRank;
  }
  return ranks;
}

export function computeExamResults(
  exam: Exam,
  students: StudentRecord[],
  marksByKey: Record<string, MarkSheetEntry>,
  settings: Pick<GradingSettings, 'gradeTiers' | 'passingPercentage' | 'gpaScaleMax'>
): { results: StudentExamResult[]; subjectStats: SubjectStats[]; classAverage: number; passRate: number } {
  const rawResults: StudentExamResult[] = students.map((student) => {
    const key = `${exam.id}_${student.id}`;
    const entry = marksByKey[key];
    let totalObtained = 0;
    let totalMax = 0;
    let hasAnyMarks = false;
    let absentCount = 0;
    let allSubjectsPassed = true;

    const subjects: SubjectScoreSummary[] = exam.subjects.map((subj) => {
      const cell = entry?.scores?.[subj.id];
      const maxMarks = Math.max(0, Number(subj.maxMarks) || 0);
      totalMax += maxMarks;

      if (cell?.absent) {
        hasAnyMarks = true;
        absentCount += 1;
        allSubjectsPassed = false;
        return {
          subjectId: subj.id,
          subjectName: subj.name,
          maxMarks,
          obtained: null,
          absent: true,
          percentage: 0,
          passed: false,
          grade: 'AB',
        };
      }

      if (cell && typeof cell.value === 'number' && !Number.isNaN(cell.value)) {
        hasAnyMarks = true;
        const val = Math.max(0, Math.min(maxMarks, cell.value));
        totalObtained += val;
        const pct = maxMarks > 0 ? round2((val / maxMarks) * 100) : 0;
        const passed = pct >= settings.passingPercentage;
        if (!passed) allSubjectsPassed = false;
        const tier = lookupGradeTier(pct, settings);
        return {
          subjectId: subj.id,
          subjectName: subj.name,
          maxMarks,
          obtained: val,
          absent: false,
          percentage: pct,
          passed,
          grade: tier.label,
        };
      }

      return {
        subjectId: subj.id,
        subjectName: subj.name,
        maxMarks,
        obtained: null,
        absent: false,
        percentage: null,
        passed: null,
        grade: '—',
      };
    });

    const percentage = totalMax > 0 && hasAnyMarks ? round2((totalObtained / totalMax) * 100) : 0;
    const tier = lookupGradeTier(percentage, settings);
    const passed =
      hasAnyMarks &&
      percentage >= settings.passingPercentage &&
      allSubjectsPassed;

    return {
      student,
      exam,
      subjects,
      totalObtained: round2(totalObtained),
      totalMax: round2(totalMax),
      percentage,
      grade: hasAnyMarks ? tier.label : '—',
      gpa: hasAnyMarks ? round2(tier.gpa) : 0,
      remark: hasAnyMarks ? tier.remark : 'No marks entered',
      passed,
      hasAnyMarks,
      absentCount,
      rank: null,
    };
  });

  const ranks = assignTieAwareRanks(
    rawResults.map((r) => ({ hasData: r.hasAnyMarks, score: r.percentage }))
  );
  rawResults.forEach((r, idx) => {
    r.rank = ranks[idx];
  });

  // Per-subject statistics
  const subjectStats: SubjectStats[] = exam.subjects.map((subj) => {
    let sum = 0;
    let appearedCount = 0;
    let absentCount = 0;
    let passCount = 0;
    let highest = -Infinity;
    let lowest = Infinity;

    for (const r of rawResults) {
      const s = r.subjects.find((item) => item.subjectId === subj.id);
      if (!s) continue;
      if (s.absent) {
        absentCount += 1;
        continue;
      }
      if (s.obtained !== null) {
        appearedCount += 1;
        sum += s.obtained;
        if (s.obtained > highest) highest = s.obtained;
        if (s.obtained < lowest) lowest = s.obtained;
        if (s.passed) passCount += 1;
      }
    }

    return {
      subjectId: subj.id,
      subjectName: subj.name,
      maxMarks: subj.maxMarks,
      appearedCount,
      absentCount,
      average: appearedCount > 0 ? round2(sum / appearedCount) : 0,
      highest: appearedCount > 0 ? round2(highest) : 0,
      lowest: appearedCount > 0 ? round2(lowest) : 0,
      passCount,
      passPercentage: appearedCount > 0 ? round2((passCount / appearedCount) * 100) : 0,
    };
  });

  const graded = rawResults.filter((r) => r.hasAnyMarks);
  const classAverage =
    graded.length > 0
      ? round2(graded.reduce((acc, r) => acc + r.percentage, 0) / graded.length)
      : 0;
  const passRate =
    graded.length > 0
      ? round2((graded.filter((r) => r.passed).length / graded.length) * 100)
      : 0;

  return { results: rawResults, subjectStats, classAverage, passRate };
}

export function computeWeightedYearlyResults(
  exams: Exam[],
  students: StudentRecord[],
  marksByKey: Record<string, MarkSheetEntry>,
  settings: Pick<GradingSettings, 'gradeTiers' | 'passingPercentage' | 'gpaScaleMax'>
): { results: WeightedStudentResult[]; totalConfiguredWeight: number; classAverage: number; passRate: number } {
  const totalConfiguredWeight = round2(
    exams.reduce((sum, e) => sum + (Number(e.weightPercentage) || 0), 0)
  );

  // Precompute per-exam results
  const examMaps = exams.map((exam) => ({
    exam,
    computed: computeExamResults(exam, students, marksByKey, settings),
  }));

  // Gather unique subject names across exams
  const subjectNameSet = new Set<string>();
  exams.forEach((e) => e.subjects.forEach((s) => subjectNameSet.add(s.name.trim())));
  const allSubjectNames = Array.from(subjectNameSet);

  const results: WeightedStudentResult[] = students.map((student, studentIdx) => {
    let weightedSum = 0;
    let totalWeightApplied = 0;
    let hasAnyData = false;

    const examBreakdown: WeightedExamBreakdown[] = examMaps.map(({ exam, computed }) => {
      const studentRes = computed.results[studentIdx];
      const weight = Number(exam.weightPercentage) || 0;
      if (studentRes && studentRes.hasAnyMarks) {
        hasAnyData = true;
        const effectiveWeight = weight > 0 ? weight : exams.length > 0 ? 100 / exams.length : 0;
        const contrib = (studentRes.percentage * effectiveWeight) / 100;
        weightedSum += contrib;
        totalWeightApplied += effectiveWeight;
        return {
          examId: exam.id,
          examTitle: exam.title,
          weightPercentage: weight,
          percentage: studentRes.percentage,
          weightedContribution: round2(contrib),
          totalObtained: studentRes.totalObtained,
          totalMax: studentRes.totalMax,
        };
      }
      return {
        examId: exam.id,
        examTitle: exam.title,
        weightPercentage: weight,
        percentage: null,
        weightedContribution: 0,
        totalObtained: 0,
        totalMax: studentRes?.totalMax ?? 0,
      };
    });

    const finalPercentage =
      totalWeightApplied > 0 ? round2((weightedSum / totalWeightApplied) * 100) : 0;
    const tier = lookupGradeTier(finalPercentage, settings);

    const subjectTotals = allSubjectNames.map((subjName) => {
      let subjWeightedSum = 0;
      let subjWeightApplied = 0;
      examMaps.forEach(({ exam, computed }) => {
        const studentRes = computed.results[studentIdx];
        const subjRes = studentRes?.subjects.find(
          (s) => s.subjectName.trim().toLowerCase() === subjName.toLowerCase()
        );
        if (subjRes && subjRes.percentage !== null && (subjRes.obtained !== null || subjRes.absent)) {
          const w = Number(exam.weightPercentage) > 0 ? Number(exam.weightPercentage) : 1;
          subjWeightedSum += subjRes.percentage * w;
          subjWeightApplied += w;
        }
      });
      const wp = subjWeightApplied > 0 ? round2(subjWeightedSum / subjWeightApplied) : 0;
      const st = lookupGradeTier(wp, settings);
      return {
        subjectName: subjName,
        weightedPercentage: wp,
        grade: subjWeightApplied > 0 ? st.label : '—',
        passed: subjWeightApplied > 0 ? wp >= settings.passingPercentage : true,
      };
    });

    const passed =
      hasAnyData &&
      finalPercentage >= settings.passingPercentage &&
      subjectTotals.every((s) => s.grade === '—' || s.passed);

    return {
      student,
      examBreakdown,
      subjectTotals,
      totalWeightApplied: round2(totalWeightApplied),
      finalPercentage,
      grade: hasAnyData ? tier.label : '—',
      gpa: hasAnyData ? round2(tier.gpa) : 0,
      remark: hasAnyData ? tier.remark : 'No marks entered',
      passed,
      hasAnyData,
      rank: null,
    };
  });

  const ranks = assignTieAwareRanks(
    results.map((r) => ({ hasData: r.hasAnyData, score: r.finalPercentage }))
  );
  results.forEach((r, idx) => {
    r.rank = ranks[idx];
  });

  const withData = results.filter((r) => r.hasAnyData);
  const classAverage =
    withData.length > 0
      ? round2(withData.reduce((acc, r) => acc + r.finalPercentage, 0) / withData.length)
      : 0;
  const passRate =
    withData.length > 0
      ? round2((withData.filter((r) => r.passed).length / withData.length) * 100)
      : 0;

  return { results, totalConfiguredWeight, classAverage, passRate };
}

export function sortStudentsByRoll(students: StudentRecord[]): StudentRecord[] {
  return [...students].sort((a, b) =>
    a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true, sensitivity: 'base' })
  );
}
