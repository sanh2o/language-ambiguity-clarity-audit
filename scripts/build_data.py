#!/usr/bin/env python3
"""Build compact web/data/ambiguity.json from BharataBhashaAtlas SQLite (read-only).

Uses Path.home() so no machine-specific home directory path is hardcoded.
"""
from __future__ import annotations

import json
import sqlite3
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = Path.home() / "projects" / "BharataBhashaAtlas" / "main" / "data" / "bhasha_atlas.db"
OUT_PATH = ROOT / "web" / "data" / "ambiguity.json"

DEFAULT_WEIGHTS = {
    "orthographic_depth": 0.25,
    "homophony_density": 0.25,
    "morphological_syncretism": 0.20,
    "deictic_pragmatic_collapse": 0.15,
    "boundary_ambiguity": 0.15,
}

FALLBACK_SCRIPT_TYPES = {
    "te": "abugida",
    "es": "alphabet",
    "ru": "alphabet",
    "en": "alphabet",
    "ja": "syllabary_logographic",
    "zh": "logographic",
}


def connect_ro(path: Path) -> sqlite3.Connection:
    if not path.is_file():
        raise FileNotFoundError(f"Source SQLite database not found: {path}")
    uri = f"file:{path.as_posix()}?mode=ro"
    conn = sqlite3.connect(uri, uri=True)
    conn.row_factory = sqlite3.Row
    return conn


def short_family(family: str, is_indian: int) -> str:
    if is_indian:
        return family
    if "Romance" in family:
        return "World Baseline · Romance"
    if "Slavic" in family:
        return "World Baseline · Slavic"
    if "Germanic" in family:
        return "World Baseline · Germanic"
    if "Afroasiatic" in family or "Semitic" in family:
        return "World Baseline · Semitic"
    if "Japonic" in family:
        return "World Baseline · Japonic"
    if "Sinitic" in family:
        return "World Baseline · Sinitic"
    return "World Baseline"


def main() -> None:
    conn = connect_ro(DB_PATH)
    try:
        cur = conn.cursor()

        total_languages = cur.execute("SELECT COUNT(*) FROM languages").fetchone()[0]
        total_phonemes = cur.execute("SELECT COUNT(*) FROM phonemes").fetchone()[0]
        phoneme_counts = {
            r["lang_code"]: int(r["c"])
            for r in cur.execute(
                "SELECT lang_code, COUNT(*) AS c FROM phonemes GROUP BY lang_code"
            ).fetchall()
        }

        prof_rows = cur.execute(
            """
            SELECT
                ap.lang_code,
                ap.orthographic_depth,
                ap.homophony_density,
                ap.morphological_syncretism,
                ap.deictic_pragmatic_collapse,
                ap.boundary_ambiguity,
                ap.composite_ambiguity,
                ap.clarity_score,
                ap.summary,
                ap.strengths,
                ap.pitfalls,
                ap.methodology_note,
                l.iso639_3,
                l.name,
                l.native_name,
                l.family,
                l.subfamily,
                l.region,
                l.is_indian,
                l.is_classical,
                l.is_scheduled,
                l.primary_script,
                l.script_code,
                l.speakers_millions,
                l.total_phonemes AS declared_phonemes,
                l.consonant_count,
                l.vowel_count,
                l.has_tones,
                l.has_clusivity,
                l.gender_count,
                l.case_count,
                l.word_order,
                l.morphological_type,
                l.color_hex,
                s.script_type,
                s.direction
            FROM ambiguity_profiles ap
            JOIN languages l ON l.code = ap.lang_code
            LEFT JOIN scripts s ON s.code = l.script_code
            ORDER BY ap.clarity_score DESC, ap.lang_code ASC
            """
        ).fetchall()

        profiles = []
        for r in prof_rows:
            code = r["lang_code"]
            stype = r["script_type"] or FALLBACK_SCRIPT_TYPES.get(code, "other")
            direction = r["direction"] or ("RTL" if stype == "abjad" else "LTR")
            profiles.append(
                {
                    "code": code,
                    "iso639_3": r["iso639_3"],
                    "name": r["name"],
                    "native_name": r["native_name"],
                    "family": short_family(r["family"], r["is_indian"]),
                    "family_raw": r["family"],
                    "subfamily": r["subfamily"],
                    "is_indian": bool(r["is_indian"]),
                    "is_classical": bool(r["is_classical"]),
                    "is_scheduled": bool(r["is_scheduled"]),
                    "primary_script": r["primary_script"],
                    "script_code": r["script_code"],
                    "script_type": stype,
                    "direction": direction,
                    "speakers_millions": float(r["speakers_millions"]) if r["speakers_millions"] is not None else 0.0,
                    "phoneme_rows": phoneme_counts.get(code, 0),
                    "declared_phonemes": int(r["declared_phonemes"] or 0),
                    "consonant_count": int(r["consonant_count"] or 0),
                    "vowel_count": int(r["vowel_count"] or 0),
                    "has_tones": bool(r["has_tones"]),
                    "has_clusivity": bool(r["has_clusivity"]),
                    "gender_count": int(r["gender_count"] or 0),
                    "case_count": int(r["case_count"] or 0),
                    "word_order": r["word_order"],
                    "morphological_type": r["morphological_type"],
                    "orthographic_depth": float(r["orthographic_depth"]),
                    "homophony_density": float(r["homophony_density"]),
                    "morphological_syncretism": float(r["morphological_syncretism"]),
                    "deictic_pragmatic_collapse": float(r["deictic_pragmatic_collapse"]),
                    "boundary_ambiguity": float(r["boundary_ambiguity"]),
                    "composite_ambiguity": float(r["composite_ambiguity"]),
                    "clarity_score": float(r["clarity_score"]),
                    "summary": r["summary"],
                    "strengths": r["strengths"],
                    "pitfalls": r["pitfalls"],
                    "methodology_note": r["methodology_note"],
                }
            )

        pair_rows = cur.execute(
            """
            SELECT
                sp.id,
                sp.lang_a,
                sp.lang_b,
                la.name AS name_a,
                lb.name AS name_b,
                la.primary_script AS script_a,
                lb.primary_script AS script_b,
                la.family AS family_a,
                lb.family AS family_b,
                sp.lexical_colloquial,
                sp.lexical_formal,
                sp.phonological_sim,
                sp.syntactic_sim,
                sp.script_mutual_readability,
                sp.overall_similarity,
                sp.shared_features,
                sp.key_divergences,
                sp.citation
            FROM similarity_pairs sp
            LEFT JOIN languages la ON la.code = sp.lang_a
            LEFT JOIN languages lb ON lb.code = sp.lang_b
            ORDER BY sp.overall_similarity DESC, sp.lang_a ASC, sp.lang_b ASC
            """
        ).fetchall()

        pairs = [
            {
                "id": f"{r['lang_a']}-{r['lang_b']}",
                "lang_a": r["lang_a"],
                "lang_b": r["lang_b"],
                "name_a": r["name_a"],
                "name_b": r["name_b"],
                "label": f"{r['name_a']}–{r['name_b']}",
                "script_a": r["script_a"],
                "script_b": r["script_b"],
                "same_family": r["family_a"] == r["family_b"],
                "lexical_colloquial": float(r["lexical_colloquial"]),
                "lexical_formal": float(r["lexical_formal"]),
                "phonological_sim": float(r["phonological_sim"]),
                "syntactic_sim": float(r["syntactic_sim"]),
                "script_mutual_readability": float(r["script_mutual_readability"]),
                "overall_similarity": float(r["overall_similarity"]),
                "shared_features": r["shared_features"],
                "key_divergences": r["key_divergences"],
                "citation": r["citation"],
            }
            for r in pair_rows
        ]

        ex_rows = cur.execute(
            """
            SELECT
                ae.id,
                ae.lang_code,
                l.name AS lang_name,
                ae.dimension,
                ae.term_native,
                ae.term_translit,
                ae.ipa,
                ae.meanings_json,
                ae.comparison_lang,
                lc.name AS comparison_lang_name,
                ae.comparison_note,
                ae.severity,
                ae.source_note
            FROM ambiguity_examples ae
            LEFT JOIN languages l ON l.code = ae.lang_code
            LEFT JOIN languages lc ON lc.code = ae.comparison_lang
            ORDER BY ae.id ASC
            """
        ).fetchall()

        examples = []
        for r in ex_rows:
            meanings = json.loads(r["meanings_json"]) if r["meanings_json"] else []
            examples.append(
                {
                    "id": int(r["id"]),
                    "lang_code": r["lang_code"],
                    "lang_name": r["lang_name"],
                    "dimension": r["dimension"],
                    "term_native": r["term_native"],
                    "term_translit": r["term_translit"],
                    "ipa": r["ipa"],
                    "meanings": meanings,
                    "comparison_lang": r["comparison_lang"],
                    "comparison_lang_name": r["comparison_lang_name"],
                    "comparison_note": r["comparison_note"],
                    "severity": r["severity"],
                    "source_note": r["source_note"],
                }
            )

        reg_rows = cur.execute(
            """
            SELECT concept, register_level, hindi_native, hindi_translit,
                   urdu_native, urdu_translit, marathi_native, marathi_translit,
                   english_gloss, overlap_pct, etymology_note
            FROM register_comparisons
            ORDER BY id ASC
            """
        ).fetchall()
        register_comparisons = [dict(r) for r in reg_rows]

        etym_total = cur.execute("SELECT COUNT(*) FROM etymologies").fetchone()[0]
        etym_steps_total = cur.execute("SELECT COUNT(*) FROM etymology_steps").fetchone()[0]
        etym_pathways = Counter(
            r["pathway_type"] for r in cur.execute("SELECT pathway_type FROM etymologies").fetchall()
        )
        top_pathways = [
            {"pathway": k, "count": v}
            for k, v in sorted(etym_pathways.items(), key=lambda kv: (-kv[1], kv[0]))
        ]

        citations = [
            dict(r)
            for r in cur.execute(
                "SELECT id, author, year, title, publisher, category, relevance FROM citations ORDER BY id ASC"
            ).fetchall()
        ]

        payload = {
            "meta": {
                "title": "Human Language Ambiguity & Clarity Audit",
                "source_db": "BharataBhashaAtlas (bhasha_atlas.db, read-only SQLite snapshot)",
                "scope_note": (
                    "Orthogonal to LLM tokenization: evaluates human reading, orthographic depth, "
                    "homophony, morphological syncretism, deictic collapse, boundary ambiguity, "
                    "and cross-script mutual readability rather than UTF-8 byte length or BPE token cost."
                ),
                "total_languages": int(total_languages),
                "ambiguity_profile_count": len(profiles),
                "indic_profile_count": sum(1 for p in profiles if p["is_indian"]),
                "world_baseline_count": sum(1 for p in profiles if not p["is_indian"]),
                "total_phonemes": int(total_phonemes),
                "profile_phoneme_rows": sum(p["phoneme_rows"] for p in profiles),
                "similarity_pair_count": len(pairs),
                "ambiguity_example_count": len(examples),
                "register_comparison_count": len(register_comparisons),
                "citation_count": len(citations),
                "default_weights": DEFAULT_WEIGHTS,
                "etymology_summary": {
                    "etymologies": int(etym_total),
                    "etymology_steps": int(etym_steps_total),
                    "pathway_counts": top_pathways,
                },
            },
            "profiles": profiles,
            "similarity_pairs": pairs,
            "examples": examples,
            "register_comparisons": register_comparisons,
            "citations": citations,
        }
    finally:
        conn.close()

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(
        f"Wrote {OUT_PATH.name}: {len(profiles)} profiles, {len(pairs)} pairs, "
        f"{len(examples)} examples, {total_phonemes} total phonemes "
        f"({OUT_PATH.stat().st_size / 1024:.1f} KB)"
    )


if __name__ == "__main__":
    main()
