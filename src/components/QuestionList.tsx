import { useState } from 'react';
import { categoryLabel, useApp } from '../store';
import type { Question } from '../types';
import { StarBadge } from './common';

const PAGE = 50;

export default function QuestionList({ items, onOpen }: { items: Question[]; onOpen: (q: Question, i: number) => void }) {
  const { exam, state } = useApp();
  const def = exam!.def;
  const [shown, setShown] = useState(PAGE);
  if (!items.length) return <p className="muted center">해당하는 문제가 없습니다.</p>;
  return (
    <>
      <ul className="q-list">
        {items.slice(0, shown).map((q, i) => {
          const p = state.progress[q.id];
          return (
            <li key={q.id}>
              <button onClick={() => onOpen(q, i)}>
                <span className="q-list-no">{q.originalNo ?? q.no}</span>
                <span className="q-list-text">
                  {q.question}
                  <small>
                    {categoryLabel(def, q.category)}
                    {p?.attempts.length ? ` · ${p.attempts.length}회 풀이` : ''}
                    {p?.wrongCount ? ` · 오답 ${p.wrongCount}` : ''}
                    {p?.favorite ? ' · ★즐겨찾기' : ''}
                  </small>
                </span>
                <StarBadge stars={p?.lastStars} />
              </button>
            </li>
          );
        })}
      </ul>
      {shown < items.length && (
        <button className="btn block" onClick={() => setShown(shown + PAGE)}>
          더 보기 ({items.length - shown}개 남음)
        </button>
      )}
    </>
  );
}
