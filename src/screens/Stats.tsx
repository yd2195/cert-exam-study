import { useApp } from '../store';
import { Header, ProgressBar } from '../components/common';

const DAY = 86_400_000;

export default function Stats() {
  const { exam, state } = useApp();
  const def = exam!.def;
  const qs = exam!.questions;

  const cats = def.categories
    .filter((c) => qs.some((q) => q.category === c.id))
    .map((c) => {
      const list = qs.filter((q) => q.category === c.id);
      const solved = list.filter((q) => state.progress[q.id]?.attempts.length);
      const attempts = solved.flatMap((q) => state.progress[q.id].attempts);
      const correct = attempts.filter((a) => a.correct).length;
      return { ...c, total: list.length, solved: solved.length, rate: attempts.length ? Math.round((correct / attempts.length) * 100) : undefined };
    });

  const stars = [1, 2, 3, 4, 5].map((s) => qs.filter((q) => state.progress[q.id]?.lastStars === s).length);
  const maxS = Math.max(1, ...stars);
  const rated = stars.reduce((a, b) => a + b, 0);
  const strong = stars[2] + stars[3] + stars[4];

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 7 }, (_, i) => {
    const start = today.getTime() - (6 - i) * DAY;
    let n = 0;
    for (const p of Object.values(state.progress)) for (const a of p.attempts) if (a.at >= start && a.at < start + DAY) n++;
    return { label: new Date(start).toLocaleDateString('ko-KR', { weekday: 'short' }), n };
  });
  const maxD = Math.max(1, ...days.map((d) => d.n));

  const mocks = state.mocks.slice(-10);
  const recent = state.mocks.slice(-3);
  const avg = recent.length ? Math.round(recent.reduce((s, m) => s + m.score, 0) / recent.length) : undefined;

  return (
    <div className="page">
      <Header title="학습 현황" back={`e/${def.id}`} />

      <section className="card">
        <h3>준비 상태</h3>
        <div className="kpis">
          <div>
            <div className="muted small">★3 이상 문항</div>
            <div className="big">{qs.length ? Math.round((strong / qs.length) * 100) : 0}%</div>
          </div>
          <div>
            <div className="muted small">최근 모의고사 평균</div>
            <div className="big">{avg ?? '–'}{avg !== undefined && <span className="muted">점</span>}</div>
          </div>
        </div>
        <p className="muted small">전체 문항 중 별 3개 이상으로 평가한 비율과 최근 3회 모의고사 평균입니다.</p>
      </section>

      <section className="card">
        <h3>유형별 진도·정답률</h3>
        {cats.map((c) => (
          <div key={c.id} className="cat-row">
            <div className="cat-row-head">
              <span>{c.label}</span>
              <span className="muted small">
                {c.solved}/{c.total} · 정답률 {c.rate ?? '–'}{c.rate !== undefined && '%'}
              </span>
            </div>
            <ProgressBar value={c.solved} max={c.total} />
          </div>
        ))}
      </section>

      <section className="card">
        <h3>별점 분포 <span className="muted small">({rated}문항 평가)</span></h3>
        <div className="dist">
          {stars.map((n, i) => (
            <div key={i} className="dist-row">
              <span>★{i + 1}</span>
              <div className="bar">
                <div className={'bar-fill s' + (i + 1)} style={{ width: (n / maxS) * 100 + '%' }} />
              </div>
              <span className="n">{n}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h3>최근 7일 풀이 수</h3>
        <div className="cols">
          {days.map((d, i) => (
            <div key={i} className="col">
              <span className="n">{d.n || ''}</span>
              <div className="col-bar" style={{ height: (d.n / maxD) * 80 + 2 + 'px' }} />
              <span className="muted small">{d.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h3>모의고사 기록</h3>
        {!mocks.length && <p className="muted">아직 기록이 없습니다.</p>}
        <table className="tbl">
          <tbody>
            {[...mocks].reverse().map((m, i) => (
              <tr key={i}>
                <td>{new Date(m.at).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' })}</td>
                <td>{def.mockExams.find((x) => x.id === m.mockId)?.label ?? m.mockId}</td>
                <td>{m.score}점</td>
                <td className={m.passed ? 'ok' : 'no'}>{m.passed ? '합격' : '불합격'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
