import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ExamDef, ExamListItem, ExamState, Question, Settings, Stars } from './types';
import { loadExamState, loadSettings, saveExamState, saveSettings } from './storage';
import { emptyProgress, record } from './srs';

export interface ExamData {
  def: ExamDef;
  /** 설정에서 켠 유형만 포함한 문항 */
  questions: Question[];
  /** 전체 문항 (설정과 무관) */
  allQuestions: Question[];
  byId: Map<string, Question>;
}

export interface SessionSpec {
  title: string;
  ids: string[];
  /** 순서대로 풀기면 이어풀기 위치를 저장할 키 */
  cursorKey?: string;
  cursorBase?: number;
}

interface Ctx {
  exams: ExamListItem[];
  settings: Settings;
  setSettings: (s: Settings) => void;
  loadExam: (id: string) => Promise<ExamData>;
  exam?: ExamData;
  state: ExamState;
  answer: (q: Question, selected: number[], correct: boolean, stars: Stars) => void;
  toggleFavorite: (qid: string) => void;
  setCursor: (key: string, idx: number) => void;
  addMock: (m: ExamState['mocks'][number]) => void;
  replaceState: (st: ExamState) => void;
  session?: SessionSpec;
  setSession: (s: SessionSpec | undefined) => void;
}

const AppCtx = createContext<Ctx | null>(null);

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error('AppProvider 없음');
  return c;
}

const cache = new Map<string, { def: ExamDef; questions: Question[] }>();

async function fetchJson<T>(path: string): Promise<T> {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`${path} 불러오기 실패 (${r.status})`);
  return r.json();
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [exams, setExams] = useState<ExamListItem[]>([]);
  const [settings, setSettingsState] = useState<Settings>(loadSettings);
  const [raw, setRaw] = useState<{ def: ExamDef; questions: Question[] }>();
  const [state, setState] = useState<ExamState>({ progress: {}, mocks: [], cursor: {} });
  const [session, setSession] = useState<SessionSpec>();

  useEffect(() => {
    fetchJson<{ exams: ExamListItem[] }>('./exams/index.json').then((d) => setExams(d.exams)).catch(console.error);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.font = settings.fontScale;
    root.dataset.theme = settings.theme;
  }, [settings.fontScale, settings.theme]);

  const setSettings = useCallback((s: Settings) => {
    setSettingsState(s);
    saveSettings(s);
  }, []);

  const loadExam = useCallback(async (id: string) => {
    let d = cache.get(id);
    if (!d) {
      const [def, qd] = await Promise.all([
        fetchJson<ExamDef>(`./exams/${id}/exam.json`),
        fetchJson<{ questions: Question[] }>(`./exams/${id}/questions.json`),
      ]);
      d = { def, questions: qd.questions };
      cache.set(id, d);
    }
    setRaw(d);
    setState(loadExamState(id));
    return build(d, settings);
    // settings 변경은 아래 useMemo에서 반영
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exam = useMemo(() => (raw ? build(raw, settings) : undefined), [raw, settings]);

  const mutate = useCallback(
    (fn: (st: ExamState) => ExamState) => {
      if (!raw) return;
      setState((prev) => {
        const next = fn(prev);
        saveExamState(raw.def.id, next);
        return next;
      });
    },
    [raw],
  );

  const answer: Ctx['answer'] = useCallback(
    (q, selected, correct, stars) =>
      mutate((st) => ({
        ...st,
        progress: { ...st.progress, [q.id]: record(st.progress[q.id], { correct, selected, stars, settings }) },
      })),
    [mutate, settings],
  );

  const toggleFavorite = useCallback(
    (qid: string) =>
      mutate((st) => {
        const p = st.progress[qid] ?? emptyProgress();
        return { ...st, progress: { ...st.progress, [qid]: { ...p, favorite: !p.favorite } } };
      }),
    [mutate],
  );

  const setCursor = useCallback(
    (key: string, idx: number) => mutate((st) => ({ ...st, cursor: { ...st.cursor, [key]: idx } })),
    [mutate],
  );

  const addMock = useCallback(
    (m: ExamState['mocks'][number]) => mutate((st) => ({ ...st, mocks: [...st.mocks, m].slice(-100) })),
    [mutate],
  );

  const replaceState = useCallback((st: ExamState) => mutate(() => st), [mutate]);

  const value: Ctx = {
    exams,
    settings,
    setSettings,
    loadExam,
    exam,
    state,
    answer,
    toggleFavorite,
    setCursor,
    addMock,
    replaceState,
    session,
    setSession,
  };
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

function build(d: { def: ExamDef; questions: Question[] }, settings: Settings): ExamData {
  const disabled = new Set(
    d.def.categories.filter((c) => c.optional && !settings.optionalCategories[c.id]).map((c) => c.id),
  );
  const questions = d.questions.filter((q) => !disabled.has(q.category));
  return { def: d.def, questions, allQuestions: d.questions, byId: new Map(d.questions.map((q) => [q.id, q])) };
}

export function categoryLabel(def: ExamDef, id: string) {
  return def.categories.find((c) => c.id === id)?.label ?? id;
}
