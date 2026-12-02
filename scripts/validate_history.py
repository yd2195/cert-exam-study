"""Validate sources and quiz data, independently reading answer cells by geometry."""
import hashlib
import json
from pathlib import Path
import sys
import pymupdf as fitz

archive = Path(sys.argv[1])
root = Path(__file__).resolve().parents[1]
manifest = json.loads((archive / 'manifest.json').read_text(encoding='utf-8'))
checks = []
for level, expected in [('advanced',1250), ('basic',700)]:
    folder = root / 'public/exams' / f'korean-history-{level}'
    qs = json.loads((folder / 'questions.json').read_text(encoding='utf-8'))['questions']
    assert len(qs) == expected and len({q['id'] for q in qs}) == expected
    assert [q['no'] for q in qs] == sorted(q['no'] for q in qs)
    for entry in [e for e in manifest['entries'] if e['level'] == level]:
        for kind in ['questions','answers']:
            info = entry[kind]
            data = (archive/info['file']).read_bytes()
            assert hashlib.sha256(data).hexdigest() == info['sha256']
        questions = [q for q in qs if q['category']==f"round-{entry['round']}"]
        assert [q['originalNo'] for q in questions] == list(range(1,51))
        page = fitz.open(archive / entry['answers']['file'])[0]
        rows = {}
        # The answer table has ten horizontal rows, each with five triples.
        for x0,y0,x1,y1,text,*_ in page.get_text('words'):
            if text not in '①②③④⑤' and not text.isdigit() and text != '없음':
                continue
            row = next((key for key in rows if abs(key-(y0+y1)/2)<4), None)
            if row is None:
                row = (y0+y1)/2
                rows[row] = []
            rows[row].append((x0,text))
        table_rows = [sorted(row) for row in rows.values() if len(row)==15]
        assert len(table_rows)==10, (entry['round'],level,'table rows',len(table_rows))
        independent = {}
        for row in table_rows:
            tokens = [text for _,text in row]
            for index in range(0,15,3):
                n,a,p = tokens[index:index+3]
                answer = None if a=='없음' else '①②③④⑤'.index(a)+1 if a in '①②③④⑤' else int(a)
                independent[int(n)] = (answer,int(p))
        for q in questions:
            assert independent[q['originalNo']] == (None if q.get('allCorrect') else q['answer'][0],q['points']), q['id']
            assert len(q['choices']) == (5 if level=='advanced' else 4)
            for image in q['images']:
                assert (folder/image).is_file()
        assert sum(q['points'] for q in questions)==100
        checks.append(dict(round=entry['round'],level=level,questions=len(questions),answerCellsMatched=50,totalPoints=100))
report=dict(version='v0.1',checkedAt='2026-12-02',sourceSets=len(checks),pdfFiles=len(checks)*2,
    questions=sum(c['questions'] for c in checks), checks=checks)
(root/'docs/history-validation_v0.1.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({k:v for k,v in report.items() if k!='checks'},ensure_ascii=False))
