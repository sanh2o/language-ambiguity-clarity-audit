import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  DEFAULT_WEIGHTS,
  estimateReadingAcquisition,
  portfolioSummary,
} from '../web/js/model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = JSON.parse(readFileSync(path.join(ROOT, 'web/data/ambiguity.json'), 'utf8'));
const RES_DIR = path.join(ROOT, 'results');
mkdirSync(RES_DIR, { recursive: true });

const sum = portfolioSummary(DATA, DEFAULT_WEIGHTS);

const csvHeader = [
  'rank',
  'code',
  'name',
  'family',
  'is_indian',
  'primary_script',
  'script_type',
  'phoneme_rows',
  'orthographic_depth',
  'homophony_density',
  'morphological_syncretism',
  'deictic_pragmatic_collapse',
  'boundary_ambiguity',
  'composite_ambiguity',
  'clarity_score',
  'band',
  'decoding_load_index',
  'decoding_tier',
].join(',');

const csvCell = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const csvRows = sum.ranked.map((r) => {
  const acq = estimateReadingAcquisition(r, r.script_type);
  return [
    r.rank,
    r.code,
    r.name,
    r.family,
    r.is_indian ? 'yes' : 'no',
    r.primary_script,
    r.script_type,
    r.phoneme_rows,
    r.orthographic_depth.toFixed(1),
    r.homophony_density.toFixed(1),
    r.morphological_syncretism.toFixed(1),
    r.deictic_pragmatic_collapse.toFixed(1),
    r.boundary_ambiguity.toFixed(1),
    r.compositeAmbiguity.toFixed(2),
    r.clarityScore.toFixed(2),
    r.band,
    acq.index.toFixed(2),
    acq.tier,
  ].map(csvCell).join(',');
});

writeFileSync(path.join(RES_DIR, 'results.csv'), `${csvHeader}\n${csvRows.join('\n')}\n`, 'utf8');

const fmt1 = (x) => x.toFixed(1);
const fmt2 = (x) => x.toFixed(2);
const hiUr = sum.hiUrGap;
const hiMr = sum.hiMrGap;

const mdLines = [
  '# Human Language Ambiguity & Clarity Audit — Results Summary',
  '',
  'Generated deterministically from `web/data/ambiguity.json` via `node scripts/results.mjs`.',
  '',
  '> **Scope note (orthogonal to LLM tokenization):** This audit measures human reading and comprehension ambiguity—orthographic depth, homophony density, morphological syncretism, deictic/pragmatic collapse, boundary ambiguity, and cross-script mutual readability. It does **not** measure UTF-8 byte lengths or BPE token costs.',
  '',
  '## Atlas Coverage',
  '',
  `- **Ambiguity profiles scored:** ${DATA.meta.ambiguity_profile_count} languages (${DATA.meta.indic_profile_count} Indic + ${DATA.meta.world_baseline_count} world baselines)`,
  `- **Total atlas languages:** ${DATA.meta.total_languages} languages`,
  `- **Phoneme inventory rows:** ${DATA.meta.total_phonemes.toLocaleString('en-US')} total rows across all ${DATA.meta.total_languages} languages (${DATA.meta.profile_phoneme_rows} rows across the 18 profiled languages)`,
  `- **Similarity pairs:** ${DATA.meta.similarity_pair_count} pairs`,
  `- **Curated ambiguity examples:** ${DATA.meta.ambiguity_example_count} examples`,
  `- **Etymology corpus context:** ${DATA.meta.etymology_summary.etymologies} etymologies / ${DATA.meta.etymology_summary.etymology_steps} attested steps`,
  '- **Default composite weights:** `orthographic_depth` 0.25 · `homophony_density` 0.25 · `morphological_syncretism` 0.20 · `deictic_pragmatic_collapse` 0.15 · `boundary_ambiguity` 0.15',
  '',
  '## Headline Clarity Rankings (Default Weights)',
  '',
  `- **Clearest overall (and Indic):** ${sum.clearest.name} (\`${sum.clearest.code}\`) — Clarity **${fmt2(sum.clearest.clarityScore)}** / 100 (composite ambiguity ${fmt2(sum.clearest.compositeAmbiguity)})`,
  `- **Most ambiguous overall:** ${sum.mostAmbiguous.name} (\`${sum.mostAmbiguous.code}\`) — Clarity **${fmt2(sum.mostAmbiguous.clarityScore)}** / 100 (composite ambiguity ${fmt2(sum.mostAmbiguous.compositeAmbiguity)})`,
  `- **Most ambiguous Indic language:** ${sum.indicMostAmbiguous.name} (\`${sum.indicMostAmbiguous.code}\`) — Clarity **${fmt2(sum.indicMostAmbiguous.clarityScore)}** / 100 (unvocalized abjad depth ${fmt1(sum.indicMostAmbiguous.orthographic_depth)})`,
  `- **Mean clarity:** ${fmt2(sum.meanClarity)} overall · ${fmt2(sum.indicMeanClarity)} Indic · ${fmt2(sum.worldMeanClarity)} world baselines`,
  '',
  '| Rank | Language | Script | Ortho | Homophony | Syncretism | Deictic | Boundary | Ambiguity | Clarity |',
  '|---:|---|---|---:|---:|---:|---:|---:|---:|---:|',
  ...sum.ranked.map(
    (r) =>
      `| ${r.rank} | ${r.name} (\`${r.code}\`) | ${r.primary_script} | ${fmt1(r.orthographic_depth)} | ${fmt1(r.homophony_density)} | ${fmt1(r.morphological_syncretism)} | ${fmt1(r.deictic_pragmatic_collapse)} | ${fmt1(r.boundary_ambiguity)} | ${fmt2(r.compositeAmbiguity)} | **${fmt2(r.clarityScore)}** |`,
  ),
  '',
  '## Spoken Closeness vs. Script Readability Gaps',
  '',
  `- **Hindi–Urdu (\`hi-ur\`):** ${fmt1(hiUr.colloquial)}% colloquial, ${fmt1(hiUr.phonological)}% phonological, ${fmt1(hiUr.syntactic)}% syntactic → **${fmt1(hiUr.spokenCloseness)}% spoken closeness**, vs. **${fmt1(hiUr.scriptReadability)}% script readability** (gap: **+${fmt1(hiUr.spokenVsScriptGap)} pts**).`,
  `- **Hindi–Marathi (\`hi-mr\`):** ${fmt1(hiMr.colloquial)}% colloquial, ${fmt1(hiMr.phonological)}% phonological, ${fmt1(hiMr.syntactic)}% syntactic → **${fmt1(hiMr.spokenCloseness)}% spoken closeness**, vs. **${fmt1(hiMr.scriptReadability)}% script readability** (gap: **${fmt1(hiMr.spokenVsScriptGap)} pts**, shared-script boost).`,
  '',
  '| Pair | Colloquial | Formal | Phonological | Syntactic | Spoken Mean | Script Readability | Spoken − Script Gap | Regime |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---|',
  ...sum.gaps.map(
    (g) =>
      `| ${g.label} (\`${g.id}\`) | ${fmt1(g.colloquial)}% | ${fmt1(g.formal)}% | ${fmt1(g.phonological)}% | ${fmt1(g.syntactic)}% | ${fmt1(g.spokenCloseness)}% | ${fmt1(g.scriptReadability)}% | ${g.spokenVsScriptGap >= 0 ? '+' : ''}${fmt1(g.spokenVsScriptGap)} pts | ${g.regime} |`,
  ),
  '',
];

writeFileSync(path.join(RES_DIR, 'RESULTS.md'), mdLines.join('\n'), 'utf8');
console.log(`Wrote results/results.csv (${sum.ranked.length} rows) and results/RESULTS.md`);
