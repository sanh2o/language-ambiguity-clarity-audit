import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  DEFAULT_WEIGHTS,
  normalizeWeights,
  scoreProfile,
  rankProfiles,
  estimateReadingAcquisition,
  mutualIntelligibilityGap,
  portfolioSummary,
} from '../web/js/model.js';

const DATA = JSON.parse(
  readFileSync(new URL('../web/data/ambiguity.json', import.meta.url), 'utf8'),
);

function assertNoNegZero(obj, ctx = 'value') {
  if (typeof obj === 'number') {
    assert.ok(Number.isFinite(obj), `${ctx} must be finite, got ${obj}`);
    assert.ok(!Object.is(obj, -0), `${ctx} must not be -0`);
  } else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === 'number' || (v && typeof v === 'object')) {
        assertNoNegZero(v, `${ctx}.${k}`);
      }
    }
  }
}

test('1. dataset counts match atlas ground truth (18 profiles, 13 pairs, 14 examples, 1,062 phonemes)', () => {
  assert.equal(DATA.profiles.length, 18);
  assert.equal(DATA.similarity_pairs.length, 13);
  assert.equal(DATA.examples.length, 14);
  assert.equal(DATA.meta.total_languages, 28);
  assert.equal(DATA.meta.total_phonemes, 1062);
  assert.equal(DATA.meta.indic_profile_count, 12);
  assert.equal(DATA.meta.world_baseline_count, 6);
});

test('2. default weights reproduce DB composite_ambiguity & clarity_score within rounding tolerance', () => {
  for (const p of DATA.profiles) {
    const s = scoreProfile(p, DEFAULT_WEIGHTS);
    assert.ok(
      Math.abs(s.compositeAmbiguity - p.composite_ambiguity) <= 0.06,
      `${p.code}: expected ~${p.composite_ambiguity}, got ${s.compositeAmbiguity}`,
    );
    assert.ok(
      Math.abs(s.clarityScore - p.clarity_score) <= 0.06,
      `${p.code}: clarity expected ~${p.clarity_score}, got ${s.clarityScore}`,
    );
  }
});

test('3. weight-normalization invariance under positive scalar multiples', () => {
  const baseW = {
    orthographic_depth: 0.4,
    homophony_density: 0.2,
    morphological_syncretism: 0.15,
    deictic_pragmatic_collapse: 0.1,
    boundary_ambiguity: 0.15,
  };
  for (const p of DATA.profiles) {
    const base = scoreProfile(p, baseW);
    for (const k of [0.1, 3.5, 100]) {
      const scaled = Object.fromEntries(Object.entries(baseW).map(([a, v]) => [a, v * k]));
      const s = scoreProfile(p, scaled);
      assert.ok(Math.abs(s.compositeAmbiguity - base.compositeAmbiguity) < 1e-12);
      assert.ok(Math.abs(s.clarityScore - base.clarityScore) < 1e-12);
      const wSum = Object.values(s.weights).reduce((acc, x) => acc + x, 0);
      assert.ok(Math.abs(wSum - 1) < 1e-12);
    }
  }
});

test('4. single-axis isolation ranks orthographic_depth accurately (sat clearest, en deepest)', () => {
  const orthoOnly = {
    orthographic_depth: 10,
    homophony_density: 0,
    morphological_syncretism: 0,
    deictic_pragmatic_collapse: 0,
    boundary_ambiguity: 0,
  };
  const ranked = rankProfiles(DATA.profiles, orthoOnly);
  assert.equal(ranked[0].code, 'sat');
  assert.equal(ranked[0].clarityScore, 92);
  assert.equal(ranked[ranked.length - 1].code, 'en');
  assert.equal(ranked[ranked.length - 1].compositeAmbiguity, 88);
});

test('5. degenerate/negative/all-zero weights fall back safely without NaN or -0', () => {
  const zeros = normalizeWeights({
    orthographic_depth: 0,
    homophony_density: 0,
    morphological_syncretism: 0,
    deictic_pragmatic_collapse: 0,
    boundary_ambiguity: 0,
  });
  assertNoNegZero(zeros, 'zeroWeights');
  const sum = Object.values(zeros).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 1e-12);

  const negs = normalizeWeights({
    orthographic_depth: -5,
    homophony_density: Number.NaN,
    morphological_syncretism: 2,
    deictic_pragmatic_collapse: 2,
    boundary_ambiguity: 0,
  });
  assertNoNegZero(negs, 'negWeights');
  assert.equal(negs.orthographic_depth, 0);
  assert.equal(negs.homophony_density, 0);
  assert.equal(negs.morphological_syncretism, 0.5);
  assert.equal(negs.deictic_pragmatic_collapse, 0.5);
});

test('6. composite ambiguity equals sum of axis contributions and clarity = 100 - composite', () => {
  for (const p of DATA.profiles) {
    const s = scoreProfile(p);
    const contribSum = Object.values(s.contributions).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(contribSum - s.compositeAmbiguity) < 1e-12);
    assert.ok(Math.abs(s.clarityScore + s.compositeAmbiguity - 100) < 1e-12);
    assertNoNegZero(s, `score.${p.code}`);
  }
});

test('7. rankProfiles is strictly monotonic descending and deterministic', () => {
  const r1 = rankProfiles(DATA.profiles);
  const r2 = rankProfiles([...DATA.profiles].reverse());
  assert.deepEqual(r1.map((x) => x.code), r2.map((x) => x.code));
  for (let i = 1; i < r1.length; i++) {
    assert.ok(r1[i - 1].clarityScore >= r1[i].clarityScore);
  }
});

test('8. headline clarity rankings match source DB (Santali clearest, Mandarin/Urdu most ambiguous)', () => {
  const sum = portfolioSummary(DATA);
  assert.equal(sum.clearest.code, 'sat');
  assert.equal(sum.mostAmbiguous.code, 'zh');
  assert.equal(sum.indicClearest.code, 'sat');
  assert.equal(sum.indicMostAmbiguous.code, 'ur');
  assertNoNegZero(sum, 'portfolioSummary');
});

test('9. estimateReadingAcquisition separates transparent abugidas from deep/abjad/logographic scripts', () => {
  const byCode = Object.fromEntries(DATA.profiles.map((p) => [p.code, p]));
  const te = estimateReadingAcquisition(byCode.te, 'abugida');
  const kn = estimateReadingAcquisition(byCode.kn, 'abugida');
  const en = estimateReadingAcquisition(byCode.en, 'alphabet');
  const ur = estimateReadingAcquisition(byCode.ur, 'abjad');
  const zh = estimateReadingAcquisition(byCode.zh, 'logographic');

  assert.ok(te.index < en.index, 'Telugu abugida should load lower than English deep orthography');
  assert.ok(kn.index < ur.index, 'Kannada abugida should load lower than Urdu unvocalized abjad');
  assert.ok(ur.index < zh.index, 'Urdu abjad should load lower than Mandarin logographic script');
  assert.equal(te.isIllustrative, true);
  assertNoNegZero({ te, kn, en, ur, zh }, 'acquisition');
});

test('10. estimateReadingAcquisition handles missing/unknown scriptType safely', () => {
  const res = estimateReadingAcquisition({ orthographic_depth: 0, boundary_ambiguity: -0 }, undefined);
  assertNoNegZero(res, 'unknownScript');
  assert.ok(res.index > 0);
  const res2 = estimateReadingAcquisition({ orthographic_depth: 20, boundary_ambiguity: 10 }, 'custom_script');
  assertNoNegZero(res2, 'customScript');
  assert.ok(res2.index > 1);
});

test('11. hi-ur mutualIntelligibilityGap exposes massive spoken-vs-script chasm', () => {
  const hiUr = DATA.similarity_pairs.find((p) => p.id === 'hi-ur');
  assert.ok(hiUr);
  const g = mutualIntelligibilityGap(hiUr);
  assert.equal(g.colloquial, 96);
  assert.equal(g.phonological, 95);
  assert.equal(g.syntactic, 99);
  assert.equal(g.scriptReadability, 0);
  assert.ok(Math.abs(g.spokenCloseness - (96 + 95 + 99) / 3) < 1e-12);
  assert.ok(g.spokenVsScriptGap > 95);
  assert.equal(g.regime, 'Script barrier (spoken close, script opaque)');
  assertNoNegZero(g, 'hiUr');
});

test('12. hi-mr mutualIntelligibilityGap shows shared-script boost', () => {
  const hiMr = DATA.similarity_pairs.find((p) => p.id === 'hi-mr');
  assert.ok(hiMr);
  const g = mutualIntelligibilityGap(hiMr);
  assert.equal(g.colloquial, 68);
  assert.equal(g.scriptReadability, 94);
  assert.ok(g.spokenVsScriptGap < 0);
  assert.ok(g.colloquialVsScriptGap === -26);
  assert.equal(g.regime, 'Shared-script boost');
  assertNoNegZero(g, 'hiMr');
});

test('13. all 13 similarity pairs return finite, -0-free gap metrics', () => {
  for (const pair of DATA.similarity_pairs) {
    const g = mutualIntelligibilityGap(pair);
    assertNoNegZero(g, `pair.${pair.id}`);
    assert.ok(g.spokenCloseness >= 0 && g.spokenCloseness <= 100);
    assert.ok(g.scriptReadability >= 0 && g.scriptReadability <= 100);
  }
});

test('14. zero -0 across extreme zero/max profile inputs', () => {
  const zeroProf = {
    code: 'zero',
    name: 'Zero',
    script_type: 'alphabet',
    is_indian: false,
    orthographic_depth: -0,
    homophony_density: 0,
    morphological_syncretism: -0,
    deictic_pragmatic_collapse: 0,
    boundary_ambiguity: -0,
  };
  assertNoNegZero(scoreProfile(zeroProf), 'zeroProf');
  const fullProf = {
    ...zeroProf,
    orthographic_depth: 100,
    homophony_density: 100,
    morphological_syncretism: 100,
    deictic_pragmatic_collapse: 100,
    boundary_ambiguity: 100,
  };
  const fs = scoreProfile(fullProf);
  assert.equal(fs.clarityScore, 0);
  assert.equal(fs.compositeAmbiguity, 100);
  assertNoNegZero(fs, 'fullProf');
});
