import type { ExamState, Settings } from './types';

const PREFIX = 'cert-exam-study:v1:';
const SETTINGS_KEY = PREFIX + 'settings';
const examKey = (examId: string) => PREFIX + 'exam:' + examId;

export const defaultSettings: Settings = {
  optionalCategories: { video: false },
  capStarsWhenWrong: true,
  graduateStreak: 2,
  fontScale: 'md',
  theme: 'system',
  autoNext: true,
};

export function emptyExamState(): ExamState {
  return { progress: {}, mocks: [], cursor: {} };
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export function loadSettings(): Settings {
  const s = read(SETTINGS_KEY, defaultSettings);
  return { ...s, optionalCategories: { ...defaultSettings.optionalCategories, ...s.optionalCategories } };
}

export function saveSettings(s: Settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

export function loadExamState(examId: string): ExamState {
  return read(examKey(examId), emptyExamState());
}

export function saveExamState(examId: string, st: ExamState) {
  try {
    localStorage.setItem(examKey(examId), JSON.stringify(st));
  } catch (e) {
    console.error('기록 저장 실패', e);
    alert('기록을 저장하지 못했습니다. 저장 공간이 부족할 수 있습니다. 설정에서 기록을 내보내 백업해 주세요.');
  }
}

export interface BackupFile {
  app: 'cert-exam-study';
  version: 1;
  exportedAt: string;
  settings: Settings;
  exams: Record<string, ExamState>;
}

export function exportAll(examIds: string[]): BackupFile {
  const exams: Record<string, ExamState> = {};
  for (const id of examIds) exams[id] = loadExamState(id);
  return { app: 'cert-exam-study', version: 1, exportedAt: new Date().toISOString(), settings: loadSettings(), exams };
}

export function importAll(data: unknown): string[] {
  const d = data as BackupFile;
  if (!d || d.app !== 'cert-exam-study' || typeof d.exams !== 'object') {
    throw new Error('이 앱에서 내보낸 백업 파일이 아닙니다.');
  }
  if (d.settings) saveSettings({ ...defaultSettings, ...d.settings });
  for (const [id, st] of Object.entries(d.exams)) saveExamState(id, { ...emptyExamState(), ...st });
  return Object.keys(d.exams);
}

export function resetExam(examId: string) {
  localStorage.removeItem(examKey(examId));
}
