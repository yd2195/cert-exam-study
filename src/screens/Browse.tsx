import { useMemo, useState } from 'react';
import { useApp } from '../store';
import { go } from '../router';
import { Header } from '../components/common';
import QuestionList from '../components/QuestionList';

export default function Browse() {
  const { exam, setSession } = useApp();
  const def = exam!.def;
  const [text, setText] = useState('');
  const [cat, setCat] = useState('all');
  const items = useMemo(() => {
    const t = text.trim();
    const no = /^\d+$/.test(t) ? Number(t) : undefined;
    return exam!.questions.filter(
      (q) =>
        (cat === 'all' || q.category === cat) &&
        (!t || q.no === no || q.originalNo === no || q.question.includes(t) || q.searchText?.includes(t) || q.choices.some((c) => c.includes(t)) || q.explanation.includes(t)),
    );
  }, [exam, text, cat]);
  const cats = def.categories.filter((c) => exam!.questions.some((q) => q.category === c.id));

  return (
    <div className="page">
      <Header title="문제 찾기" back={`e/${def.id}`} />
      <input
        className="search"
        type="search"
        placeholder="문항 번호 또는 낱말"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {def.resources ? <label>회차 <select value={cat} onChange={(e) => setCat(e.target.value)}>
        <option value="all">전체 회차</option>
        {cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select></label> : <div className="seg">
        <button className={cat === 'all' ? 'on' : ''} onClick={() => setCat('all')}>전체</button>
        {cats.map((c) => (
          <button key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>{c.label}</button>
        ))}
      </div>}
      <p className="muted small">{items.length}문항</p>
      <QuestionList
        items={items}
        onOpen={(_, i) => {
          setSession({ title: '문제 찾기', ids: items.slice(i).map((q) => q.id) });
          go(`e/${def.id}/quiz`);
        }}
      />
    </div>
  );
}
