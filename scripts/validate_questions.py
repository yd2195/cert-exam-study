"""questions.json 검증 리포트

사용법: python3 scripts/validate_questions.py public/exams/driver-license/questions.json [--expected 1136]
"""
import argparse
import json
import re
from collections import Counter
from pathlib import Path

NUM_WORDS = {"2가지": 2, "두 가지": 2, "2개": 2, "3가지": 3, "세 가지": 3}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("path")
    ap.add_argument("--expected", type=int, default=1136)
    args = ap.parse_args()
    path = Path(args.path)
    data = json.loads(path.read_text(encoding="utf-8"))
    qs = data["questions"]
    issues = []

    if len(qs) != args.expected:
        issues.append(("전체", f"문항 수 {len(qs)} (기대 {args.expected})"))
    for i, q in enumerate(qs, 1):
        no = q["no"]
        if no != i:
            issues.append((no, f"번호 불연속 (위치 {i})"))
        n = len(q["choices"])
        if n not in (4, 5):
            issues.append((no, f"보기 수 {n}"))
        if any(not c.strip() for c in q["choices"]):
            issues.append((no, "빈 보기"))
        if not q["answer"]:
            issues.append((no, "정답 없음"))
        elif max(q["answer"]) > n:
            issues.append((no, f"정답 {q['answer']}이 보기 범위 밖"))
        want = 2 if n == 5 else 1  # 사진형·일러스트형 5지는 항상 2답
        for w, k in NUM_WORDS.items():
            if w in q["question"]:
                want = k
        if len(q["answer"]) != want:
            issues.append((no, f"정답 개수 {len(q['answer'])} ↔ 문제 문구 기대 {want}"))
        if not q["explanation"] and not q.get("explanationImages"):
            issues.append((no, "해설 없음"))
        if q["category"] in ("photo", "illust") and n != 5:
            issues.append((no, f"{q['category']} 문항인데 보기 {n}개"))
        for img in q.get("images", []) + q.get("explanationImages", []):
            if not (path.parent / img).exists():
                issues.append((no, f"이미지 파일 없음 {img}"))
        if re.search(r"[①②③④⑤]", q["question"]):
            issues.append((no, "문제 문구에 보기 기호 섞임"))

    cat = Counter(q["category"] for q in qs)
    ans = Counter(f"{len(q['choices'])}지{len(q['answer'])}답" for q in qs)
    print("유형별:", dict(cat))
    print("형식별:", dict(ans))
    print(f"이슈 {len(issues)}건")
    for no, msg in issues:
        print(f"  [{no}] {msg}")


if __name__ == "__main__":
    main()
