import { useCallback, useEffect, useMemo, useState } from 'react';
import { categoryLabel, useApp } from '../store';
import { go } from '../router';
import { isCorrect, shuffle, requiredAnswerCount } from '../srs';
import type { MockExamDef, Question, Stars } from '../types';
import { Header } from '../components/common';
import QuestionView from '../components/QuestionView';

interface Item {
  q: Question;
  points: number;
}

function buildMock(def: MockExamDef, pool: Question[]): { items: Item[]; skipped: string[] } {
  const used = new Set<string>();
  const items: Item[] = [];
  const skipped: string[] = [];
  for (const slot of def.composition) {
    const cands = pool.filter(
      (q) => q.category === slot.category && !used.has(q.id) && (!slot.answerCount || q.answer.length === slot.answerCount),
    );
    if (!cands.length) {
      skipped.push(slot.category);
      continue;
    }
    for (const q of (def.preserveOrder ? [...cands].sort((a, b) => a.no - b.no) : shuffle(cands)).slice(0, slot.count)) {
      used.add(q.id);
      items.push({ q, points: def.useQuestionPoints ? (q.points ?? slot.points) : slot.points });
    }
  }
  return { items, skipped };
}

export default function MockExam({ mockId }: { mockId?: string }) {
  const { exam, settings } = useApp();
  const def = exam!.def;
  const mock = def.mockExams.find((m) => m.id === mockId);
  const [started, setStarted] = useState(false);
  const [seed, setSeed] = useState(0);

  if (!mock) return <div className="page"><p>모의고사를 찾을 수 없습니다.</p></div>;

  const optional = def.categories.filter((c) => c.optional);
  if (!started) {
    return (
      <div className="page">
        <Header title={`모의고사 · ${mock.label}`} back={`e/${def.id}`} />
        <section className="card">
          <h3>시험 안내</h3>
          <ul className="plain">
            <li>
              문항 구성:{' '}
              {mock.composition
                .map((s) => `${categoryLabel(def, s.category)}${s.answerCount === 2 ? '(2답)' : ''} ${s.count}문항${mock.useQuestionPoints ? ' · 공식 문항별 1~3점' : `×${s.points}점`}`)
                .join(', ')}
            </li>
            <li>제한시간 {mock.timeLimitMin}분 · {mock.passScore}점 이상 합격</li>
            {mock.gradeThresholds && <li>{mock.gradeThresholds.map((g) => `${g.score}점 이상 ${g.label}`).join(' · ')}</li>}
            {optional.map((c) => (
              <li key={c.id}>
                {c.label}:{' '}
                {settings.optionalCategories[c.id] ? (
                  <b>포함</b>
                ) : (
                  <>
                    <b>제외</b> — 제외한 배점을 빼고 100점 만점으로 환산합니다. (설정에서 바꿀 수 있어요)
                  </>
                )}
              </li>
            ))}
            <li>제출하면 채점 결과와 해설을 볼 수 있고, 틀린 문제는 오답노트에 들어갑니다.</li>
          </ul>
        </section>
        <button className="btn primary block" onClick={() => (setSeed((s) => s + 1), setStarted(true))}>
          시작하기
        </button>
        <a className="btn block" href="#/settings">설정</a>
      </div>
    );
  }
  return <MockRun key={seed} mock={mock} onRestart={() => setSeed((s) => s + 1)} />;
}

function MockRun({ mock, onRestart }: { mock: MockExamDef; onRestart: () => void }) {
  const { exam, answer, state, addMock, settings, setSession } = useApp();
  const def = exam!.def;
  const base = `./exams/${def.id}/`;
  const { items } = useMemo(() => buildMock(mock, exam!.questions), [mock, exam]);
  const [answers, setAnswers] = useState<number[][]>(() => items.map(() => []));
  const [idx, setIdx] = useState(0);
  const [endAt] = useState(() => Date.now() + mock.timeLimitMin * 60_000);
  const [now, setNow] = useState(Date.now());
  const [finished, setFinished] = useState(false);
  const [review, setReview] = useState<number>();

  const remain = Math.max(0, endAt - now);

  const finish = useCallback(() => {
    if (finished) return;
    setFinished(true);
    let earned = 0;
    let possible = 0;
    let nCorrect = 0;
    items.forEach((it, i) => {
      possible += it.points;
      const ok = isCorrect(it.q, answers[i]);
      if (ok) {
        earned += it.points;
        nCorrect++;
      }
      // 답하지 않은 문항은 학습 기록에 남기지 않는다 (점수에서만 오답 처리)
      if (!answers[i].length) return;
      // 모의고사는 별점 대신 기본값: 맞힘 -> 기존 별점 유지(없으면 ★3), 틀림 -> ★1
      const prev = state.progress[it.q.id]?.lastStars;
      const stars: Stars = ok ? (prev ?? 3) : 1;
      answer(it.q, answers[i], ok, stars);
    });
    const score = possible ? Math.round((earned / possible) * 100) : 0;
    addMock({
      at: Date.now(),
      mockId: mock.id,
      score,
      passed: score >= mock.passScore,
      correct: nCorrect,
      total: items.length,
      videoIncluded: !!settings.optionalCategories.video,
    });
    window.scrollTo(0, 0);
  }, [finished, items, answers, state.progress, answer, addMock, mock, settings.optionalCategories.video]);

  useEffect(() => {
    if (finished) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [finished]);

  useEffect(() => {
    if (!finished && remain === 0) finish();
  }, [remain, finished, finish]);

  useEffect(() => {
    if (finished) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [finished]);

  const toggle = (n: number) => {
    const need = requiredAnswerCount(items[idx].q);
    setAnswers((all) => {
      const s = all[idx];
      const nextSel = s.includes(n) ? s.filter((x) => x !== n) : need === 1 ? [n] : s.length >= need ? [...s.slice(1), n] : [...s, n];
      return all.map((a, i) => (i === idx ? nextSel : a));
    });
  };

  if (!items.length) return <div className="page"><p>출제할 문제가 없습니다.</p></div>;

  if (finished) {
    if (review !== undefined) {
      const it = items[review];
      return (
        <div className="page">
          <Header title={`${review + 1}번 해설`} right={<button className="btn small" onClick={() => setReview(undefined)}>결과로</button>} />
          <QuestionView q={it.q} def={def} base={base} selected={answers[review]} revealed />
          <div className="grid2">
            <button className="btn" disabled={review === 0} onClick={() => setReview(review - 1)}>이전</button>
            <button className="btn" disabled={review === items.length - 1} onClick={() => setReview(review + 1)}>다음</button>
          </div>
        </div>
      );
    }
    const res = items.map((it, i) => isCorrect(it.q, answers[i]));
    const possible = items.reduce((s, it) => s + it.points, 0);
    const earned = items.reduce((s, it, i) => s + (res[i] ? it.points : 0), 0);
    const score = Math.round((earned / possible) * 100);
    const passed = score >= mock.passScore;
    const byCat = new Map<string, { e: number; p: number; c: number; n: number }>();
    items.forEach((it, i) => {
      const k = it.q.category;
      const v = byCat.get(k) ?? { e: 0, p: 0, c: 0, n: 0 };
      v.p += it.points;
      v.n++;
      if (res[i]) {
        v.e += it.points;
        v.c++;
      }
      byCat.set(k, v);
    });
    const wrongIds = items.filter((_, i) => !res[i]).map((it) => it.q.id);
    return (
      <div className="page">
        <Header title={`모의고사 결과 · ${mock.label}`} back={`e/${def.id}`} />
        <section className={'card center result ' + (passed ? 'pass' : 'fail')}>
          <div className="big">{score}점</div>
          <div className="verdict-lg">{mock.gradeThresholds ? (mock.gradeThresholds.find((g) => score >= g.score)?.label ?? '인증 기준 미달') : passed ? '합격' : '불합격'}</div>
          <div className="muted small">
            {mock.passScore}점 이상 합격 · {res.filter(Boolean).length}/{items.length}문항 정답
            {possible !== 100 && ` · ${possible}점 만점을 100점으로 환산`}
          </div>
        </section>
        <section className="card">
          <h3>유형별</h3>
          <table className="tbl">
            <tbody>
              {[...byCat.entries()].map(([k, v]) => (
                <tr key={k}>
                  <td>{categoryLabel(def, k)}</td>
                  <td>
                    {v.c}/{v.n}문항
                  </td>
                  <td>
                    {v.e}/{v.p}점
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="card">
          <h3>문항별 (눌러서 해설 보기)</h3>
          <div className="nav-grid">
            {items.map((_, i) => (
              <button key={i} className={'cell ' + (res[i] ? 'ok' : 'no')} onClick={() => setReview(i)}>
                {i + 1}
              </button>
            ))}
          </div>
        </section>
        <div className="stack">
          <button
            className="btn primary block"
            disabled={!wrongIds.length}
            onClick={() => {
              setSession({ title: '모의고사 틀린 문제', ids: wrongIds });
              go(`e/${def.id}/quiz`);
            }}
          >
            틀린 문제 별점 매기며 다시 풀기 ({wrongIds.length})
          </button>
          <button className="btn block" onClick={onRestart}>새 모의고사</button>
          <a className="btn block" href={`#/e/${def.id}`}>홈으로</a>
        </div>
      </div>
    );
  }

  const it = items[idx];
  const answeredN = answers.filter((a, i) => a.length === requiredAnswerCount(items[i].q)).length;
  const mm = Math.floor(remain / 60000);
  const ss = Math.floor((remain % 60000) / 1000);

  return (
    <div className="page quiz">
      <Header
        title={`모의고사 · ${mock.label}`}
        back={`e/${def.id}`}
        confirmLeave="모의고사를 그만둘까요? 지금까지 고른 답은 저장되지 않습니다."
        right={<span className={'timer' + (remain < 5 * 60000 ? ' warn' : '')}>{mm}:{String(ss).padStart(2, '0')}</span>}
      />
      <div className="quiz-progress">
        <span>
          {idx + 1} / {items.length} · {it.points}점
        </span>
        <span className="muted small">답한 문항 {answeredN}</span>
      </div>
      <QuestionView q={it.q} def={def} base={base} selected={answers[idx]} onToggle={toggle} revealed={false} />
      <div className="grid2">
        <button className="btn" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>이전</button>
        {idx < items.length - 1 ? (
          <button className="btn primary" onClick={() => setIdx(idx + 1)}>다음</button>
        ) : (
          <button
            className="btn primary"
            onClick={() => {
              const left = items.length - answeredN;
              if (!left || confirm(`답하지 않은 문항이 ${left}개 있습니다. 제출할까요?`)) finish();
            }}
          >
            제출
          </button>
        )}
      </div>
      <details className="card">
        <summary>문항 이동 · 제출</summary>
        <div className="nav-grid">
          {items.map((x, i) => (
            <button
              key={i}
              className={'cell' + (answers[i].length === requiredAnswerCount(x.q) ? ' done' : '') + (i === idx ? ' cur' : '')}
              onClick={() => setIdx(i)}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <button
          className="btn block"
          onClick={() => {
            const left = items.length - answeredN;
            if (confirm(left ? `답하지 않은 문항이 ${left}개 있습니다. 제출할까요?` : '제출할까요?')) finish();
          }}
        >
          지금 제출
        </button>
      </details>
    </div>
  );
}
