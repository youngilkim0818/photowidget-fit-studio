import json
from collections import Counter, defaultdict
from pathlib import Path

DATA_DIR = Path(__file__).parent / "data"
reviews = json.loads((DATA_DIR / "reviews_raw.json").read_text(encoding="utf-8"))

print(f"=== TOTAL REVIEWS: {len(reviews)} ===")
by_store = Counter(r["store"] for r in reviews)
print("By store:", dict(by_store))
by_rating = Counter(r["rating"] for r in reviews)
print("By rating:", dict(sorted(by_rating.items())))

for store in ["appstore", "google_play"]:
    sub = [r for r in reviews if r["store"] == store]
    if sub:
        avg = sum(r["rating"] for r in sub) / len(sub)
        low = sum(1 for r in sub if r["rating"] <= 3)
        print(f"  {store}: count={len(sub)}, avg={avg:.2f}, <=3★={low} ({low/len(sub)*100:.1f}%)")

CATEGORIES = {
    "광고_유료화_과금": ["광고", "유료", "결제", "구독", "무료", "프리미엄", "돈", "과금", "체험"],
    "아이콘_단축어_프로파일": ["아이콘", "프로파일", "단축어", "배너", "알림", "실행", "바로가기", "체크"],
    "위젯_사진잘림_비율_크롭": ["잘림", "잘려", "비율", "크기", "사이즈", "편집", "크롭", "화질", "깨짐", "깨져", "흐릿", "여백", "맞추"],
    "위젯_로딩_검은화면_초기화": ["검은", "까만", "하얀", "안뜸", "안 뜸", "안나와", "안 나와", "사라", "초기화", "날아", "날라", "오류", "버그", "로딩", "회색"],
    "사진_순서_앨범관리_선택불편": ["순서", "앨범", "폴더", "정렬", "선택", "여러장", "여러 장", "장수", "추가", "삭제", "찾기", "랜덤", "새로고침", "간격", "시간"],
    "테마_배경화면_색감매칭": ["테마", "배경", "배경화면", "어울리", "색감", "조합", "꾸미기", "디자인", "스티커", "폰트", "글씨"],
    "UI복잡_사용법어려움": ["복잡", "어려", "어렵", "하는법", "하는 법", "모르겠", "불편", "헷갈", "설명", "튜토리얼", "메뉴"],
    "배터리_발열_용량": ["배터리", "발열", "용량", "무거", "느려", "렉"],
}

low_reviews = [r for r in reviews if r["rating"] <= 3]
all_pain_reviews = [
    r for r in reviews
    if r["rating"] <= 3 or any(w in (r.get("title", "") + " " + r.get("content", "")) for w in ["아쉬", "불편", "단점", "제발", "고쳐", "개선", "근데", "하지만", "다만"])
]

print(f"\n=== PAIN / IMPROVEMENT REVIEWS: {len(all_pain_reviews)} (<=3★: {len(low_reviews)}) ===")

cat_counts = Counter()
cat_examples = defaultdict(list)

for r in all_pain_reviews:
    text = f"{r.get('title', '')} {r.get('content', '')}".strip()
    for cat, kws in CATEGORIES.items():
        if any(kw in text for kw in kws):
            cat_counts[cat] += 1
            if len(cat_examples[cat]) < 12 and len(text) >= 20:
                cat_examples[cat].append({
                    "store": r["store"],
                    "rating": r["rating"],
                    "date": r.get("date", "")[:10],
                    "votes": r.get("vote_sum", 0),
                    "text": text.replace("\n", " "),
                })

# Sort examples by votes desc, then length
for cat, count in cat_counts.most_common():
    print(f"\n[{cat}] mentions in pain reviews: {count}")
    sorted_ex = sorted(
        [
            r for r in all_pain_reviews
            if any(kw in (r.get("title", "") + " " + r.get("content", "")) for kw in CATEGORIES[cat])
            and len((r.get("title", "") + " " + r.get("content", "")).strip()) >= 25
        ],
        key=lambda x: (x.get("vote_sum", 0), len(x.get("content", ""))),
        reverse=True,
    )[:6]
    for ex in sorted_ex:
        txt = f"{ex.get('title', '')} | {ex.get('content', '')}".strip(" |").replace("\n", " ")
        print(f"  - ({ex['store']}, {ex['rating']}★, {ex.get('date','')[:10]}, 👍{ex.get('vote_sum',0)}) {txt[:220]}")

summary = {
    "total_reviews": len(reviews),
    "by_store": dict(by_store),
    "by_rating": {str(k): v for k, v in sorted(by_rating.items())},
    "pain_review_count": len(all_pain_reviews),
    "category_counts": dict(cat_counts.most_common()),
}
(DATA_DIR / "analysis_summary.json").write_text(
    json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8"
)
