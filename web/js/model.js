// Pure ESM calculation model for Human Language Ambiguity & Clarity Audit.
// Zero side effects, zero DOM access, zero -0 outputs.
// Orthogonal to LLM tokenization: focuses strictly on human orthographic,
// phonological, morphological, pragmatic, boundary, and script-readability axes.

export const AXES = [
  { key: 'orthographic_depth', label: 'Orthographic depth', short: 'Ortho', defaultWeight: 0.25, desc: 'Sound-to-spelling irregularity, unvocalized vowels, silent letters, schwa deletion.' },
  { key: 'homophony_density', label: 'Homophony density', short: 'Homophony', defaultWeight: 0.25, desc: 'Share of identical spoken forms carrying distinct meanings.' },
  { key: 'morphological_syncretism', label: 'Morphological syncretism', short: 'Syncretism', defaultWeight: 0.20, desc: 'Collapsed case, gender, number, or role inflections requiring word-order/context cues.' },
  { key: 'deictic_pragmatic_collapse', label: 'Deictic / pragmatic collapse', short: 'Deictic', defaultWeight: 0.15, desc: 'Merged time deixis (e.g., kal = yesterday/tomorrow), clusivity, or politeness pronouns.' },
  { key: 'boundary_ambiguity', label: 'Boundary ambiguity', short: 'Boundary', defaultWeight: 0.15, desc: 'Sandhi fusion, missing word spaces, or compound re-bracketing ambiguity.' },
];

export const DEFAULT_WEIGHTS = {
  orthographic_depth: 0.25,
  homophony_density: 0.25,
  morphological_syncretism: 0.20,
  deictic_pragmatic_collapse: 0.15,
  boundary_ambiguity: 0.15,
};

export const WEIGHT_PRESETS = {
  default: { label: 'Atlas default (25/25/20/15/15)', weights: { ...DEFAULT_WEIGHTS } },
  equal: {
    label: 'Equal axes (20/20/20/20/20)',
    weights: { orthographic_depth: 0.20, homophony_density: 0.20, morphological_syncretism: 0.20, deictic_pragmatic_collapse: 0.20, boundary_ambiguity: 0.20 },
  },
  literacy: {
    label: 'Reading / script focus (45/20/10/10/15)',
    weights: { orthographic_depth: 0.45, homophony_density: 0.20, morphological_syncretism: 0.10, deictic_pragmatic_collapse: 0.10, boundary_ambiguity: 0.15 },
  },
  spoken: {
    label: 'Spoken / pragmatic focus (10/35/25/20/10)',
    weights: { orthographic_depth: 0.10, homophony_density: 0.35, morphological_syncretism: 0.25, deictic_pragmatic_collapse: 0.20, boundary_ambiguity: 0.10 },
  },
};

const SCRIPT_TYPE_MULTIPLIER = {
  alphabet: 1.0,
  abugida: 1.08,
  abjad: 1.48,
  syllabary_logographic: 1.85,
  logographic: 2.05,
};

function clean(x) {
  const n = Number(x);
  if (!Number.isFinite(n) || n === 0) return 0;
  return n || 0;
}

export function normalizeWeights(weights = DEFAULT_WEIGHTS) {
  const raw = {};
  let sum = 0;
  for (const ax of AXES) {
    const val = weights && Number.isFinite(Number(weights[ax.key])) ? Math.max(0, Number(weights[ax.key])) : 0;
    raw[ax.key] = clean(val);
    sum += raw[ax.key];
  }
  const out = {};
  if (!(sum > 0)) {
    for (const ax of AXES) out[ax.key] = clean(DEFAULT_WEIGHTS[ax.key]);
    return out;
  }
  for (const ax of AXES) out[ax.key] = clean(raw[ax.key] / sum);
  return out;
}

export function scoreProfile(profile, weights = DEFAULT_WEIGHTS) {
  const w = normalizeWeights(weights);
  const contributions = {};
  let composite = 0;
  let dominantAxis = AXES[0].key;
  let dominantContribution = -1;

  for (const ax of AXES) {
    const axisVal = clean(Math.max(0, Math.min(100, Number(profile?.[ax.key] ?? 0))));
    const c = clean(w[ax.key] * axisVal);
    contributions[ax.key] = c;
    composite += c;
    if (c > dominantContribution) {
      dominantContribution = c;
      dominantAxis = ax.key;
    }
  }

  const compositeAmbiguity = clean(Math.max(0, Math.min(100, composite)));
  const clarityScore = clean(Math.max(0, Math.min(100, 100 - compositeAmbiguity)));
  const band = clarityScore >= 70 ? 'High clarity' : clarityScore >= 50 ? 'Moderate clarity' : 'High ambiguity';

  return {
    code: profile.code,
    name: profile.name,
    scriptType: profile.script_type || 'other',
    isIndian: Boolean(profile.is_indian),
    compositeAmbiguity,
    clarityScore,
    band,
    weights: w,
    contributions,
    dominantAxis,
    dominantContribution: clean(dominantContribution < 0 ? 0 : dominantContribution),
  };
}

export function rankProfiles(profiles, weights = DEFAULT_WEIGHTS) {
  const list = profiles.map((p) => ({ profile: p, score: scoreProfile(p, weights) }));
  list.sort((a, b) => {
    const diff = b.score.clarityScore - a.score.clarityScore;
    if (Math.abs(diff) > 1e-12) return diff;
    return String(a.profile.code).localeCompare(String(b.profile.code));
  });
  return list.map((item, idx) => ({ rank: idx + 1, ...item.profile, ...item.score }));
}

// Illustrative relative decoding-load index inspired by Seymour et al. (2003)
// orthographic depth typology. Normalized so a maximally transparent alphabet
// at orthographic_depth=0 scores ~1.0. Not a clinical reading-speed norm.
export function estimateReadingAcquisition(profile, scriptType = profile?.script_type) {
  const key = String(scriptType || 'alphabet').toLowerCase();
  const typeFactor = SCRIPT_TYPE_MULTIPLIER[key] ?? 1.15;
  const ortho = clean(Math.max(0, Math.min(100, Number(profile?.orthographic_depth ?? 0))));
  const boundary = clean(Math.max(0, Math.min(100, Number(profile?.boundary_ambiguity ?? 0))));

  const rawIndex = typeFactor * (1 + (ortho / 100) * 1.65 + (boundary / 100) * 0.25);
  const index = clean(Number(rawIndex.toFixed(2)));
  const monthsToBasicDecodingEst = clean(Number((7.5 * rawIndex).toFixed(1)));
  const tier =
    index < 1.55
      ? 'Transparent (low decoding load)'
      : index < 2.25
        ? 'Intermediate'
        : index < 3.0
          ? 'Deep / high decoding load'
          : 'Very high decoding load';

  return {
    scriptType: key,
    typeFactor: clean(typeFactor),
    index,
    multiplierVsTransparent: index,
    monthsToBasicDecodingEst,
    tier,
    isIllustrative: true,
    basis: 'Illustrative relative index scaled from orthographic depth, script family, and boundary fusion (Seymour et al. 2003 typology).',
  };
}

export function mutualIntelligibilityGap(pair) {
  const colloquial = clean(Number(pair?.lexical_colloquial ?? 0));
  const formal = clean(Number(pair?.lexical_formal ?? 0));
  const phonological = clean(Number(pair?.phonological_sim ?? 0));
  const syntactic = clean(Number(pair?.syntactic_sim ?? 0));
  const scriptReadability = clean(Number(pair?.script_mutual_readability ?? 0));
  const overall = clean(Number(pair?.overall_similarity ?? 0));

  const spokenCloseness = clean((colloquial + phonological + syntactic) / 3);
  const spokenVsScriptGap = clean(spokenCloseness - scriptReadability);
  const colloquialVsScriptGap = clean(colloquial - scriptReadability);
  const formalVsColloquialDivergence = clean(formal - colloquial);

  let regime;
  if (spokenVsScriptGap >= 35) regime = 'Script barrier (spoken close, script opaque)';
  else if (colloquialVsScriptGap <= -15) regime = 'Shared-script boost';
  else if (spokenCloseness >= 70 && scriptReadability >= 60) regime = 'High spoken & script overlap';
  else regime = 'Low mutual intelligibility';

  return {
    id: pair?.id || `${pair?.lang_a}-${pair?.lang_b}`,
    label: pair?.label || `${pair?.name_a}–${pair?.name_b}`,
    colloquial,
    formal,
    phonological,
    syntactic,
    scriptReadability,
    overall,
    spokenCloseness,
    spokenVsScriptGap,
    colloquialVsScriptGap,
    formalVsColloquialDivergence,
    regime,
  };
}

export function portfolioSummary(data, weights = DEFAULT_WEIGHTS) {
  const ranked = rankProfiles(data.profiles, weights);
  const indic = ranked.filter((r) => r.isIndian);
  const world = ranked.filter((r) => !r.isIndian);
  const gaps = data.similarity_pairs.map((p) => mutualIntelligibilityGap(p));
  gaps.sort((a, b) => {
    const d = b.spokenVsScriptGap - a.spokenVsScriptGap;
    return Math.abs(d) > 1e-12 ? d : a.id.localeCompare(b.id);
  });

  const mean = (arr, fn) => arr.length ? clean(arr.reduce((s, x) => s + fn(x), 0) / arr.length) : 0;

  return {
    ranked,
    clearest: ranked[0],
    mostAmbiguous: ranked[ranked.length - 1],
    indicClearest: indic[0],
    indicMostAmbiguous: indic[indic.length - 1],
    meanClarity: mean(ranked, (r) => r.clarityScore),
    indicMeanClarity: mean(indic, (r) => r.clarityScore),
    worldMeanClarity: mean(world, (r) => r.clarityScore),
    gaps,
    topScriptBarrier: gaps[0],
    hiUrGap: gaps.find((g) => g.id === 'hi-ur') || null,
    hiMrGap: gaps.find((g) => g.id === 'hi-mr') || null,
  };
}
