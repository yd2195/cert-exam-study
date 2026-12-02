"""Download every official history exam attachment, keeping a source manifest."""
import concurrent.futures
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

BASE = 'https://www.historyexam.go.kr'
ROOT = Path(sys.argv[1])
ROOT.mkdir(parents=True, exist_ok=True)

def fetch(url, path):
    if not path.exists():
        subprocess.run(['curl.exe', '-f', '-sSL', '--retry', '2', '--max-time', '180', url, '-o', str(path)], check=True)
    return path.read_bytes()

entries = []
for page in range(1, 5):
    url = f'{BASE}/pst/list.do?bbs=dat&pageIndex={page}&pageUnit=10'
    html = fetch(url, ROOT / f'list-{page}.html').decode('utf-8')
    for post, title, date in re.findall(r"fn_goDetail\('([^']+)','BBS0003'\);\">([^<]+)</a>.*?<td>(\d{4}-\d{2}-\d{2})</td>", html, re.S):
        round_no = int(re.search(r'제(\d+)회', title)[1])
        level = 'advanced' if '심화' in title else 'basic'
        entries.append(dict(round=round_no, level=level, title=title, date=date, postId=post, sourceUrl=f'{BASE}/pst/view.do?bbs=dat&pst_sno={post}'))

def download(e):
    key = f"{e['round']}-{e['level']}"
    html = fetch(e['sourceUrl'], ROOT / f'{key}.html').decode('utf-8')
    ids = re.findall(r"onclick=\"fnFileDownload\('([^']+)'\)\"", html)
    if len(ids) != 2:
        raise ValueError(f'{key}: expected two attachments: {ids}')
    for kind, file_id in zip(['questions', 'answers'], ids):
        url = f'{BASE}/atchFile/FileDown.do?atch_file_id={file_id}'
        name = f'{key}-{kind}.pdf'
        data = fetch(url, ROOT / name)
        if not data.startswith(b'%PDF-'):
            raise ValueError(f'{name}: not a PDF')
        e[kind] = dict(file=name, url=url, bytes=len(data), sha256=hashlib.sha256(data).hexdigest())
    print(key, 'OK', flush=True)
    return e

assert len(entries) == len({(e['round'], e['level']) for e in entries}), 'Duplicate posts'
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as executor:
    results = list(executor.map(download, entries))
(ROOT / 'manifest.json').write_text(json.dumps(dict(checkedAt='2026-12-02', entries=results), ensure_ascii=False, indent=2), encoding='utf-8')
print(f'Complete: {len(results)} sets, {len(results)*2} PDFs')
