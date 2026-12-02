import { useRef, useState } from 'react';
import { useApp } from '../store';
import { exportAll, importAll, loadExamState, resetExam } from '../storage';
import { Header, ProgressBar } from '../components/common';
import { downloadForOffline } from '../offline';
import type { Settings } from '../types';

export default function SettingsScreen() {
  const { settings, setSettings, exams, exam, replaceState } = useApp();
  const file = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setSettings({ ...settings, [k]: v });
  const back = exam ? `e/${exam.def.id}` : '';
  const optional = exam?.def.categories.filter((c) => c.optional) ?? [{ id: 'video', label: '영상형' }];
  const readyIds = exams.filter((e) => e.status === 'ready').map((e) => e.id);
  const [dl, setDl] = useState<{ done: number; total: number; msg?: string }>();

  const doDownload = async () => {
    if (!exam) return;
    setDl({ done: 0, total: 1 });
    try {
      const r = await downloadForOffline(exam.def.id, exam.allQuestions, (done, total) => setDl({ done, total }));
      setDl({ done: 1, total: 1, msg: r.failed ? `${r.ok}개 받음, ${r.failed}개 실패 — 다시 눌러 주세요.` : `완료: ${r.ok}개 파일을 받았습니다. 이제 인터넷 없이도 풀 수 있어요.` });
    } catch (e) {
      setDl({ done: 0, total: 1, msg: e instanceof Error ? e.message : String(e) });
    }
  };

  const doExport = () => {
    const data = exportAll(readyIds);
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `검정시험학습-백업-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const doImport = async (f: File) => {
    try {
      const ids = importAll(JSON.parse(await f.text()));
      if (exam && ids.includes(exam.def.id)) replaceState(loadExamState(exam.def.id));
      alert('기록을 가져왔습니다. 화면을 새로 고칩니다.');
      location.reload();
    } catch (e) {
      alert('가져오기 실패: ' + (e instanceof Error ? e.message : e));
    }
  };

  return (
    <div className="page">
      <Header title="설정" back={back} />

      <section className="card">
        <h3>출제 범위</h3>
        {optional.map((c) => (
          <label key={c.id} className="toggle">
            <span>
              <strong>{c.label} 문제 포함</strong>
              <small>
                영상은 문제은행 PDF에 없어 문제·보기·해설만 보여 줍니다. 끄면 풀이·보관함·모의고사에서 모두 빠지고, 모의고사는 나머지 배점으로
                100점 환산합니다.
              </small>
            </span>
            <input
              type="checkbox"
              checked={!!settings.optionalCategories[c.id]}
              onChange={(e) => set('optionalCategories', { ...settings.optionalCategories, [c.id]: e.target.checked })}
            />
          </label>
        ))}
      </section>

      <section className="card">
        <h3>별점·복습</h3>
        <label className="toggle">
          <span>
            <strong>틀린 문제는 별점 최대 2개</strong>
            <small>틀렸는데 높은 별점을 줘서 복습에서 빠지는 일을 막습니다.</small>
          </span>
          <input type="checkbox" checked={settings.capStarsWhenWrong} onChange={(e) => set('capStarsWhenWrong', e.target.checked)} />
        </label>
        <label className="toggle">
          <span>
            <strong>별점 누르면 바로 다음 문제</strong>
          </span>
          <input type="checkbox" checked={settings.autoNext} onChange={(e) => set('autoNext', e.target.checked)} />
        </label>
        <label className="toggle">
          <span>
            <strong>오답노트 졸업 기준</strong>
            <small>연속으로 맞혀야 오답노트에서 빠집니다.</small>
          </span>
          <select value={settings.graduateStreak} onChange={(e) => set('graduateStreak', Number(e.target.value))}>
            {[1, 2, 3].map((n) => (
              <option key={n} value={n}>
                {n}회 연속
              </option>
            ))}
          </select>
        </label>
        <table className="tbl small">
          <tbody>
            <tr><td>★1 전혀 모름</td><td>같은 풀이 안에서 몇 문제 뒤 다시</td></tr>
            <tr><td>★2 헷갈림</td><td>1일 뒤 복습</td></tr>
            <tr><td>★3 대체로 기억</td><td>3일 뒤 복습</td></tr>
            <tr><td>★4 확실히 앎</td><td>7일 뒤 복습</td></tr>
            <tr><td>★5 완벽</td><td>21일 뒤 복습</td></tr>
          </tbody>
        </table>
      </section>

      <section className="card">
        <h3>화면</h3>
        <label className="toggle">
          <span><strong>글자 크기</strong></span>
          <select value={settings.fontScale} onChange={(e) => set('fontScale', e.target.value as Settings['fontScale'])}>
            <option value="sm">작게</option>
            <option value="md">보통</option>
            <option value="lg">크게</option>
          </select>
        </label>
        <label className="toggle">
          <span><strong>테마</strong></span>
          <select value={settings.theme} onChange={(e) => set('theme', e.target.value as Settings['theme'])}>
            <option value="system">기기 설정 따라감</option>
            <option value="light">밝게</option>
            <option value="dark">어둡게</option>
          </select>
        </label>
      </section>

      {exam && (
        <section className="card">
          <h3>오프라인 사용</h3>
          <p className="muted small">
            {exam.def.title}의 문제와 그림을 미리 받아 두면 인터넷이 없어도 모든 문제를 풀 수 있습니다. 한국사는 이미지가 많아 시간이 걸릴 수 있습니다. 와이파이에서 받는 것을 권합니다.
          </p>
          {dl && !dl.msg && <ProgressBar value={dl.done} max={dl.total} />}
          {dl?.msg && <p className="small">{dl.msg}</p>}
          <button className="btn block" disabled={!!dl && !dl.msg} onClick={doDownload}>
            {dl && !dl.msg ? `받는 중… ${dl.done}/${dl.total}` : '오프라인용 데이터 받기'}
          </button>
        </section>
      )}

      <section className="card">
        <h3>기록 관리</h3>
        <p className="muted small">기록은 이 기기의 브라우저에만 저장됩니다. 기기를 바꾸거나 브라우저 데이터를 지우기 전에 내보내 두세요.</p>
        <div className="grid2">
          <button className="btn" onClick={doExport}>내보내기</button>
          <button className="btn" onClick={() => file.current?.click()}>가져오기</button>
        </div>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])} />
        {exam && (
          <button
            className="btn danger block"
            onClick={() => {
              if (confirm(`${exam.def.title} 학습 기록을 모두 지울까요? 되돌릴 수 없습니다.`)) {
                resetExam(exam.def.id);
                replaceState({ progress: {}, mocks: [], cursor: {} });
              }
            }}
          >
            {exam.def.title} 기록 초기화
          </button>
        )}
      </section>
      <p className="muted small center">검정시험 학습 v0.1 · 기록은 서버로 전송되지 않습니다.</p>
    </div>
  );
}
