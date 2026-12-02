"""Convert official two-column PDFs to image-backed, searchable questions.

Keep source artwork and choices together; do not infer missing figures or explanations.
Usage: python scripts/convert_history.py ../output/history-archive_v0.1
"""
import collections
import json
from pathlib import Path
import re
import sys
import concurrent.futures
import threading
from PIL import Image
import numpy as np
import pymupdf as fitz

ARCHIVE = Path(sys.argv[1])
OUT = Path(__file__).resolve().parents[1] / 'public/exams'
manifest = json.loads((ARCHIVE / 'manifest.json').read_text(encoding='utf-8'))
CIRCLED = '①②③④⑤'
local = threading.local()

def page_margin(page, index):
    return (56.69 if index % 2 == 0 else 48.19) if page.rect.width > 740 else 42.52

def ocr_starts(page, image, cache_path, page_index):
    if cache_path.exists():
        return json.loads(cache_path.read_text(encoding='utf-8'))
    if not hasattr(local, 'ocr'):
        from rapidocr_onnxruntime import RapidOCR
        local.ocr = RapidOCR(intra_op_num_threads=1, inter_op_num_threads=1,
            det_limit_type='max', det_limit_side_len=2048)
    starts = []
    margin = page_margin(page, page_index)
    pixels = np.array(image)
    for x in [margin, margin+331.65]:
        # Only the question number touches the outer 7pt margin; choices are inset.
        ink = np.min(pixels[:,int((x+1)*2):int((x+7)*2),:], axis=(1,2)) < 100
        groups = []
        for y in np.where(ink)[0]:
            if y < 100 or y > int((page.rect.height-85)*2):
                continue
            if not groups or y-groups[-1][-1] > 5:
                groups.append([])
            groups[-1].append(int(y))
        for group in groups:
            if not 12 <= group[-1]-group[0] <= 35:
                continue
            patch = image.crop((int(x*2)-4, group[0]-5, int(x*2)+46, group[-1]+6))
            result, _ = local.ocr(np.array(patch), use_det=False, use_cls=False)
            for text, confidence in result or []:
                match = re.match(r'^\s*(\d{1,2})(?:[.．,\s]|$)', text)
                if match and 1 <= int(match[1]) <= 50:
                    starts.append((int(match[1]), x, group[0]/2-1, text))
    write(cache_path, starts)
    return starts

def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

def convert(entry):
    level = entry['level']
    round_no = entry['round']
    root = OUT / f'korean-history-{level}'
    (root / 'images').mkdir(parents=True, exist_ok=True)
    answers_doc = fitz.open(ARCHIVE / entry['answers']['file'])
    answers_text = '\n'.join(p.get_text() for p in answers_doc)
    matches = re.findall(r'(\d{1,2})\s*([①②③④⑤]|없음)\s*([123])(?=\s|$)', answers_text)
    answers = {int(n): (None if a=='없음' else CIRCLED.index(a)+1, int(p)) for n, a, p in matches}
    if not matches:
        # Some official tables (e.g. round 73) use plain digits, not circled digits.
        numeric = [int(s) for s in answers_text[answers_text.index('\n1\n'):].splitlines() if s.strip().isdigit()][:150]
        matches = [(str(n), CIRCLED[a-1], str(p)) for n,a,p in zip(numeric[::3], numeric[1::3], numeric[2::3])]
        answers = {int(n): (CIRCLED.index(a)+1, int(p)) for n,a,p in matches}
    assert len(matches) == len(answers) == 50, (round_no, level, 'answers', len(matches))
    assert set(answers) == set(range(1,51)) and sum(p for _, p in answers.values()) == 100
    doc = fitz.open(ARCHIVE / entry['questions']['file'])
    questions = []
    for page_index, page in enumerate(doc):
        pix = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
        rendered = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
        lines = [l for b in page.get_text('dict')['blocks'] if 'lines' in b for l in b['lines']]
        starts = []
        for line in lines:
            text = ''.join(s['text'] for s in line['spans'])
            match = re.match(r'^\s*(\d{1,2})\.\s*', text)
            if not match:
                continue
            x, y, _, _ = line['bbox']
            # Real question labels are aligned with either column's left margin.
            margin = page_margin(page, page_index)
            if min(abs(x-margin), abs(x-margin-331.65)) > 4:
                continue
            starts.append((int(match[1]), x, y, text))
        if not lines:
            starts = ocr_starts(page, rendered, ARCHIVE / f'numbers-v3-{round_no}-{level}-{page_index}.json', page_index)
            # Ignore the decorative page number in the outer top margin.
            minimum_y = (175 if page_index == 0 else 90) if page.rect.width > 740 else (140 if page_index == 0 else 60)
            starts = [s for s in starts if s[2] >= minimum_y]
        for n, x, y, title in starts:
            col = x > page.rect.width/2
            following = [s[2] for s in starts if (s[1] > page.rect.width/2) == col and s[2] > y+3]
            bottom = min(following)-7 if following else page.rect.height-(85 if page.rect.width > 740 else 43)
            left = x-5
            right = x+318
            clip = fitz.Rect(left, y-4, right, bottom)
            raw = page.get_text(clip=clip, sort=True)
            name = f'images/{round_no}-{n:02d}.webp'
            # 2x rendering keeps small map labels legible when zoomed.
            rendered.crop(tuple(round(v*2) for v in clip)).save(root / name, 'WEBP', quality=85)
            answer, points = answers[n]
            assert answer is None or answer <= (5 if level == 'advanced' else 4)
            questions.append(dict(id=f'kh-{level}-{round_no}-{n:02d}', no=round_no*100+n,
                category=f'round-{round_no}', question=f'제{round_no}회 {n}번 · {points}점',
                choices=[f'원문 보기 {i}번' for i in range(1, 6 if level == 'advanced' else 5)],
                answer=[] if answer is None else [answer], allCorrect=answer is None, images=[name], points=points, originalNo=n,
                searchText=re.sub(r'[\x00-\x1f]', ' ', raw),
                explanation=(f'국사편찬위원회 제{round_no}회 공식 정답표 기준. 공식 자료에는 해설이 포함되어 있지 않습니다.' if answer else '문항이의심사 결과 문항 오류로 정답 없음으로 정정되었습니다. 응시자 전원 정답 처리합니다.'),
                sourceUrl=entry['sourceUrl'], tags=[f'제{round_no}회', entry['date'], '심화' if level == 'advanced' else '기본']))
    numbers = [q['originalNo'] for q in questions]
    assert sorted(numbers) == list(range(1, 51)), (round_no, level, collections.Counter(numbers))
    return sorted(questions, key=lambda q:q['originalNo'])

def run(entry):
    try:
        cached = ARCHIVE / f"converted-v2-{entry['round']}-{entry['level']}.json"
        if cached.exists():
            qs = json.loads(cached.read_text(encoding='utf-8'))
        else:
            qs = convert(entry)
            write(cached, qs)
        print(entry['round'], entry['level'], len(qs), flush=True)
        return entry['level'], qs
    except Exception as exc:
        print('FAILED', entry['round'], entry['level'], repr(exc), flush=True)
        return None, str(exc)
def main():
    groups = collections.defaultdict(list)
    errors = []
    # PyMuPDF documents must be processed in separate processes, not threads.
    with concurrent.futures.ProcessPoolExecutor(max_workers=4) as executor:
        for level, qs in executor.map(run, manifest['entries']):
            if level:
                groups[level].extend(qs)
            else:
                errors.append(qs)
    assert not errors, errors
    for level, qs in groups.items():
        qs.sort(key=lambda q:q['no'])
        entries = [e for e in manifest['entries'] if e['level'] == level]
        label = '심화' if level == 'advanced' else '기본'
        exam_id = f'korean-history-{level}'
        write(OUT / exam_id / 'questions.json', dict(questions=qs))
        write(OUT / exam_id / 'exam.json', dict(id=exam_id, title=f'한국사능력검정시험 {label}',
            source='국사편찬위원회 공개 기출문제·정답표 (2026-12-02 확인). 사진 등의 저작권은 원저작자에게 있습니다.',
            sourceUrl='https://www.historyexam.go.kr/pst/list.do?bbs=dat', version='v0.1',
            categories=[dict(id=f"round-{e['round']}", label=f"제{e['round']}회 ({e['date']})") for e in entries],
            mockExams=[dict(id=f"round-{e['round']}", label=f"제{e['round']}회 {label}", timeLimitMin=80 if level == 'advanced' else 70,
                passScore=60, preserveOrder=True, useQuestionPoints=True,
                gradeThresholds=[dict(score=s, label=f'{g}급') for s,g in zip([80,70,60], [1,2,3] if level=='advanced' else [4,5,6])],
                composition=[dict(category=f"round-{e['round']}", count=50, points=2)]) for e in entries],
            resources=[dict(round=e['round'], date=e['date'], title=e['title'], sourceUrl=e['sourceUrl'],
                questionUrl=e['questions']['url'], answerUrl=e['answers']['url']) for e in entries]))
    write(OUT / 'korean-history-sources_v0.1.json', manifest)
    print('Total', sum(map(len, groups.values())))

if __name__ == '__main__':
    main()
