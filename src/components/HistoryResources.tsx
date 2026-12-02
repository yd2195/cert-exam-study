import { useState } from 'react';
import type { ExamDef, Question } from '../types';

const base = 'https://www.historyexam.go.kr';
const link = (page: string) => `${base}/pageLink.do?link=${page}`;

export default function HistoryResources({ def, questions }: { def: ExamDef; questions: Question[] }) {
  const resources = def.resources ?? [];
  const [round, setRound] = useState(resources[0]?.round);
  const resource = resources.find((r) => r.round === round);
  const answers = questions.filter((q) => q.category === `round-${round}`).sort((a, b) => a.no - b.no);
  const advanced = def.id.endsWith('advanced');
  return <>
    <section className="card">
      <h3>시험 안내 · {advanced ? '심화' : '기본'}</h3>
      <p>50문항 · {advanced ? '5지선다 · 80분' : '4지선다 · 70분'} · 문항별 1~3점, 총 100점</p>
      <p>80점 이상 {advanced ? '1' : '4'}급 · 70~79점 {advanced ? '2' : '5'}급 · 60~69점 {advanced ? '3' : '6'}급</p>
      <details>
        <summary>준비물·응시 규정 확인</summary>
        <p className="muted small">2026-12-02 공식 안내 확인. 응시 전 해당 회차의 최신 응시요강도 확인하세요.</p>
        <ul className="plain">
          <li>응시료: 심화 27,000원 / 기본 22,000원. <a href={link('apyexmInfo')} target="_blank" rel="noreferrer">시간·준비물</a></li>
          <li>수험표와 인정 신분증을 준비합니다. 개인 필기구는 반입·사용할 수 없고, 컴퓨터용 수성사인펜·수정테이프는 시험장에서 제공합니다.</li>
          <li>초등학생은 수험표, 중·고등학생은 사진이 있는 학생증·청소년증 등 인정 신분증을 확인하세요. 신분증 사본·휴대전화 사진·대학생 학생증은 인정되지 않습니다. <a href={link('sclpstRegltn')} target="_blank" rel="noreferrer">신분증 규정 전체</a></li>
          <li>전자기기와 부정행위에 관한 제한·처분은 <a href={link('instcRegltn')} target="_blank" rel="noreferrer">부정행위자 등 처리 규정</a>을 확인하세요.</li>
          <li>다음 회차로 연기할 수 없습니다. 취소 시점에 따라 전액·반액 환불 기간이 다르며, 미응시는 환불되지 않습니다. <a href={link('canclRegltn')} target="_blank" rel="noreferrer">회차별 취소·환불 규정</a></li>
        </ul>
        <p><a href={link('examGuideline')} target="_blank" rel="noreferrer">시험 요강</a> · <a href={link('examSchedule')} target="_blank" rel="noreferrer">시행 일정</a> · <a href={`${base}/pst/list.do?bbs=noti`} target="_blank" rel="noreferrer">공지·이의 심사 결과</a></p>
      </details>
    </section>
    <section className="card">
      <h3>공식 문제지·정답표</h3>
      <p className="muted small">공식 자료실 1~4페이지에서 수집한 {resources.length}개 시험입니다. 기본 시험은 시행한 회차에만 있습니다. PDF는 공식 사이트에서 열립니다.</p>
      <label>회차 <select value={round} onChange={(e) => setRound(Number(e.target.value))}>
        {resources.map((r) => <option key={r.round} value={r.round}>제{r.round}회 · {r.date}</option>)}
      </select></label>
      {resource && <>
        <div className="grid2 resource-links">
          <a className="btn" href={resource.questionUrl} target="_blank" rel="noreferrer">문제지 PDF</a>
          <a className="btn" href={resource.answerUrl} target="_blank" rel="noreferrer">정답표 PDF</a>
        </div>
        <a href={resource.sourceUrl} target="_blank" rel="noreferrer">제{round}회 공식 게시글</a>
        <details key={round}>
          <summary>정답·배점표 펼치기 (학습 전 정답 주의)</summary>
          <table className="tbl"><thead><tr><th>문항</th><th>정답</th><th>배점</th></tr></thead><tbody>
            {answers.map((q) => <tr key={q.id}><td>{q.originalNo}</td><td>{q.allCorrect ? '전원 정답' : q.answer.map((a) => '①②③④⑤'[a-1]).join(', ')}</td><td>{q.points}점</td></tr>)}
          </tbody></table>
        </details>
      </>}
      <p className="muted small">문제·정답: 국사편찬위원회. 문항에 사용된 사진 등의 저작권은 원저작자에게 있습니다. 해설은 원본 자료에 포함되어 있지 않습니다.</p>
    </section>
  </>;
}
