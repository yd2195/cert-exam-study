import { useMemo, useState } from 'react';
import { useApp } from '../store';
import { go } from '../router';
import { BUCKETS, bucketQuestions, shuffle } from '../srs';
import { Header, ProgressBar, SourceNote } from '../components/common';
import HistoryResources from '../components/HistoryResources';

export default function ExamHome() {
  const { exam, state, setSession, setCursor } = useApp();
  const def = exam!.def;
  const qs = exam!.questions;
  const [cat, setCat] = useState<string>('all');
  const [count, setCount] = useState(20);
  const [mockId, setMockId] = useState(def.mockExams[0]?.id ?? '');

  const counts = useMemo(() => {
    const now = Date.now();
    return Object.fromEntries(BUCKETS.map((b) => [b.id, bucketQuestions(b.id, qs, state, now).length]));
  }, [qs, state]);

  const solved = qs.filter((q) => state.progress[q.id]?.attempts.length).length;
  const cats = def.categories.filter((c) => qs.some((q) => q.category === c.id));
  const pool = cat === 'all' ? qs : qs.filter((q) => q.category === cat);
  // 이어풀기: 마지막으로 푼 문항 번호 다음부터 (영상형을 켜고 꺼도 위치가 어긋나지 않음)
  const cursorKey = 'seqNo:' + cat;
  const lastNo = state.cursor[cursorKey] ?? 0;
  const resumeIdx = Math.max(0, pool.findIndex((q) => q.no > lastNo));
  const resuming = lastNo > 0 && pool.some((q) => q.no > lastNo);

  const start = (title: string, ids: string[], extra?: { cursorKey: string }) => {
    if (!ids.length) return alert('풀 문제가 없습니다.');
    setSession({ title, ids, ...extra });
    go(`e/${def.id}/quiz`);
  };

  const mockCount = (m: (typeof def.mockExams)[number]) =>
    m.composition.filter((s) => qs.some((q) => q.category === s.category)).reduce((n, s) => n + s.count, 0);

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
        {def.resources ? <label>회차 <select value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="all">전체 회차</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select></label> : <div className="seg" role="tablist" aria-label="유형">
          <button className={cat === 'all' ? 'on' : ''} onClick={() => setCat('all')}>
            전체
          </button>
          {cats.map((c) => (
            <button key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>
              {c.label}
            </button>
          ))}
        </div>}
        <div className="grid2">
          <button
            className="btn"
            onClick={() =>
{
              if (!resuming) setCursor(cursorKey, 0); // 끝까지 풀었으면 처음부터
              start(`순서대로 · ${catLabel}`, pool.slice(resuming ? resumeIdx : 0).map((q) => q.id), { cursorKey });
            }}
          >
            순서대로
              <small>{resuming ? `${pool[resumeIdx].originalNo ?? pool[resumeIdx].no}번부터 이어풀기` : `${pool.length}문항`}</small>
          </button>
          <div className="btn-split">
            <button className="btn" onClick={() => start(`랜덤 ${count}문항 · ${catLabel}`, shuffle(pool).slice(0, count).map((q) => q.id))}>
              랜덤
              <small>{Math.min(count, pool.length)}문항</small>
            </button>
            <select value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label="랜덤 문항 수">
              {[10, 20, 40, 100].map((n) => (
                <option key={n} value={n}>
                  {n}개
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="card">
        <h3>모의고사</h3>
        {def.resources ? <>
          <label>회차 <select value={mockId} onChange={(e) => setMockId(e.target.value)}>
            {def.mockExams.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select></label>
          <p className="muted small">50문항 · {def.mockExams[0]?.timeLimitMin}분 · 공식 순서·배점 · 점수별 인증 등급 판정</p>
          <a className="btn primary block" href={`#/e/${def.id}/mock/${mockId}`}>선택한 회차 풀기</a>
        </> :
        <div className="grid2">
          {def.mockExams.map((m) => (
            <a key={m.id} className="btn" href={`#/e/${def.id}/mock/${m.id}`}>
              {m.label}
              <small>
                {mockCount(m)}문항 · {m.timeLimitMin}분 · {m.passScore}점 합격
              </small>
            </a>
          ))}
        </div>}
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
      {def.resources && <HistoryResources def={def} questions={exam!.allQuestions} />}
    </div>
  );
}
