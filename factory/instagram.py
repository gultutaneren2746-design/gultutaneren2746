"""Instagram Reels paylaşım paketi.

Üretilen videodan Instagram'a hazır paket çıkarır:
  output/<id>/instagram.json  – Metricool createScheduledPost 'info' gövdesi (media URL'si boş)
  output/<id>/instagram.txt   – kopyala-yapıştır açıklama
ve videonun Reels şartlarını kontrol eder.
"""
from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

CAPTION_MAX = 2200
HASHTAG_MAX = 5          # Instagram'ın güncel önerisi: az ve konuya özel hashtag
REELS_MAX_SEC = 180


def probe(video: Path) -> dict:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                          "stream=codec_type,codec_name,width,height,r_frame_rate:format=duration,size",
                          "-of", "json", str(video)], capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def check_video(video: Path) -> list[str]:
    info = probe(video)
    issues = []
    v = next((s for s in info["streams"] if s["codec_type"] == "video"), None)
    a = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    dur = float(info["format"]["duration"])
    if not v or v["codec_name"] != "h264":
        issues.append("video H.264 değil")
    elif abs(v["width"] / v["height"] - 9 / 16) > 0.01:
        issues.append(f"oran 9:16 değil ({v['width']}x{v['height']})")
    if not a or a["codec_name"] != "aac":
        issues.append("ses AAC değil")
    if dur > REELS_MAX_SEC:
        issues.append(f"süre {dur:.0f} sn > {REELS_MAX_SEC} sn")
    if dur < 3:
        issues.append("süre 3 sn'den kısa")
    if int(info["format"]["size"]) > 1_000_000_000:
        issues.append("dosya 1 GB'tan büyük")
    return issues


def clean_tags(tags: list[str], limit: int = HASHTAG_MAX) -> list[str]:
    seen, out = set(), []
    for t in tags:
        t = re.sub(r"[^\wçğıöşüÇĞİÖŞÜ]", "", t.lstrip("#"))
        if t and t.lower() not in seen and t.lower() not in {"shorts", "tiktokturkiye", "tiktok", "youtubeshorts"}:
            seen.add(t.lower())
            out.append("#" + t)
    return out[:limit]


def caption(script: dict, limit_tags: int = HASHTAG_MAX) -> str:
    post = script.get("post", {})
    head = post.get("title") or (script.get("title") or "").replace("\n", " ")
    body = post.get("caption", "")
    cta = post.get("cta", "Daha fazla ilginç bilgi için takip et 🔔")
    tags = " ".join(clean_tags(post.get("hashtags", []), limit_tags))
    text = "\n\n".join(x for x in (head, body, cta, tags) if x)
    if len(text) > CAPTION_MAX:
        body = body[: CAPTION_MAX - len(text) + len(body) - 1].rsplit(" ", 1)[0] + "…"
        text = "\n\n".join(x for x in (head, body, cta, tags) if x)
    return text


CAPTION_LINT = Path(__file__).resolve().parent.parent / ".claude" / "skills" / "ig-caption" / "caption.py"
_FOLD = str.maketrans("çğıöşüÇĞİÖŞÜ", "cgiosuCGIOSU")
TR_ASKS = re.compile(r"(?i)takip et|yorum(lara)? yaz|kaydet|paylaş|beğen|link|DM|mesaj at")


def lint_caption(text: str) -> list[dict]:
    """/ig-caption denetleyicisi. Türkçe harfler ASCII'ye katlanır (1:1, uzunluk aynı) ki hashtag'ler bölünmesin.
    Denetleyicinin çağrı (ask) kalıpları İngilizce olduğundan ONE ASK Türkçe kalıplarla yeniden değerlendirilir."""
    if not CAPTION_LINT.exists():
        return [{"check": "IG-CAPTION", "status": "SKIP", "detail": "ig-caption skill'i kurulu değil"}]
    r = subprocess.run(["python3", "-I", str(CAPTION_LINT), "-", "--json"], input=text.translate(_FOLD),
                       capture_output=True, text=True)
    if r.returncode not in (0, 1) or not r.stdout.strip():
        return [{"check": "IG-CAPTION", "status": "ERROR", "detail": r.stderr.strip()[:200]}]
    checks = json.loads(r.stdout)["checks"]
    for c in checks:
        if c["check"] == "ONE ASK" and c["status"] != "PASS":
            n = len(TR_ASKS.findall(text))
            c.update(status="PASS" if n == 1 else "WARN",
                     detail=f"{n} Türkçe çağrı" + ("" if n == 1 else " (tek bir çağrı önerilir)"))
    return checks


def pack(script_path: Path, out_root: Path) -> Path:
    script = json.loads(Path(script_path).read_text(encoding="utf-8"))
    d = out_root / script["id"]
    video = d / f"{script['id']}.mp4"
    if not video.exists():
        raise FileNotFoundError(f"önce videoyu üretin: python -m factory build {script_path}")
    issues = check_video(video)
    text = caption(script)
    cover_ms = None
    tl = d / "work" / "timeline.json"
    if tl.exists():
        t = json.loads(tl.read_text(encoding="utf-8"))
        ov = t["scenes"][0].get("overlay") or {}
        cover_ms = int((t["scenes"][0]["start"] + ov.get("at", 0.5) + 1.6) * 1000)
    info = {
        "autoPublish": True,
        "draft": False,
        "text": text,
        "firstCommentText": "",
        "media": [],                      # ← videonun herkese açık URL'si buraya (Google Drive / Dropbox / https)
        "mediaAltText": [],
        "providers": [{"network": "instagram"}],
        "instagramData": {"type": "REEL", "showReelOnFeed": True, "isAiGenerated": True},
        "shortener": False,
        "smartLinkData": {"ids": []},
        "descendants": [],
        "hasNotReadNotes": False,
    }
    if cover_ms:
        info["videoCoverMilliseconds"] = cover_ms
    lint = lint_caption(text)
    (d / "instagram.json").write_text(json.dumps({"info": info, "checks": issues, "caption_lint": lint,
                                                  "hook": script.get("hook"), "sources": script.get("sources", [])},
                                                 ensure_ascii=False, indent=2), encoding="utf-8")
    (d / "instagram.txt").write_text(text, encoding="utf-8")
    return d / "instagram.json"
