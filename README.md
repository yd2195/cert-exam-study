# 검정시험 학습 (cert-exam-study)

검정시험 문제은행을 풀고, **틀린 문제**와 **스스로 별 2개 이하로 평가한 문제**를 골라 다시 푸는 학습 웹앱입니다.
1차로 **운전면허 학과시험**(도로교통공단 공개 문제은행 1,136문항, 2026.11.30. 기준)을 넣었고, 한국사능력검정시험 등을 같은 구조로 추가할 예정입니다.

- 바로 쓰기: **https://cert-exam-theta.vercel.app**
- 기획 문서: [docs/PRD.md](docs/PRD.md)

## 주요 기능

| 기능 | 내용 |
|---|---|
| 문제 풀기 | 순서대로(이어풀기) · 유형별 · 랜덤 10/20/40/100문항 |
| 별점 평가 | 풀고 나서 이해·암기 수준을 ★1~★5로 평가. **틀린 문제는 최대 ★2** (설정에서 변경) |
| 복습 일정 | ★1 같은 풀이 안에서 다시 · ★2 1일 · ★3 3일 · ★4 7일 · ★5 21일 뒤 |
| 보관함 | 오늘의 복습 · 오답노트(연속 2회 맞히면 졸업) · ★2 이하 · 즐겨찾기 · 안 푼 문제 |
| 모의고사 | 제1종(70점)/제2종(60점) 보통, 40문항 40분, 유형별 배점, 합격 판정 |
| 영상형 | **설정에서 포함 여부 선택** (기본 제외). PDF에 영상이 없어 문제·해설과 공단 홈페이지 안내만 표시 |
| 학습 현황 | 유형별 진도·정답률, 별점 분포, 최근 7일 풀이 수, 모의고사 기록 |
| 오프라인 | 홈 화면에 추가(PWA). 설정 → "오프라인용 데이터 받기"로 문제·그림 전체(약 6MB)를 미리 받아 두면 인터넷 없이 사용 |
| 기타 | 문제 찾기(번호·낱말), 다크 모드, 글자 크기, 기록 내보내기/가져오기 |

학습 기록은 브라우저(localStorage)에만 저장되며 서버로 전송되지 않습니다.

## 개발

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

## 문제 데이터 갱신 (운전면허)

문제은행 PDF가 새로 공개되면 변환 → 검증 순으로 다시 만듭니다. (Python 3, `pip install pymupdf pillow`)

```bash
python3 scripts/convert_driver_license.py 문제은행.pdf --version 2026-11-30
```

```bash
python3 scripts/validate_questions.py public/exams/driver-license/questions.json --expected 1136
```

2026.11.30판은 정답 1,136건·보기 수를 PDF 텍스트에서 별도 방식으로 다시 뽑아 대조해 모두 일치함을 확인했습니다. (원문 389번은 정답이 "1. 3"으로 오타 표기되어 있으나 "2가지" 문항이므로 1, 3으로 처리)

- 검증 항목: 문항 수, 번호 연속, 보기 수(4/5), 정답 범위, "2가지" 문구와 정답 개수, 해설·이미지 누락
- 사진형/일러스트형 구분은 `--illust-from 781`(일러스트형 시작 번호)로 지정합니다. 새 판에서 구간이 바뀌면 이미지를 보고 값을 바꿔 주세요.
- 문항 ID(`dl-0001`)는 번호 기준이라, 번호가 바뀌면 기존 학습 기록과 어긋날 수 있습니다.

## 새 시험 추가

1. `public/exams/<시험id>/exam.json` — 유형(categories), 모의고사 구성·배점·합격 점수
2. `public/exams/<시험id>/questions.json` — 문항 (`id, no, category, question, choices, answer[], explanation, images?, situation?, tags?`)
3. `public/exams/index.json`에 시험을 추가하고 `status`를 `ready`로

## 배포

정적 사이트라 어디에나 올릴 수 있습니다 (해시 라우팅 + 상대 경로).

- **Vercel (사용 중)**: 프로젝트 `cert-exam` — `main`에 푸시하면 자동 배포됩니다. 주소: https://cert-exam-theta.vercel.app
- **GitHub Pages (선택)**: Settings → Pages → Source를 "GitHub Actions"로 바꾼 뒤 Actions 탭에서 수동 실행합니다. 자동 배포를 원하면 `.github/workflows/deploy-pages.yml`의 `push` 트리거 주석을 푸세요.

## 출처

문제·해설·이미지: 도로교통공단 운전면허 학과시험 문제은행 (2026.11.30. 기준, 공단 홈페이지 공개 자료).
공개 배포 전에 공단 자료의 이용 조건(공공누리 유형 등)을 확인하고 출처 표기를 그에 맞춰 주세요.
