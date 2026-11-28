import { GoogleGenAI } from '@google/genai';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured in server environment secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface ScientificInterpretationInput {
  datasetName: string;
  sampleId: string;
  sampleLocation: string;
  environmentalSource: string;
  dnaMarker: string;
  referenceDatabase: string;
  isDemo: boolean;
  biodiversity: {
    speciesRichness: number;
    shannonIndex: number;
    simpsonIndex: number;
    pielouEvenness: number;
    totalSequences: number;
  };
  taxonomySummary: Array<{
    sequenceId: string;
    scientificName: string;
    taxonomicRank: string;
    sequenceIdentity: number;
    confidenceStatus: string;
    referenceAccession: string;
    readCount: number;
  }>;
}

export async function generateScientificInterpretation(
  input: ScientificInterpretationInput
): Promise<string> {
  const ai = getGeminiClient();

  const prompt = [
    'You are an environmental genomics and biodiversity scientist writing a concise, rigorous scientific interpretation of actual eDNA analysis outputs.',
    'STRICT SCIENTIFIC INTEGRITY RULES:',
    '1. Interpret ONLY the exact records, metrics, and taxonomy assignments provided in the JSON payload below.',
    '2. NEVER invent, guess, or extrapolate any additional species names, accession numbers, e-values, or literature references not present in the payload.',
    '3. If confidenceStatus is "Analysis Pending" or "Uncertain / Genus-Level", explicitly explain why species-level claims cannot be made.',
    '4. If isDemo is true, begin with a clear note stating this interpretation summarizes simulated DEMO DATA.',
    '5. Explicitly discuss ecological caveats: eDNA read counts reflect relative amplicon abundance affected by PCR primer bias, shedding rates, and DNA degradation rather than direct organism biomass or headcounts.',
    '6. Structure the response cleanly with 4 short sections: Ecological Summary, Taxonomic Confidence & Resolution, Biodiversity Metric Interpretation, and Methodological Limitations.',
    '',
    'VERIFIED ANALYSIS DATA:',
    JSON.stringify(input, null, 2),
  ].join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'Provide clear, objective, non-speculative scientific prose under 420 words.',
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error('Gemini returned an empty interpretation.');
  }
  return text;
}
