# Human Language Ambiguity & Clarity Audit

5-axis human reading and comprehension ambiguity audit across **18 languages** (12 Indic + 6 world baselines), grounded in the **BharataBhashaAtlas** read-only SQLite snapshot (`28` atlas languages, `1,062` phoneme rows, `13` mutual-intelligibility pairs, `14` curated ambiguity examples, and `88` traced etymologies / `214` steps).

**Live app:** https://sanh2o.github.io/language-ambiguity-clarity-audit/

> **Orthogonal to LLM tokenization:** This study measures *human* ambiguity—orthographic depth, homophony density, morphological syncretism, deictic/pragmatic collapse, boundary ambiguity, and cross-script mutual readability. It does **not** measure UTF-8 byte inflation or BPE token cost.

## Headline Findings (Default Weights: 25/25/20/15/15)

- **Clearest overall (and Indic):** Santali (`sat`) — Clarity **82.40 / 100** (Ol Chiki near-1:1 orthography).
- **Most ambiguous overall:** Mandarin Chinese (`zh`) — Clarity **33.20 / 100** (homophony 86, syncretism 82, boundary 62).
- **Most ambiguous Indic language:** Urdu (`ur`) — Clarity **46.20 / 100** (unvocalized Perso-Arabic abjad depth 74).
- **Hindi–Urdu vs. Hindi–Marathi script chasm:**
  - `hi-ur`: **96%** colloquial / **95%** phonological / **99%** syntactic (**96.7%** spoken mean) vs. **0%** script readability (**+96.7 pts** gap).
  - `hi-mr`: **68%** colloquial / **84%** phonological / **83%** syntactic (**78.3%** spoken mean) vs. **94%** script readability (**−15.7 pts** spoken gap; **−26.0 pts** colloquial shared-script boost).

## Run Locally

```bash
python3 scripts/build_data.py
node --test tests/model.test.mjs
python3 scripts/qa_domain.py
node scripts/results.mjs
```

`scripts/build_data.py` locates the atlas database via `Path.home() / "projects/BharataBhashaAtlas/main/data/bhasha_atlas.db"` and opens it read-only (`?mode=ro`).

## License

MIT (see `LICENSE`).
