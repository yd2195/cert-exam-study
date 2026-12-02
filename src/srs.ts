import type { ExamState, Progress, Question, Settings, Stars } from './types';

const DAY = 24 * 60 * 60 * 1000;

/** 별점별 다음 복습까지의 간격 (일). ★1은 같은 세션 안에서 다시 + 오늘 복습 목록 */
export const STAR_INTERVAL_DAYS: Record<Stars, number> = { 1: 0, 2: 1, 3: 3, 4: 7, 5: 21 };

export const STAR_LABELS: Record<Stars, string> = {
  1: '전혀 모름',
  2: '헷갈림',
  3: '대체로 기억',
  4: '확실히 앎',
  5: '완벽',
};

export function maxStars(correct: boolean, settings: Settings): Stars {
  return !correct && settings.capStarsWhenWrong ? 2 : 5;
}

/** 별점을 건너뛰었을 때의 기본값 */
export function defaultStars(correct: boolean, settings: Settings): Stars {
  void settings;
  return correct ? 3 : 1;
}

export function emptyProgress(): Progress {
  return { attempts: [], wrongCount: 0, correctStreak: 0, inWrongNote: false, favorite: false };
}

/** 같은 날짜 단위로 맞추기 위해 '하루의 시작 + n일' 로 복습일을 잡는다 */
function startOfDay(t: number) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function record(
  prev: Progress | undefined,
  args: { correct: boolean; selected: number[]; stars: Stars; settings: Settings; now?: number },
): Progress {
  const now = args.now ?? Date.now();
  const p = prev ? { ...prev, attempts: [...prev.attempts] } : emptyProgress();
  const stars = Math.min(args.stars, maxStars(args.correct, args.settings)) as Stars;
  p.attempts.push({ at: now, correct: args.correct, selected: args.selected, stars });
  if (p.attempts.length > 30) p.attempts = p.attempts.slice(-30);
  p.lastStars = stars;
  if (args.correct) {
    p.correctStreak += 1;
    if (p.inWrongNote && p.correctStreak >= args.settings.graduateStreak) p.inWrongNote = false;
  } else {
    p.wrongCount += 1;
    p.correctStreak = 0;
    p.inWrongNote = true;
  }
  const days = STAR_INTERVAL_DAYS[stars];
  p.nextReviewAt = days === 0 ? now : startOfDay(now) + days * DAY;
  return p;
}

export function isCorrect(q: Question, selected: number[]) {
  if (q.allCorrect) return true;
  if (selected.length !== q.answer.length) return false;
  const a = [...q.answer].sort();
  const s = [...selected].sort();
  return a.every((v, i) => v === s[i]);
}

export function requiredAnswerCount(q: Question) {
  return q.allCorrect ? 1 : q.answer.length;
}

export type BucketId = 'due' | 'wrong' | 'low' | 'favorite' | 'unseen';

export const BUCKETS: { id: BucketId; label: string; desc: string }[] = [
  { id: 'due', label: '오늘의 복습', desc: '복습할 날짜가 된 문제' },
  { id: 'wrong', label: '오답노트', desc: '틀린 적 있는 문제 (연속으로 맞히면 졸업)' },
  { id: 'low', label: '★2 이하', desc: '최근 별점이 2개 이하인 문제' },
  { id: 'favorite', label: '즐겨찾기', desc: '직접 표시한 문제' },
  { id: 'unseen', label: '안 푼 문제', desc: '아직 한 번도 풀지 않은 문제' },
];

export function inBucket(b: BucketId, p: Progress | undefined, now = Date.now()): boolean {
  switch (b) {
    case 'due':
      return !!p && p.attempts.length > 0 && (p.nextReviewAt ?? 0) <= now;
    case 'wrong':
      return !!p && p.inWrongNote;
    case 'low':
      return !!p && p.lastStars !== undefined && p.lastStars <= 2;
    case 'favorite':
      return !!p && p.favorite;
    case 'unseen':
      return !p || p.attempts.length === 0;
  }
}

export function bucketQuestions(b: BucketId, qs: Question[], st: ExamState, now = Date.now()) {
  const list = qs.filter((q) => inBucket(b, st.progress[q.id], now));
  if (b === 'due' || b === 'low') {
    // 별점 낮은 것, 오래된 것부터
    list.sort((x, y) => {
      const px = st.progress[x.id];
      const py = st.progress[y.id];
      return (px?.lastStars ?? 0) - (py?.lastStars ?? 0) || (px?.nextReviewAt ?? 0) - (py?.nextReviewAt ?? 0);
    });
  }
  return list;
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
