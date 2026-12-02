import { useMemo, useState } from 'react';
import { useApp } from '../store';
import { go } from '../router';
import { BUCKETS, bucketQuestions, shuffle } from '../srs';
import { Header, ProgressBar, SourceNote } from '../components/common';

export default function ExamHome() {
  const { exam, state, setSession } = useApp();
  const def = exam!.def;
  const qs = exam!.questions;
  const [cat, setCat] = useState<string>('all');
  const [count, setCount] = useState(20);

  const counts = useMemo(() => {
    const now = Date.now();
    return Object.fromEntries(BUCKETS.map((b) => [b.id, bucketQuestions(b.id, qs, state, now).length]));
  }, [qs, state]);

  const solved = qs.filter((q) => state.progress[q.id]?.attempts.length).length;
  const cats = def.categories.filter((c) => qs.some((q) => q.category === c.id));
  const pool = cat === 'all' ? qs : qs.filter((q) => q.category === cat);
  const cursorKey = 'seq:' + cat;
  const cursor = Math.min(state.cursor[cursorKey] ?? 0, pool.length);

  const start = (title: string, ids: string[], extra?: { cursorKey: string; cursorBase: number }) => {
    if (!ids.length) return alert('풀 문제가 없습니다.');
    setSession({ title, ids, ...extra });
    go(`e/${def.id}/quiz`);
  };

  const catLabel = cat === 'all' ? '전체' : cats.find((c) => c.id === cat)?.label;

  return (
    <div className="page">
      <Header title={def.title} back="" right={<a className="icon-btn" href="#/settings" aria-label="설정">⚙</a>} />

      <section className="card hero">
        <div className="hero-row">
          <div>
            <div className="muted small">진도</div>
            <div className="big">
              {solved}
              <span className="muted"> / {qs.length}</span>
            </div>
          </div>
          <button
            className="btn primary"
            disabled={!counts.due}
            onClick={() => start('오늘의 복습', bucketQuestions('due', qs, state).map((q) => q.id))}
          >
            오늘의 복습 {counts.due}문제
          </button>
        </div>
        <ProgressBar value={solved} max={qs.length} />
      </section>

      <section className="card">
        <h3>문제 풀기</h3>
        <div className="seg" role="tablist" aria-label="유형">
          <button className={cat === 'all' ? 'on' : ''} onClick={() => setCat('all')}>
            전체
          </button>
          {cats.map((c) => (
            <button key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
        <div className="grid2">
          <button
            className="btn"
            onClick={() =>
              start(`순서대로 · ${catLabel}`, pool.slice(cursor >= pool.length ? 0 : cursor).map((q) => q.id), {
                cursorKey,
                cursorBase: cursor >= pool.length ? 0 : cursor,
              })
            }
          >
            순서대로
            <small>{cursor > 0 && cursor < pool.length ? `${pool[cursor].no}번부터 이어풀기` : `${pool.length}문항`}</small>
          </button>
          <button className="btn" onClick={() => start(`랜덤 ${count}문항 · ${catLabel}`, shuffle(pool).slice(0, count).map((q) => q.id))}>
            랜덤
            <small>
              <select
                value={count}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => setCount(Number(e.target.value))}
                aria-label="문항 수"
              >
                {[10, 20, 40, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}문항
                  </option>
                ))}
              </select>
            </small>
          </button>
        </div>
      </section>

      <section className="card">
        <h3>모의고사</h3>
        <div className="grid2">
          {def.mockExams.map((m) => (
            <a key={m.id} className="btn" href={`#/e/${def.id}/mock/${m.id}`}>
              {m.label}
              <small>
                40문항 · {m.timeLimitMin}분 · {m.passScore}점 합격
              </small>
            </a>
          ))}
        </div>
      </section>

      <section className="card">
        <h3>보관함</h3>
        <ul className="bucket-list">
          {BUCKETS.map((b) => (
            <li key={b.id}>
              <a href={`#/e/${def.id}/bucket/${b.id}`}>
                <span>
                  <strong>{b.label}</strong>
                  <small>{b.desc}</small>
                </span>
                <span className="count">{counts[b.id]}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid2">
        <a className="btn" href={`#/e/${def.id}/stats`}>
          📊 학습 현황
        </a>
        <a className="btn" href={`#/e/${def.id}/browse`}>
          🔎 문제 찾기
        </a>
      </div>

      <SourceNote text={def.source} url={def.sourceUrl} />
    </div>
  );
}
