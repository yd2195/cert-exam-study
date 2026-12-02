import type { ExamDef, Question } from '../types';
import { categoryLabel } from '../store';
import { ZoomImage } from './common';

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥'];

export default function QuestionView({
  q,
  def,
  base,
  selected,
  onToggle,
  revealed,
  showExplanation = revealed,
}: {
  q: Question;
  def: ExamDef;
  /** 이미지 경로 앞부분 (./exams/<id>/) */
  base: string;
  selected: number[];
  onToggle?: (n: number) => void;
  revealed: boolean;
  showExplanation?: boolean;
}) {
  const need = q.answer.length;
  const cat = def.categories.find((c) => c.id === q.category);
  return (
    <article className="question">
      <div className="q-meta">
        <span className={'chip cat-' + q.category}>{categoryLabel(def, q.category)}</span>
        <span className="chip ghost">
          {q.choices.length}지{need}답
        </span>
        <span className="q-no">{q.no}번</span>
      </div>
      <h2 className="q-text">{q.question}</h2>

      {cat?.notice && (
        <p className="notice">
          🎬 {cat.notice}{' '}
          {def.sourceUrl && (
            <a href={def.sourceUrl} target="_blank" rel="noreferrer">
              홈페이지 열기
            </a>
          )}
        </p>
      )}

      {(q.images?.length || q.situation?.length) && (
        <div className="q-figure">
          {q.images?.map((src) => <ZoomImage key={src} src={base + src} alt={`${q.no}번 문제 그림`} />)}
          {q.situation && (
            <ul className="situation">
              {q.situation.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {need > 1 && !revealed && <p className="pick-hint">정답 {need}개를 고르세요</p>}

      <ol className="choices">
        {q.choices.map((c, i) => {
          const n = i + 1;
          const isSel = selected.includes(n);
          const isAns = q.answer.includes(n);
          let cls = 'choice';
          if (isSel) cls += ' sel';
          if (revealed && isAns) cls += ' ans';
          if (revealed && isSel && !isAns) cls += ' wrong';
          return (
            <li key={n}>
              <button type="button" className={cls} disabled={revealed || !onToggle} onClick={() => onToggle?.(n)}>
                <span className="num">{CIRCLED[i]}</span>
                <span className="txt">{c}</span>
                {revealed && isAns && <span className="mark">정답</span>}
              </button>
            </li>
          );
        })}
      </ol>

      {showExplanation && (
        <section className="explain">
          <div className="explain-ans">
            정답 {q.answer.map((a) => CIRCLED[a - 1]).join(' ')}
          </div>
          {q.explanation && <p>{q.explanation}</p>}
          {q.explanationImages?.map((src) => <img key={src} className="exp-img" src={base + src} alt="해설 그림" />)}
        </section>
      )}
    </article>
  );
}
