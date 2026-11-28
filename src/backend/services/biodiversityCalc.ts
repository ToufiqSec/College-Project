export interface TaxonAbundanceInput {
  taxonKey: string;
  readCount: number;
}

export interface ComputedBiodiversity {
  speciesRichness: number;
  shannonIndex: number;
  simpsonIndex: number;
  pielouEvenness: number;
  totalSequences: number;
}

/**
 * Computes standard ecological alpha-diversity metrics:
 * - Species Richness (S): count of distinct resolved taxa
 * - Shannon Diversity Index (H'): -sum(p_i * ln(p_i))
 * - Simpson Diversity Index (1 - D): 1 - sum(p_i^2)
 * - Pielou's Evenness Index (J'): H' / ln(S), 0 when S <= 1
 */
export function calculateBiodiversityIndices(
  taxa: TaxonAbundanceInput[]
): ComputedBiodiversity {
  const aggregated = new Map<string, number>();

  for (const item of taxa) {
    const key = item.taxonKey.trim();
    if (!key || key === 'Unresolved' || key === 'Pending Reference Match') {
      continue;
    }
    const weight = Math.max(1, item.readCount || 1);
    aggregated.set(key, (aggregated.get(key) || 0) + weight);
  }

  const counts = Array.from(aggregated.values());
  const S = counts.length;
  const N = counts.reduce((acc, c) => acc + c, 0);

  if (S === 0 || N === 0) {
    return {
      speciesRichness: 0,
      shannonIndex: 0,
      simpsonIndex: 0,
      pielouEvenness: 0,
      totalSequences: 0,
    };
  }

  let shannon = 0;
  let simpsonD = 0;

  for (const n of counts) {
    const p = n / N;
    if (p > 0) {
      shannon -= p * Math.log(p);
      simpsonD += p * p;
    }
  }

  const simpsonDiversity = 1 - simpsonD;
  const pielou = S > 1 ? shannon / Math.log(S) : 0;

  return {
    speciesRichness: S,
    shannonIndex: Number(shannon.toFixed(4)),
    simpsonIndex: Number(simpsonDiversity.toFixed(4)),
    pielouEvenness: Number(pielou.toFixed(4)),
    totalSequences: N,
  };
}
