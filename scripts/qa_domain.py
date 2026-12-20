#!/usr/bin/env python3
"""Domain and hygiene QA invariants for language-ambiguity-clarity-audit."""
from __future__ import annotations

import json
import math
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "web" / "data" / "ambiguity.json"

AXES = (
    "orthographic_depth",
    "homophony_density",
    "morphological_syncretism",
    "deictic_pragmatic_collapse",
    "boundary_ambiguity",
)

TEXT_EXTS = {
    ".py", ".js", ".mjs", ".html", ".css", ".md", ".json", ".sh", ".yml", ".yaml", ".txt",
}

# Build forbidden regexes dynamically so this QA script never self-matches.
FORBIDDEN = [
    ("local home path", re.compile(r"/" + r"home" + r"/" + r"dev/")),
    ("tailnet ip", re.compile(r"\b100\.(?:6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\.\d+\.\d+\b")),
    ("tunnel url", re.compile(r"trycloudflare" + r"\.com")),
    ("internal service", re.compile(r"frontdoor" + r"-tailnet")),
    ("internal overlay", re.compile(r"wip_" + r"overlay")),
    ("staging dir", re.compile(r"github_" + r"staging")),
    ("queue file", re.compile(r"queue" + r"\.json")),
    ("publish script", re.compile(r"publish_" + r"batch")),
    ("personal email", re.compile(r"[A-Za-z0-9._%+-]+@" + r"gmail\.com", re.I)),
    ("cf token", re.compile(r"CLOUDFLARE_" + r"API_TOKEN")),
    ("hf token", re.compile(r"\bhf_" + r"[A-Za-z0-9]{15,}\b")),
    ("api key", re.compile(r"\bsk-" + r"[A-Za-z0-9]{20,}\b")),
    ("internal doc", re.compile(r"\b(?:HANDOFF|RUNNING|STORAGE|AGENTS|CLAUDE|GEMINI)" + r"\.md\b")),
]


def scan_hygiene() -> None:
    issues: list[str] = []
    for root, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in (".git", "__pycache__", ".venv", "node_modules")]
        for fn in files:
            fp = Path(root) / fn
            if fp.suffix.lower() not in TEXT_EXTS:
                continue
            rel = str(fp.relative_to(ROOT))
            # Skip stage.sh? No, check it too — it uses $HOME, not a hardcoded path.
            txt = fp.read_text(encoding="utf-8", errors="ignore")
            for label, pat in FORBIDDEN:
                if label == "staging dir" and rel == "scripts/stage.sh":
                    continue
                m = pat.search(txt)
                if m:
                    issues.append(f"{rel}: {label} ({m.group(0)[:40]})")
            if fp.suffix.lower() == ".html":
                if re.search(r'https?://(?:fonts\.googleapis|cdn\.jsdelivr|unpkg\.com|cdnjs\.cloudflare)', txt, re.I):
                    issues.append(f"{rel}: external CDN reference detected")
    assert not issues, "Hygiene failures:\n  " + "\n  ".join(issues)


def main() -> None:
    d = json.loads(DATA.read_text(encoding="utf-8"))
    meta = d["meta"]
    profiles = d["profiles"]
    pairs = d["similarity_pairs"]
    examples = d["examples"]

    assert len(profiles) == 18, f"Expected 18 ambiguity profiles, got {len(profiles)}"
    assert len(pairs) == 13, f"Expected 13 similarity pairs, got {len(pairs)}"
    assert len(examples) == 14, f"Expected 14 ambiguity examples, got {len(examples)}"
    assert meta["total_phonemes"] == 1062, f"Expected 1062 phonemes, got {meta['total_phonemes']}"
    assert meta["total_languages"] == 28, f"Expected 28 languages, got {meta['total_languages']}"

    for p in profiles:
        for k in (*AXES, "composite_ambiguity", "clarity_score"):
            v = p[k]
            assert isinstance(v, (int, float)) and math.isfinite(v) and 0.0 <= v <= 100.0, f"{p['code']}.{k}={v}"
        assert abs((p["composite_ambiguity"] + p["clarity_score"]) - 100.0) <= 0.01, p["code"]
        assert p["phoneme_rows"] > 0, f"{p['code']} missing phoneme count"

    pair_map = {x["id"]: x for x in pairs}
    assert "hi-ur" in pair_map and "hi-mr" in pair_map
    hi_ur = pair_map["hi-ur"]
    hi_mr = pair_map["hi-mr"]
    assert hi_ur["lexical_colloquial"] == 96.0
    assert hi_ur["phonological_sim"] == 95.0
    assert hi_ur["script_mutual_readability"] == 0.0
    assert hi_mr["lexical_colloquial"] == 68.0
    assert hi_mr["script_mutual_readability"] == 94.0

    scan_hygiene()
    print(
        f"OK: {len(profiles)} ambiguity profiles, {len(pairs)} similarity pairs, "
        f"{meta['total_phonemes']} total phonemes, hygiene clean"
    )


if __name__ == "__main__":
    main()
