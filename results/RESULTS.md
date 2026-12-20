# Human Language Ambiguity & Clarity Audit — Results Summary

Generated deterministically from `web/data/ambiguity.json` via `node scripts/results.mjs`.

> **Scope note (orthogonal to LLM tokenization):** This audit measures human reading and comprehension ambiguity—orthographic depth, homophony density, morphological syncretism, deictic/pragmatic collapse, boundary ambiguity, and cross-script mutual readability. It does **not** measure UTF-8 byte lengths or BPE token costs.

## Atlas Coverage

- **Ambiguity profiles scored:** 18 languages (12 Indic + 6 world baselines)
- **Total atlas languages:** 28 languages
- **Phoneme inventory rows:** 1,062 total rows across all 28 languages (663 rows across the 18 profiled languages)
- **Similarity pairs:** 13 pairs
- **Curated ambiguity examples:** 14 examples
- **Etymology corpus context:** 88 etymologies / 214 attested steps
- **Default composite weights:** `orthographic_depth` 0.25 · `homophony_density` 0.25 · `morphological_syncretism` 0.20 · `deictic_pragmatic_collapse` 0.15 · `boundary_ambiguity` 0.15

## Headline Clarity Rankings (Default Weights)

- **Clearest overall (and Indic):** Santali (`sat`) — Clarity **82.40** / 100 (composite ambiguity 17.60)
- **Most ambiguous overall:** Mandarin Chinese (`zh`) — Clarity **33.20** / 100 (composite ambiguity 66.80)
- **Most ambiguous Indic language:** Urdu (`ur`) — Clarity **46.20** / 100 (unvocalized abjad depth 74.0)
- **Mean clarity:** 63.79 overall · 69.73 Indic · 51.91 world baselines

| Rank | Language | Script | Ortho | Homophony | Syncretism | Deictic | Boundary | Ambiguity | Clarity |
|---:|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | Santali (`sat`) | Ol Chiki | 8.0 | 24.0 | 18.0 | 16.0 | 24.0 | 17.60 | **82.40** |
| 2 | Telugu (`te`) | Telugu | 10.0 | 28.0 | 24.0 | 22.0 | 34.0 | 22.70 | **77.30** |
| 3 | Kannada (`kn`) | Kannada | 9.0 | 26.0 | 24.0 | 34.0 | 32.0 | 23.45 | **76.55** |
| 4 | Malayalam (`ml`) | Malayalam | 14.0 | 27.0 | 26.0 | 20.0 | 42.0 | 24.75 | **75.25** |
| 5 | Marathi (`mr`) | Devanagari | 22.0 | 33.0 | 27.0 | 19.0 | 23.0 | 25.45 | **74.55** |
| 6 | Gujarati (`gu`) | Gujarati | 20.0 | 34.0 | 28.0 | 22.0 | 24.0 | 26.00 | **74.00** |
| 7 | Tamil (`ta`) | Tamil | 24.0 | 28.0 | 22.0 | 18.0 | 40.0 | 26.10 | **73.90** |
| 8 | Spanish (`es`) | Latin | 11.0 | 32.0 | 36.0 | 40.0 | 18.0 | 26.65 | **73.35** |
| 9 | Russian (`ru`) | Cyrillic | 24.0 | 34.0 | 18.0 | 38.0 | 20.0 | 26.80 | **73.20** |
| 10 | Sanskrit (`sa`) | Devanagari | 10.0 | 40.0 | 10.0 | 28.0 | 66.0 | 28.60 | **71.40** |
| 11 | Punjabi (`pa`) | Gurmukhi / Shahmukhi | 28.0 | 45.0 | 42.0 | 46.0 | 25.0 | 37.30 | **62.70** |
| 12 | Hindi (`hi`) | Devanagari | 25.0 | 46.0 | 40.0 | 56.0 | 24.0 | 37.75 | **62.25** |
| 13 | Bengali (`bn`) | Bengali–Assamese | 36.0 | 44.0 | 48.0 | 42.0 | 26.0 | 39.80 | **60.20** |
| 14 | Arabic (MSA) (`ar`) | Arabic Abjad | 78.0 | 52.0 | 26.0 | 42.0 | 32.0 | 48.80 | **51.20** |
| 15 | Urdu (`ur`) | Perso-Arabic (Nastaliq) | 74.0 | 54.0 | 40.0 | 56.0 | 36.0 | 53.80 | **46.20** |
| 16 | Japanese (`ja`) | Kanji + Hiragana + Katakana | 62.0 | 74.0 | 32.0 | 38.0 | 54.0 | 54.20 | **45.80** |
| 17 | English (`en`) | Latin | 88.0 | 68.0 | 76.0 | 52.0 | 22.0 | 65.30 | **34.70** |
| 18 | Mandarin Chinese (`zh`) | Hanzi (Logographic) | 58.0 | 86.0 | 82.0 | 34.0 | 62.0 | 66.80 | **33.20** |

## Spoken Closeness vs. Script Readability Gaps

- **Hindi–Urdu (`hi-ur`):** 96.0% colloquial, 95.0% phonological, 99.0% syntactic → **96.7% spoken closeness**, vs. **0.0% script readability** (gap: **+96.7 pts**).
- **Hindi–Marathi (`hi-mr`):** 68.0% colloquial, 84.0% phonological, 83.0% syntactic → **78.3% spoken closeness**, vs. **94.0% script readability** (gap: **-15.7 pts**, shared-script boost).

| Pair | Colloquial | Formal | Phonological | Syntactic | Spoken Mean | Script Readability | Spoken − Script Gap | Regime |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Hindi–Urdu (`hi-ur`) | 96.0% | 42.0% | 95.0% | 99.0% | 96.7% | 0.0% | +96.7 pts | Script barrier (spoken close, script opaque) |
| Tamil–Kannada (`ta-kn`) | 54.0% | 52.0% | 70.0% | 84.0% | 69.3% | 15.0% | +54.3 pts | Script barrier (spoken close, script opaque) |
| Bengali–Odia (`bn-or`) | 72.0% | 82.0% | 80.0% | 86.0% | 79.3% | 30.0% | +49.3 pts | Script barrier (spoken close, script opaque) |
| Marathi–Kannada (`mr-kn`) | 32.0% | 58.0% | 78.0% | 72.0% | 60.7% | 12.0% | +48.7 pts | Script barrier (spoken close, script opaque) |
| Hindi–Punjabi (`hi-pa`) | 75.0% | 70.0% | 78.0% | 90.0% | 81.0% | 38.0% | +43.0 pts | Script barrier (spoken close, script opaque) |
| Sanskrit–Tamil (`sa-ta`) | 18.0% | 32.0% | 58.0% | 68.0% | 48.0% | 5.0% | +43.0 pts | Script barrier (spoken close, script opaque) |
| Tamil–Malayalam (`ta-ml`) | 72.0% | 65.0% | 82.0% | 86.0% | 80.0% | 42.0% | +38.0 pts | Script barrier (spoken close, script opaque) |
| Hindi–English (`hi-en`) | 14.0% | 22.0% | 42.0% | 30.0% | 28.7% | 0.0% | +28.7 pts | Low mutual intelligibility |
| Marathi–Gujarati (`mr-gu`) | 66.0% | 79.0% | 85.0% | 84.0% | 78.3% | 65.0% | +13.3 pts | High spoken & script overlap |
| Marathi–Konkani (`mr-kok`) | 76.0% | 80.0% | 90.0% | 88.0% | 84.7% | 88.0% | -3.3 pts | High spoken & script overlap |
| Kannada–Telugu (`kn-te`) | 56.0% | 76.0% | 92.0% | 85.0% | 77.7% | 82.0% | -4.3 pts | Shared-script boost |
| Hindi–Marathi (`hi-mr`) | 68.0% | 82.0% | 84.0% | 83.0% | 78.3% | 94.0% | -15.7 pts | Shared-script boost |
| Bengali–Assamese (`bn-as`) | 76.0% | 84.0% | 74.0% | 89.0% | 79.7% | 96.0% | -16.3 pts | Shared-script boost |
