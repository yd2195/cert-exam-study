export type Stars = 1 | 2 | 3 | 4 | 5;

export interface ExamListItem {
  id: string;
  title: string;
  subtitle: string;
  status: 'ready' | 'soon';
}

export interface Category {
  id: string;
  label: string;
  /** 설정에서 켜고 끌 수 있는 유형 (예: 영상형) */
  optional?: boolean;
  notice?: string;
}

export interface MockSlot {
  category: string;
  answerCount?: number;
  count: number;
  points: number;
}

export interface MockExamDef {
  id: string;
  label: string;
  timeLimitMin: number;
  passScore: number;
  composition: MockSlot[];
  preserveOrder?: boolean;
  useQuestionPoints?: boolean;
  gradeThresholds?: { score: number; label: string }[];
}

export interface ExamResource {
  round: number;
  date: string;
  title: string;
  sourceUrl: string;
  questionUrl: string;
  answerUrl: string;
}

export interface ExamDef {
  id: string;
  title: string;
  source: string;
  sourceUrl?: string;
  version: string;
  categories: Category[];
  mockExams: MockExamDef[];
  resources?: ExamResource[];
}

export interface Question {
  id: string;
  no: number;
  category: string;
  question: string;
  choices: string[];
  /** 1부터 시작하는 정답 번호 */
  answer: number[];
  situation?: string[];
  images?: string[];
  explanation: string;
  explanationImages?: string[];
  tags?: string[];
  originalNo?: number;
  allCorrect?: boolean;
  points?: number;
  searchText?: string;
  sourceUrl?: string;
}

export interface Attempt {
  at: number;
  correct: boolean;
  selected: number[];
  stars: Stars;
}

export interface Progress {
  attempts: Attempt[];
  lastStars?: Stars;
  wrongCount: number;
  correctStreak: number;
  /** 오답노트에 들어 있는지 */
  inWrongNote: boolean;
  nextReviewAt?: number;
  favorite: boolean;
}

export interface MockRecord {
  at: number;
  mockId: string;
  score: number;
  passed: boolean;
  correct: number;
  total: number;
  videoIncluded: boolean;
}

export interface ExamState {
  progress: Record<string, Progress>;
  mocks: MockRecord[];
  /** 순서대로 풀기: 유형별로 마지막에 푼 문항 번호 (키: seqNo:<유형>) */
  cursor: Record<string, number>;
}

export interface Settings {
  /** 카테고리 id -> 포함 여부 (optional 카테고리만 의미 있음) */
  optionalCategories: Record<string, boolean>;
  /** 틀린 문제는 별점 최대 2개 */
  capStarsWhenWrong: boolean;
  /** 오답노트에서 빠지려면 연속으로 맞혀야 하는 횟수 */
  graduateStreak: number;
  fontScale: 'sm' | 'md' | 'lg';
  theme: 'system' | 'light' | 'dark';
  /** 별점 평가 후 자동으로 다음 문제 */
  autoNext: boolean;
}
