import { useMemo, useState } from 'react';
import { useApp } from '../store';
import { go } from '../router';
import { BUCKETS, bucketQuestions, shuffle, type BucketId } from '../srs';
import { Header } from '../components/common';
import QuestionList from '../components/QuestionList';

export default function BucketView({ bucket }: { bucket?: string }) {
  const { exam, state, setSession } = useApp();
  const def = exam!.def;
  const b = BUCKETS.find((x) => x.id === bucket);
  const [cat, setCat] = useState('all');
  const all = useMemo(() => (b ? bucketQuestions(b.id as BucketId, exam!.questions, state) : []), [b, exam, state]);
  const items = cat === 'all' ? all : all.filter((q) => q.category === cat);
  const cats = def.categories.filter((c) => all.some((q) => q.category === c.id));

  if (!b) return <div className="page"><p>보관함을 찾을 수 없습니다.</p></div>;

  const start = (ids: string[], title: string) => {
    if (!ids.length) return;
    setSession({ title, ids });
    go(`e/${def.id}/quiz`);
  };

  return (
    <div className="page">
      <Header title={b.label} back={`e/${def.id}`} />
      <p className="muted">{b.desc}</p>
      {cats.length > 1 && (
        <div className="seg">
          <button className={cat === 'all' ? 'on' : ''} onClick={() => setCat('all')}>
            전체 {all.length}
          </button>
          {cats.map((c) => (
            <button key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>
              {c.label} {all.filter((q) => q.category === c.id).length}
            </button>
          ))}
        </div>
      )}
      <div className="grid2">
        <button className="btn primary" disabled={!items.length} onClick={() => start(items.map((q) => q.id), b.label)}>
          순서대로 풀기 ({items.length})
        </button>
        <button className="btn" disabled={!items.length} onClick={() => start(shuffle(items).map((q) => q.id), b.label + ' · 섞어서')}>
          섞어서 풀기
        </button>
      </div>
      <QuestionList items={items} onOpen={(_, i) => start(items.slice(i).map((q) => q.id), b.label)} />
    </div>
  );
}
