"""도로교통공단 운전면허 학과시험 문제은행 PDF -> questions.json + 이미지

사용법:
  python3 scripts/convert_driver_license.py <문제은행.pdf> [--out public/exams/driver-license]

- 문항 번호가 1부터 차례로 늘어나는 것을 이용해 해설 속 "1. ..." 같은 줄과 구분한다.
- 문항 영역(문제~정답 전)의 이미지는 문항 이미지로, 해설 영역의 이미지는 해설 이미지로 저장한다.
"""
import argparse
import io
import json
import re
import sys
from pathlib import Path

import pymupdf
from PIL import Image

CIRCLED = "①②③④⑤⑥⑦⑧⑨"
Q_RE = re.compile(r"^\s*(\d{1,4})\.\s*(.*)$")
ANS_RE = re.compile(r"^\s*■\s*정\s*답\s*[:：]?\s*(.*)$")
EXP_RE = re.compile(r"^\s*■\s*해\s*설\s*[:：]?\s*(.*)$")
VIDEO_RE = re.compile(r"홈페이지\s*참조")
LEFT_X = 110  # 문항 번호가 시작되는 왼쪽 여백 한계
RIGHT_COL_X = 500  # 사진/일러스트 문항의 상황 설명 열


def load_items(doc):
    """페이지 순서대로 줄과 이미지를 (page, y, x, kind, payload) 로 펼친다."""
    items = []
    for pno, page in enumerate(doc):
        d = page.get_text("dict")
        for b in d["blocks"]:
            if b["type"] == 1:
                x0, y0, x1, y1 = b["bbox"]
                if (x1 - x0) < 8 or (y1 - y0) < 8:
                    continue
                # 이미지는 세로 중심으로 정렬 -> 문제 제목보다 위에서 시작하는 옆 배치 이미지도 해당 문항에 붙는다.
                items.append((pno, (y0 + y1) / 2, x0, "img", tuple(b["bbox"])))
                continue
            for line in b["lines"]:
                text = "".join(s["text"] for s in line["spans"]).replace("ⓛ", "①")
                if not text.strip():
                    continue
                x0, y0, x1, y1 = line["bbox"]
                items.append((pno, y0, x0, "line", (text, tuple(line["bbox"]))))
    # 같은 페이지 안에서는 y, x 순 (블록 순서가 어긋나는 경우 대비)
    items.sort(key=lambda it: (it[0], round(it[1] / 3), it[2]))
    return items


def split_choices(text):
    """'① A  ② B' 처럼 한 줄에 여러 보기가 있으면 나눈다."""
    parts = []
    idxs = [i for i, ch in enumerate(text) if ch in CIRCLED]
    for k, i in enumerate(idxs):
        end = idxs[k + 1] if k + 1 < len(idxs) else len(text)
        parts.append((CIRCLED.index(text[i]) + 1, text[i + 1 : end].strip()))
    return parts


def parse_answer(s):
    nums = [int(n) for n in re.findall(r"\d", s)]
    nums += [CIRCLED.index(c) + 1 for c in s if c in CIRCLED]
    return sorted(set(nums))


def join_text(a, b):
    """PDF는 양쪽 정렬이라 단어 중간에서도 줄이 바뀐다.
    원문 줄 끝에 공백이 있으면 띄어쓰기 자리, 없으면 단어 중간이므로 그대로 붙인다.
    (호출하는 쪽에서 b 끝에 원문 줄 끝 공백 여부를 붙여 넘긴다.)"""
    if a and b and a[-1] in ".?!:)" and not a.endswith(" "):
        return a + " " + b
    return a + b


def tidy(t):
    t = re.sub(r"□\s*\n?\s*([가-하])", r"\1", t)  # ( □\n가 ) -> ( 가 )
    t = re.sub(r"[ \t]+", " ", t)
    t = re.sub(r" *\n *", "\n", t)
    return t.strip()


def parse(doc):
    items = load_items(doc)
    questions = []
    cur = None
    expected = 1
    phase = None  # 'q' 문제, 'c' 보기, 'a' 정답 이후(해설)

    def finish():
        if cur:
            questions.append(cur)

    for pno, y, x, kind, payload in items:
        if kind == "line":
            text, bbox = payload
            stripped = text.strip()
            tail = " " if text != text.rstrip() else ""
            seg = stripped + tail
            m = Q_RE.match(stripped)
            if m and x < LEFT_X and int(m.group(1)) == expected and phase in (None, "a"):
                finish()
                cur = {
                    "no": expected,
                    "question": m.group(2).strip() + tail,
                    "choices": {},
                    "situation": [],
                    "answer": [],
                    "explanation": "",
                    "images": [],
                    "explanationImages": [],
                    "pages": [pno + 1],
                }
                expected += 1
                phase = "q"
                last_choice = None
                continue
            if cur is None:
                continue
            if pno + 1 not in cur["pages"]:
                cur["pages"].append(pno + 1)

            am = ANS_RE.match(stripped)
            if am and phase in ("q", "c"):
                cur["answer"] = parse_answer(am.group(1))
                phase = "a"
                continue
            em = EXP_RE.match(stripped)
            if em and phase == "a":
                cur["explanation"] = join_text(cur["explanation"], em.group(1).strip() + tail)
                continue
            if phase == "a":
                # 해설 계속. 원문 줄 구조를 살리되 들여쓰기 줄은 이어 붙인다.
                if x > LEFT_X and cur["explanation"]:
                    cur["explanation"] = join_text(cur["explanation"], seg)
                else:
                    cur["explanation"] = (cur["explanation"] + "\n" + seg).lstrip()
                continue

            # 문제/보기 영역
            if stripped.startswith("■"):
                cur["situation"].append(stripped.lstrip("■").strip() + tail)
                last_choice = "sit"
                continue
            if stripped[0] in CIRCLED:
                for n, t in split_choices(stripped):
                    cur["choices"][n] = t + tail
                    last_choice = n
                phase = "c"
                continue
            if x >= RIGHT_COL_X and cur["situation"] and last_choice == "sit":
                cur["situation"][-1] = join_text(cur["situation"][-1], seg)
                continue
            if phase == "q":
                cur["question"] = join_text(cur["question"], seg)
            elif phase == "c" and isinstance(last_choice, int):
                cur["choices"][last_choice] = join_text(cur["choices"][last_choice], seg)
        else:
            if cur is None:
                continue
            bbox = payload
            target = "explanationImages" if phase == "a" else "images"
            cur[target].append({"page": pno + 1, "bbox": [round(v, 1) for v in bbox]})
    finish()
    return questions


def classify(q):
    if VIDEO_RE.search(q["question"]):
        return "video"
    if q["images"]:
        # 5지2답 + 이미지 = 사진형/일러스트형, 4지 + 이미지 = 안전표지·그림형
        return "photo_or_illust" if len(q["choices"]) == 5 else "sign"
    return "sentence"


def is_illustration(img: Image.Image) -> bool:
    """일러스트(평면 채색)는 사진보다 색 수가 훨씬 적다."""
    small = img.convert("RGB").resize((160, 90))
    colors = small.quantize(colors=256, method=Image.Quantize.FASTOCTREE).getcolors(256) or []
    colors.sort(reverse=True)
    top = sum(c for c, _ in colors[:12])
    return top / (160 * 90) > 0.55


def render_clip(page, bbox, scale):
    pix = page.get_pixmap(clip=pymupdf.Rect(bbox), matrix=pymupdf.Matrix(scale, scale), alpha=False)
    return Image.open(io.BytesIO(pix.tobytes("png")))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pdf")
    ap.add_argument("--out", default="public/exams/driver-license")
    ap.add_argument("--version", default="2026-11-30")
    ap.add_argument("--illust-from", type=int, default=781, help="일러스트형 시작 번호 (0이면 자동 추정)")
    args = ap.parse_args()

    out = Path(args.out)
    img_dir = out / "images"
    img_dir.mkdir(parents=True, exist_ok=True)

    doc = pymupdf.open(args.pdf)
    raw = parse(doc)

    result = []
    for q in raw:
        cat = classify(q)
        choices = [tidy(q["choices"][k]) for k in sorted(q["choices"])]
        item = {
            "id": f"dl-{q['no']:04d}",
            "no": q["no"],
            "category": cat,
            "question": tidy(q["question"]),
            "choices": choices,
            "answer": q["answer"],
        }
        if q["situation"]:
            item["situation"] = [tidy(t) for t in q["situation"]]

        imgs = []
        for i, im in enumerate(q["images"]):
            page = doc[im["page"] - 1]
            pil = render_clip(page, im["bbox"], 2.0)
            if cat == "photo_or_illust" and i == 0:
                # 2026-11-30판은 사진형(681~780)과 일러스트형(781~) 구간이 나뉘어 있다 (이미지로 확인).
                # 구간 정보가 없는 판에서는 색 수 기준 추정값을 쓴다.
                if args.illust_from:
                    cat = "illust" if q["no"] >= args.illust_from else "photo"
                else:
                    cat = "illust" if is_illustration(pil) else "photo"
                item["category"] = cat
            name = f"{q['no']:04d}{'' if i == 0 else '-' + str(i)}.webp"
            pil.save(img_dir / name, "WEBP", quality=78, method=6)
            imgs.append(f"images/{name}")
        if imgs:
            item["images"] = imgs

        item["explanation"] = tidy(q["explanation"])
        eimgs = []
        for i, im in enumerate(q["explanationImages"]):
            page = doc[im["page"] - 1]
            pil = render_clip(page, im["bbox"], 2.0)
            name = f"{q['no']:04d}-exp{i}.webp"
            pil.save(img_dir / name, "WEBP", quality=78, method=6)
            eimgs.append(f"images/{name}")
        if eimgs:
            item["explanationImages"] = eimgs
        item["pages"] = q["pages"]
        result.append(item)

    data = {
        "examId": "driver-license",
        "version": args.version,
        "count": len(result),
        "questions": result,
    }
    (out / "questions.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(result)}문항 저장 -> {out / 'questions.json'}", file=sys.stderr)


if __name__ == "__main__":
    main()
