import { jsPDF } from 'jspdf';
import {
  AnalysisJobRecord,
  BiodiversityMetricsRecord,
  DatasetRecord,
  TaxonomyResultRecord,
} from '../types/edna';

export function exportTaxonomyToCsv(
  rows: TaxonomyResultRecord[],
  filename = 'edna_taxonomy_results.csv'
): void {
  const headers = [
    'Sequence ID',
    'Organism Name',
    'Scientific Name',
    'Domain',
    'Kingdom',
    'Phylum',
    'Class',
    'Order',
    'Family',
    'Genus',
    'Species',
    'Taxonomic Rank',
    'Identity (%)',
    'Query Coverage (%)',
    'E-Value',
    'Read Count',
    'Confidence Status',
    'Reference Database',
    'Reference Accession',
    'Data Classification',
  ];

  const escape = (val: unknown) => {
    let str = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.sequenceId,
        r.organismName,
        r.scientificName,
        r.domain,
        r.kingdom,
        r.phylum,
        r.className,
        r.orderName,
        r.family,
        r.genus,
        r.species,
        r.taxonomicRank,
        r.sequenceIdentity,
        r.queryCoverage,
        r.eValue ?? 'N/A',
        r.readCount,
        r.confidenceStatus,
        r.referenceDatabase,
        r.referenceAccession,
        r.isDemo ? 'DEMO DATA' : 'Scientific Analysis',
      ]
        .map(escape)
        .join(',')
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function generateScientificPdfReport(params: {
  reportTitle: string;
  dataset: DatasetRecord | null | undefined;
  analysisJob: AnalysisJobRecord;
  biodiversity: BiodiversityMetricsRecord | null;
  taxonomy: TaxonomyResultRecord[];
  aiInterpretation: string | null;
}): void {
  const { reportTitle, dataset, analysisJob, biodiversity, taxonomy, aiInterpretation } = params;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 44;
  const maxWidth = 507;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > 780) {
      doc.addPage();
      y = 52;
    }
  };

  const writeHeading = (text: string) => {
    ensureSpace(28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(17, 94, 59);
    doc.text(text, margin, y);
    y += 16;
  };

  const writeBody = (text: string, size = 9.5) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(size);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(14);
      doc.text(line, margin, y);
      y += 13;
    }
    y += 4;
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  doc.text(reportTitle, margin, y);
  y += 20;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Generated: ${new Date().toISOString()}  |  Platform: eDNA Explorer  |  Classification: ${
      analysisJob.isDemo ? 'DEMO DATA (SIMULATED)' : 'Research Analysis'
    }`,
    margin,
    y
  );
  y += 22;

  // Section 1: Dataset & Sample Metadata
  writeHeading('1. Dataset & Sample Metadata');
  if (dataset) {
    writeBody(
      `Dataset Name: ${dataset.datasetName}\nSample ID: ${dataset.sampleId} | Location: ${dataset.sampleLocation}\nEnvironmental Source: ${dataset.environmentalSource} | Sample Type: ${dataset.sampleType}\nCollection Date: ${dataset.collectionDate} | DNA Marker: ${dataset.dnaMarker} | File Format: ${dataset.fileFormat.toUpperCase()}`
    );
  } else {
    writeBody(`Dataset metadata is unavailable for Analysis #${analysisJob.id}.`);
  }

  // Section 2: Methodology & Reference Database
  writeHeading('2. Analysis Methodology & Reference Database');
  writeBody(
    `Method: ${analysisJob.analysisMethod}\nReference Database: ${analysisJob.referenceDatabase}\nJob Status: ${analysisJob.status}\nStarted: ${new Date(
      analysisJob.startedAt
    ).toLocaleString()}`
  );

  // Section 3: Biodiversity Metrics
  writeHeading('3. Biodiversity Assessment Indices');
  if (biodiversity) {
    writeBody(
      `Species Richness (S): ${biodiversity.speciesRichness}\nShannon Diversity Index (H'): ${biodiversity.shannonIndex.toFixed(
        4
      )}\nSimpson Diversity Index (1 - D): ${biodiversity.simpsonIndex.toFixed(
        4
      )}\nPielou Evenness Index (J'): ${biodiversity.pielouEvenness.toFixed(
        4
      )}\nTotal Analyzed Reads / Sequences: ${biodiversity.totalSequences}`
    );
  } else {
    writeBody('Biodiversity indices have not been computed for this job.');
  }

  // Section 4: Taxonomic Identification Summary
  writeHeading('4. Taxonomic Identification Summary');
  if (taxonomy.length === 0) {
    writeBody('No taxonomic records available.');
  } else {
    for (const row of taxonomy.slice(0, 35)) {
      writeBody(
        `${row.sequenceId} -> ${row.scientificName} (${row.taxonomicRank}) | Identity: ${row.sequenceIdentity}% | Coverage: ${row.queryCoverage}% | Status: ${row.confidenceStatus} | Acc: ${row.referenceAccession}`,
        8.5
      );
    }
    if (taxonomy.length > 35) {
      writeBody(`... and ${taxonomy.length - 35} additional rows (export CSV for full dataset).`, 8.5);
    }
  }

  // Section 5: AI Scientific Interpretation
  if (aiInterpretation) {
    writeHeading('5. AI-Assisted Scientific Interpretation');
    writeBody(aiInterpretation);
  }

  // Section 6: Limitations & References
  writeHeading('6. Methodological Limitations & References');
  writeBody(
    'Environmental DNA read counts represent relative amplicon proportions rather than direct organism biomass or population counts due to primer amplification bias, variable shedding rates, and environmental DNA persistence. Taxonomic assignments marked Genus-level, Uncertain, or Analysis Pending must not be treated as confirmed species detections.\n\nReferences: NCBI GenBank / BLAST+ (NIH), BOLD Systems v4, SILVA SSU rRNA Database, UNITE ITS Database.'
  );

  const safeName = reportTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 60);
  doc.save(`${safeName || 'edna_report'}.pdf`);
}
