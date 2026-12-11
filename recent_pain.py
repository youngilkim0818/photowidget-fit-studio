import json
from pathlib import Path

DATA_DIR = Path(__file__).parent / "data"
reviews = json.loads((DATA_DIR / "reviews_raw.json").read_text(encoding="utf-8"))
meta = json.loads((DATA_DIR / "appstore_metadata.json").read_text(encoding="utf-8"))

print("=== APP METADATA ===")
print("Name:", meta.get("trackName"))
print("Version:", meta.get("version"), "| Updated:", meta.get("currentVersionReleaseDate"))
print("Rating:", meta.get("averageUserRating"), "| Count:", meta.get("userRatingCount"))
print("Release Notes:\n", meta.get("releaseNotes"))
print("Description (first 600 chars):\n", (meta.get("description") or "")[:600])

recent = [r for r in reviews if r.get("date", "") >= "2025-01-01"]
print(f"\n=== RECENT (2025-2026) REVIEWS: {len(recent)} ===")
low_recent = sorted([r for r in recent if r["rating"] <= 3], key=lambda x: x.get("date", ""), reverse=True)
print(f"Recent <=3★: {len(low_recent)}")
for r in low_recent[:45]:
    store = r["store"]
    rating = r["rating"]
    dt = r.get("date", "")[:10]
    txt = f"{r.get('title', '')} | {r.get('content', '')}".strip(" |").replace("\n", " ")
    print(f"[{store} {rating}★ {dt}] {txt}")

print("\n=== RECENT 4-5★ WITH PAIN/FEATURE REQUESTS ===")
kws = ["아쉬", "불편", "제발", "추가", "개선", "고쳐", "안돼", "안되", "단점", "어려", "복잡", "헷갈", "잘려", "잘림", "비율", "아이콘", "미리보기", "배경"]
req_recent = sorted(
    [r for r in recent if r["rating"] >= 4 and any(k in (r.get("title", "") + r.get("content", "")) for k in kws)],
    key=lambda x: x.get("date", ""),
    reverse=True,
)
print(f"Recent 4-5★ constructive: {len(req_recent)}")
for r in req_recent[:40]:
    store = r["store"]
    rating = r["rating"]
    dt = r.get("date", "")[:10]
    txt = f"{r.get('title', '')} | {r.get('content', '')}".strip(" |").replace("\n", " ")
    print(f"[{store} {rating}★ {dt}] {txt[:240]}")
