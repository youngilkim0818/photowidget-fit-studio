import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

DATA_DIR = Path(__file__).parent / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
}


def fetch_url(url: str, data: bytes | None = None, extra_headers: dict | None = None) -> str:
    headers = dict(HEADERS)
    if extra_headers:
        headers.update(extra_headers)
    req = urllib.request.Request(url, data=data, headers=headers)
    with urllib.request.urlopen(req, timeout=15) as resp:
        return resp.read().decode("utf-8", errors="replace")


def discover_appstore_id(term: str = "포토위젯") -> tuple[str, dict]:
    q = urllib.parse.quote(term)
    raw = fetch_url(f"https://itunes.apple.com/search?term={q}&country=kr&entity=software&limit=10")
    results = json.loads(raw).get("results", [])
    for r in results:
        print(
            f"  [iOS candidate] id={r.get('trackId')} | name={r.get('trackName')} "
            f"| seller={r.get('sellerName')} | ratings={r.get('userRatingCount')}"
        )
    if not results:
        raise RuntimeError("No App Store results found")
    best = results[0]
    for r in results:
        name = (r.get("trackName") or "").lower()
        seller = (r.get("sellerName") or "").lower()
        if "photowidget" in seller or "photo widget" in seller or "포토위젯" in name:
            best = r
            break
    return str(best["trackId"]), best


def discover_google_play_id(term: str = "포토위젯") -> str:
    q = urllib.parse.quote(term)
    html = fetch_url(f"https://play.google.com/store/search?q={q}&c=apps&hl=ko&gl=KR")
    pkgs = []
    for m in re.finditer(r'/store/apps/details\?id=([a-zA-Z0-9._]+)', html):
        pkg = m.group(1)
        if pkg not in pkgs:
            pkgs.append(pkg)
    print(f"  [GP candidates] {pkgs[:10]}")
    for pkg in pkgs:
        if "photowidget" in pkg.lower() or "widget" in pkg.lower():
            return pkg
    return pkgs[0] if pkgs else ""


def scrape_appstore(app_id: str, countries: list[str] = ["kr", "us"]) -> list[dict]:
    reviews_by_id: dict[str, dict] = {}
    for country in countries:
        for sort_by in ["mostrecent", "mosthelpful"]:
            for page in range(1, 11):
                url = (
                    f"https://itunes.apple.com/{country}/rss/customerreviews/"
                    f"page={page}/id={app_id}/sortby={sort_by}/json"
                )
                try:
                    raw = fetch_url(url)
                    payload = json.loads(raw)
                    entries = payload.get("feed", {}).get("entry", [])
                    if isinstance(entries, dict):
                        entries = [entries]
                    if not entries:
                        break
                    added = 0
                    for entry in entries:
                        if "im:rating" not in entry:
                            continue
                        rid = entry.get("id", {}).get("label", "")
                        if not rid or rid in reviews_by_id:
                            continue
                        reviews_by_id[rid] = {
                            "store": "appstore",
                            "country": country,
                            "id": rid,
                            "author": entry.get("author", {}).get("name", {}).get("label", ""),
                            "rating": int(entry.get("im:rating", {}).get("label", "0")),
                            "version": entry.get("im:version", {}).get("label", ""),
                            "title": entry.get("title", {}).get("label", ""),
                            "content": entry.get("content", {}).get("label", ""),
                            "date": entry.get("updated", {}).get("label", ""),
                            "vote_sum": int(entry.get("im:voteSum", {}).get("label", "0")),
                            "vote_count": int(entry.get("im:voteCount", {}).get("label", "0")),
                        }
                        added += 1
                    print(f"[AppStore {country} {sort_by} p{page}] +{added} (total {len(reviews_by_id)})")
                    if added == 0 and page > 2:
                        break
                    time.sleep(0.15)
                except Exception as e:
                    print(f"[AppStore {country} {sort_by} p{page}] error: {e}")
                    break
    return list(reviews_by_id.values())


def scrape_google_play_rpc(app_id: str, lang: str = "ko", country: str = "KR", count: int = 400) -> list[dict]:
    reviews: list[dict] = []
    seen_ids: set[str] = set()
    url = f"https://play.google.com/_/PlayStoreUi/data/batchexecute?hl={lang}&gl={country}"

    for sort_order in [2, 1]:  # 2 = newest, 1 = most relevant
        token = None
        for batch_idx in range(5):
            if token is None:
                inner_payload = json.dumps([None, None, [2, sort_order, [100, None, None], None, []], [app_id, 7]])
            else:
                inner_payload = json.dumps([None, None, [2, sort_order, [100, None, token], None, []], [app_id, 7]])
            f_req = json.dumps([[["UsvDTd", inner_payload, None, "generic"]]])
            body = urllib.parse.urlencode({"f.req": f_req}).encode("utf-8")
            try:
                raw = fetch_url(
                    url,
                    data=body,
                    extra_headers={"Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"},
                )
                lines = [ln for ln in raw.splitlines() if ln.strip().startswith("[[")]
                if not lines:
                    break
                outer = json.loads(lines[0])
                data_str = None
                for item in outer:
                    if isinstance(item, list) and len(item) >= 3 and item[0] == "wrb.fr" and item[2]:
                        data_str = item[2]
                        break
                if not data_str:
                    break
                parsed = json.loads(data_str)
                if not parsed or not parsed[0]:
                    break
                raw_list = parsed[0]
                added = 0
                for r in raw_list:
                    try:
                        rid = r[0]
                        if rid in seen_ids:
                            continue
                        seen_ids.add(rid)
                        author = r[1][0] if r[1] else ""
                        rating = r[2]
                        content = r[4]
                        ts = r[5][0] if isinstance(r[5], list) and r[5] else None
                        date_str = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(ts)) if ts else ""
                        thumbs_up = r[6] if len(r) > 6 else 0
                        version = r[10] if len(r) > 10 else ""
                        reply = r[7][1] if (len(r) > 7 and isinstance(r[7], list) and len(r[7]) > 1) else ""
                        reviews.append({
                            "store": "google_play",
                            "country": country.lower(),
                            "id": rid,
                            "author": author,
                            "rating": rating,
                            "version": version or "",
                            "title": "",
                            "content": content or "",
                            "date": date_str,
                            "vote_sum": thumbs_up or 0,
                            "reply": reply or "",
                        })
                        added += 1
                    except Exception:
                        continue
                print(f"[GooglePlay {app_id} sort={sort_order} b{batch_idx}] +{added} (total {len(reviews)})")
                token = parsed[1][1] if (len(parsed) > 1 and isinstance(parsed[1], list) and len(parsed[1]) > 1) else None
                if not token or len(reviews) >= count:
                    break
                time.sleep(0.15)
            except Exception as e:
                print(f"[GooglePlay {app_id} sort={sort_order} b{batch_idx}] error: {e}")
                break
    return reviews


if __name__ == "__main__":
    ios_id, meta = discover_appstore_id("포토위젯")
    print(f"Selected iOS ID: {ios_id} ({meta.get('trackName')})")
    (DATA_DIR / "appstore_metadata.json").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    gp_id = discover_google_play_id("포토위젯")
    print(f"Selected GP ID: {gp_id}")

    ios_reviews = scrape_appstore(ios_id, ["kr"])
    gp_reviews = scrape_google_play_rpc(gp_id, "ko", "KR", count=500) if gp_id else []

    all_reviews = ios_reviews + gp_reviews
    (DATA_DIR / "reviews_raw.json").write_text(
        json.dumps(all_reviews, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"Saved total {len(all_reviews)} reviews (iOS: {len(ios_reviews)}, Android: {len(gp_reviews)})")
