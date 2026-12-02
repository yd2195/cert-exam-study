import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../store';
import { defaultStars, isCorrect, maxStars, requiredAnswerCount } from '../srs';
import type { Stars } from '../types';
import { Header, ProgressBar, StarRating } from '../components/common';
import QuestionView from '../components/QuestionView';

interface Result {
  qid: string;
  correct: boolean;
  stars: Stars;
}

const MAX_REQUEUE = 2;

export default function Quiz() {
  const { exam, session, setSession, answer, state, toggleFavorite, settings, setCursor } = useApp();
  const def = exam!.def;
  const base = `./exams/${def.id}/`;

  const initial = useMemo(
    () => (session?.ids ?? []).filter((id) => exam!.questions.some((q) => q.id === id)),
    // 세션이 바뀔 때만 다시 계산
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session],
  );
  const [queue, setQueue] = useState<string[]>(initial);
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [rated, setRated] = useState<Stars>();
  const [results, setResults] = useState<Result[]>([]);
  const [requeued, setRequeued] = useState<Record<string, number>>({});
  // 같은 순간에 두 번 평가·두 번 넘김을 막는 가드 (키보드 Enter + 클릭이 겹칠 때)
  const ratedAt = useRef(-1);
  const nextTimer = useRef<number>();

  useEffect(() => {
    setQueue(initial);
    setIdx(0);
    setSelected([]);
    setRevealed(false);
    setRated(undefined);
    setResults([]);
    setRequeued({});
    ratedAt.current = -1;
  }, [initial]);

  const q = exam!.byId.get(queue[idx]);
  const done = idx >= queue.length;
  const correct = q ? isCorrect(q, selected) : false;
  const cap = maxStars(correct, settings);

  const toggle = useCallback(
    (n: number) => {
      if (!q || revealed) return;
      const need = requiredAnswerCount(q);
      setSelected((s) => {
        if (s.includes(n)) return s.filter((x) => x !== n);
        if (need === 1) return [n];
        if (s.length >= need) return [...s.slice(1), n];
        return [...s, n];
      });
    },
    [q, revealed],
  );

  const submit = useCallback(() => {
    if (!q || selected.length !== requiredAnswerCount(q)) return;
    setRevealed(true);
  }, [q, selected]);

  const next = useCallback(() => {
    window.clearTimeout(nextTimer.current);
    setIdx((i) => i + 1);
    setSelected([]);
    setRevealed(false);
    setRated(undefined);
  }, []);

  const rate = useCallback(
    (s: Stars) => {
      if (!q || !revealed || rated || ratedAt.current === idx) return;
      ratedAt.current = idx;
      const stars = Math.min(s, cap) as Stars;
      answer(q, selected, correct, stars);
      setRated(stars);
      setResults((r) => [...r, { qid: q.id, correct, stars }]);
      if (session?.cursorKey) setCursor(session.cursorKey, Math.max(state.cursor[session.cursorKey] ?? 0, q.no));
      // ★1: 같은 세션 안에서 몇 문제 뒤에 다시
      if (stars === 1 && (requeued[q.id] ?? 0) < MAX_REQUEUE) {
        setRequeued((m) => ({ ...m, [q.id]: (m[q.id] ?? 0) + 1 }));
        setQueue((qq) => {
          const pos = Math.min(qq.length, idx + 5);
          return [...qq.slice(0, pos), q.id, ...qq.slice(pos)];
        });
      }
      if (settings.autoNext) nextTimer.current = window.setTimeout(next, 250);
    },
    [q, revealed, rated, cap, answer, selected, correct, session, idx, state.cursor, setCursor, requeued, settings.autoNext, next],
  );

  // 키보드: 1~5 보기 선택 / Enter 제출 / 제출 후 1~5 별점, Enter 다음
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      // 버튼에 포커스가 있을 때 Enter/Space는 그 버튼의 클릭으로만 처리
      if (e.target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ')) return;
      const n = Number(e.key);
      if (!revealed) {
        if (n >= 1 && n <= (q?.choices.length ?? 0)) toggle(n);
        else if (e.key === 'Enter') submit();
      } else if (!rated) {
        if (n >= 1 && n <= 5) rate(n as Stars);
        else if (e.key === 'Enter') rate(defaultStars(correct, settings));
      } else if (e.key === 'Enter' || e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [revealed, rated, q, toggle, submit, rate, next, correct, settings]);

  useEffect(() => () => window.clearTimeout(nextTimer.current), []);

  if (!session || !initial.length) {
    return (
      <div className="page">
        <Header title="문제 풀기" back={`e/${def.id}`} />
        <p className="muted">진행 중인 풀이가 없습니다. 홈에서 다시 시작해 주세요.</p>
        <a className="btn primary" href={`#/e/${def.id}`}>홈으로</a>
      </div>
    );
  }

  if (done || !q) return <Summary results={results} title={session.title} onRetry={(ids, t) => setSession({ title: t, ids })} />;

  const fav = state.progress[q.id]?.favorite;
  const prevStars = state.progress[q.id]?.lastStars;

  return (
    <div className="page quiz">
      <Header
        title={session.title}
        back={`e/${def.id}`}
        right={
          <button className={'icon-btn fav' + (fav ? ' on' : '')} onClick={() => toggleFavorite(q.id)} aria-label="즐겨찾기" aria-pressed={!!fav}>
            {fav ? '★' : '☆'}
          </button>
        }
      />
      <div className="quiz-progress">
        <span>
          {idx + 1} / {queue.length}
        </span>
        {prevStars && <span className="muted small">지난 평가 ★{prevStars}</span>}
      </div>
      <ProgressBar value={idx} max={queue.length} />

      <QuestionView q={q} def={def} base={base} selected={selected} onToggle={toggle} revealed={revealed} />

      <div className="action-bar">
        {!revealed ? (
          <button className="btn primary block" disabled={selected.length !== requiredAnswerCount(q)} onClick={submit}>
            {selected.length === requiredAnswerCount(q) ? '제출' : `${requiredAnswerCount(q) - selected.length}개 더 고르세요`}
          </button>
        ) : (
          <div className="rate-box">
            <div className={'verdict ' + (correct ? 'ok' : 'no')}>{correct ? '정답입니다' : '틀렸습니다'}</div>
            <StarRating max={cap} value={rated} onRate={rate} />
            {!correct && settings.capStarsWhenWrong && <p className="muted small center">틀린 문제는 별 2개까지 줄 수 있어요</p>}
            {!rated ? (
              <button className="btn link" onClick={() => rate(defaultStars(correct, settings))}>
                평가 건너뛰기 (★{defaultStars(correct, settings)})
              </button>
            ) : (
              !settings.autoNext && (
                <button className="btn primary block" onClick={next}>
                  다음 문제
                </button>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Summary({ results, title, onRetry }: { results: Result[]; title: string; onRetry: (ids: string[], title: string) => void }) {
  const { exam } = useApp();
  const def = exam!.def;
  // 같은 문제를 여러 번 풀었으면 마지막 결과 기준
  const last = new Map<string, Result>();
  for (const r of results) last.set(r.qid, r);
  const firstTry = new Map<string, Result>();
  for (const r of results) if (!firstTry.has(r.qid)) firstTry.set(r.qid, r);
  const total = firstTry.size;
  const correct = [...firstTry.values()].filter((r) => r.correct).length;
  const wrongIds = [...firstTry.values()].filter((r) => !r.correct).map((r) => r.qid);
  const lowIds = [...last.values()].filter((r) => r.stars <= 2).map((r) => r.qid);
  const dist = [1, 2, 3, 4, 5].map((s) => [...last.values()].filter((r) => r.stars === s).length);
  const maxD = Math.max(1, ...dist);

  return (
    <div className="page">
      <Header title="풀이 결과" back={`e/${def.id}`} />
      <section className="card center">
        <div className="muted small">{title}</div>
        <div className="big">
          {correct} <span className="muted">/ {total} 정답</span>
        </div>
        <div className="muted">정답률 {total ? Math.round((correct / total) * 100) : 0}% (처음 푼 결과 기준)</div>
      </section>
      <section className="card">
        <h3>별점 분포</h3>
        <div className="dist">
          {dist.map((n, i) => (
            <div key={i} className="dist-row">
              <span>★{i + 1}</span>
              <div className="bar">
                <div className={'bar-fill s' + (i + 1)} style={{ width: (n / maxD) * 100 + '%' }} />
              </div>
              <span className="n">{n}</span>
            </div>
          ))}
        </div>
      </section>
      <div className="stack">
        <button className="btn primary block" disabled={!wrongIds.length} onClick={() => onRetry(wrongIds, '틀린 문제 다시')}>
          틀린 문제 다시 풀기 ({wrongIds.length})
        </button>
        <button className="btn block" disabled={!lowIds.length} onClick={() => onRetry(lowIds, '★2 이하 다시')}>
          ★2 이하 다시 풀기 ({lowIds.length})
        </button>
        <a className="btn block" href={`#/e/${def.id}`}>
          홈으로
        </a>
      </div>
    </div>
  );
}
