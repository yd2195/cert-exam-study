import { useApp } from '../store';
import { Header } from '../components/common';

export default function ExamSelect() {
  const { exams } = useApp();
  return (
    <div className="page">
      <Header title="검정시험 학습" right={<a className="icon-btn" href="#/settings" aria-label="설정">⚙</a>} />
      <p className="lead">풀고, 틀린 문제와 헷갈리는 문제(★2 이하)를 골라 다시 푸는 검정시험 학습 앱입니다.</p>
      <div className="exam-list">
        {exams.map((e) =>
          e.status === 'ready' ? (
            <a key={e.id} className="exam-card" href={`#/e/${e.id}`}>
              <strong>{e.title}</strong>
              <span>{e.subtitle}</span>
            </a>
          ) : (
            <div key={e.id} className="exam-card disabled" aria-disabled>
              <strong>{e.title}</strong>
              <span>{e.subtitle}</span>
            </div>
          ),
        )}
        {!exams.length && <p className="muted">시험 목록을 불러오는 중…</p>}
      </div>
    </div>
  );
}
