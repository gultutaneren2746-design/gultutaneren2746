"""/ig-reel entegrasyonu: kanca seçeneklerini ig-reel'in hookscore.py'si ile puanla, en iyisini uygula.

hookscore.py İngilizce kurallarla çalışır (kelime ayırıcısı ş/ğ/ı tanımaz, durak/vaat kalıpları
İngilizcedir). Bu yüzden her Türkçe kanca, aslına sadık bir İngilizce karşılıkla ("en") birlikte
yazılır ve puanlanan odur. Uzunluk puanı da İngilizce kelime sayısından tahmin edilir; asıl süre
kontrolü seslendirmeden sonra gerçek ses süresiyle yapılır (`hook_seconds`).
"""
from __future__ import annotations

import importlib.util
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKILL = ROOT / ".claude" / "skills" / "ig-reel"
PASS = 50.0          # ig-reel kuralı: en iyi kanca 50'nin altındaysa kanca yok demektir
MAX_HOOK_SEC = 3.0   # ig-reel kuralı: kanca 3 saniyede bitmeli


def _hookscore():
    spec = importlib.util.spec_from_file_location("ig_hookscore", SKILL / "hookscore.py")
    if spec is None or not (SKILL / "hookscore.py").exists():
        raise FileNotFoundError("ig-reel skill'i kurulu değil: .claude/skills/ig-reel/hookscore.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def formulas() -> list[dict]:
    d = json.loads((SKILL / "hooks.json").read_text(encoding="utf-8"))
    return [{"id": h["id"], "name": h["name"], "template": h.get("template", "")} for h in d["hooks"]]


def score(en: str) -> dict:
    results, overall, verdict, flags = _hookscore().run(en)
    weakest = min(results, key=lambda k: results[k][0])
    return {"score": round(overall, 1), "verdict": verdict, "weakest": weakest,
            "checks": {k: round(v[0]) for k, v in results.items()}, "flags": flags}


def rank(options: list[dict]) -> list[dict]:
    out = [{**o, **score(o["en"])} for o in options]
    return sorted(out, key=lambda o: -o["score"])


def first_sentence(text: str) -> str:
    m = re.match(r"(.+?[.!?…])(\s|$)", text.strip())
    return m.group(1) if m else text.strip()


def apply(script: dict, opt: dict) -> dict:
    """Kazanan kancayı 1. sahnenin başına koy (önceki kancanın ya da ilk cümlenin yerine), ekran kartını başlık yap."""
    sc0 = script["scenes"][0]
    text = sc0["text"].strip()
    plain = text.replace("*", "")
    cands = [(script.get("hook") or {}).get("tr", "")] + [o.get("tr", "") for o in script.get("hook_options", [])]
    prev = max((c for c in cands if c and plain.startswith(c.replace("*", ""))), key=len, default="")
    if prev and plain.startswith(prev.replace("*", "")):
        # yıldızları koruyarak önceki kancanın kapladığı karakterleri say
        n, k = 0, 0
        while k < len(prev.replace("*", "")) and n < len(text):
            if text[n] != "*":
                k += 1
            n += 1
        if text[:n].count("*") % 2 == 1 and text[n:n + 1] == "*":  # açık kalan vurguyu kapat
            n += 1
        rest = text[n:]
    else:
        rest = text[len(first_sentence(text)):]
    sc0["text"] = (opt["tr"].strip() + " " + rest.strip()).strip()
    sc0.pop("say", None)
    if opt.get("on_screen"):
        script["title"] = opt["on_screen"]
    script["hook"] = {k: opt[k] for k in ("formula", "tr", "en", "on_screen", "score", "verdict") if k in opt}
    return script


def hook_seconds(tl: dict, hook_text: str | None = None) -> float:
    """Gerçek seslendirmede kancanın süresi (kanca metni verilmezse ilk cümle)."""
    words = [w for w in tl["captions"] for w in w["words"]]
    if not words:
        return 0.0
    t0 = words[0]["s"]
    end_voice = tl["voice"][0]["t"] + tl["voice"][0]["dur"]
    if hook_text:
        n = len(hook_text.split())
        return round((words[n]["s"] if n < len(words) and words[n]["s"] <= end_voice else end_voice) - t0, 2)
    for i, w in enumerate(words):
        if re.search(r"[.!?…]$", w.get("raw", w["t"])) or w["t"].endswith(("?", "!")):
            nxt = words[i + 1]["s"] if i + 1 < len(words) else tl["voice"][0]["t"] + tl["voice"][0]["dur"]
            return round(min(nxt, tl["voice"][0]["t"] + tl["voice"][0]["dur"]) - t0, 2)
    return round(tl["voice"][0]["dur"], 2)


def table(ranked: list[dict]) -> str:
    lines = ["KANCALAR (ig-reel hookscore, İngilizce karşılık üzerinden)"]
    for i, o in enumerate(ranked):
        mark = "->" if i == 0 else "  "
        lines.append(f"{mark} {o['score']:5.1f} {o['verdict']:6} #{o.get('formula', '?'):<22} {o['tr']}")
        lines.append(f"         en: {o['en']}")
        if o.get("on_screen"):
            lines.append(f"         ekran: {o['on_screen'].replace(chr(10), ' / ')}")
        lines.append(f"         en zayıf: {o['weakest']} {o['checks']}" + (f"  UYARI: {o['flags']}" if o["flags"] else ""))
    if ranked and ranked[0]["score"] < PASS:
        lines.append(f"!! En iyi kanca {PASS:.0f} altında: ig-reel kuralına göre kanca henüz yok.")
    return "\n".join(lines)
