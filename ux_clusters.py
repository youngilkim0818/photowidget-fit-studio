import json
from pathlib import Path

DATA_DIR = Path(__file__).parent / "data"
reviews = json.loads((DATA_DIR / "reviews_raw.json").read_text(encoding="utf-8"))

buckets = {
    "1_위젯설정_적용법_헷갈림_온보딩": ["어떻게", "모르겠", "어려워", "어렵", "하는법", "하는 법", "적용이", "설정이 안", "설치가 안", "추가하는"],
    "2_사진잘림_비율_해상도_미리보기": ["잘림", "잘려", "잘리", "비율", "크기", "테두리", "투명", "흰색", "안보여", "안 보여", "가로", "아이패드", "둥글"],
    "3_아이콘_프로파일_단축어_제거불편": ["프로파일", "프로필", "단축어", "단축키", "지우는", "안지워", "화면전환", "아이콘"],
    "4_커뮤니티_스티커팩_AI배경_소통오염": ["스티커팩", "소통", "신고", "얼공", "채팅", "프사"],
    "5_위젯초기화_하얀화면_업데이트날아감": ["하얗", "하얀", "까맣", "검정", "사라", "초기화", "업뎃될때마다", "업데이트 될때마다", "빈 화면"],
    "6_사진여러장_폴더정렬_순서_깔맞춤조합": ["여러개", "여러장", "순서", "새로고침", "폴더", "깔맞춤", "조합"],
}

out = {}
for name, kws in buckets.items():
    matched = [r for r in reviews if any(k in (r.get("title", "") + " " + r.get("content", "")) for k in kws)]
    recent_m = [r for r in matched if r.get("date", "") >= "2025-01-01"]
    print(f"\n### {name}: total={len(matched)}, 2025-2026={len(recent_m)}")
    samples = []
    for r in sorted(recent_m, key=lambda x: (x["rating"] <= 3, x.get("date", "")), reverse=True)[:6]:
        t = (r.get("title", "") + " | " + r.get("content", "")).strip(" |").replace("\n", " ")
        dt = r.get("date", "")[:10]
        rt = r["rating"]
        st = r["store"]
        print(f"  - ({st} {rt}★ {dt}) {t[:180]}")
        samples.append({"store": st, "rating": rt, "date": dt, "text": t})
    out[name] = {"total": len(matched), "recent_2025_2026": len(recent_m), "samples": samples}

(DATA_DIR / "ux_clusters.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
