# eDNA Explorer

**Explore biodiversity through environmental DNA.**

eDNA Explorer helps researchers turn environmental DNA (eDNA) datasets into taxonomic and biodiversity insights. It supports sequence quality checks, marker-aware reference matching, biodiversity metrics, interactive visualizations, and research report exports.

**Live demo:** [Open eDNA Explorer](https://untitled-9524-332426757527.asia-south1.run.app)

## Overview

Environmental DNA can reveal organisms in aquatic, soil, sediment, and airborne samples without disturbing the habitat. eDNA Explorer provides a guided workflow for validating sequence data, identifying potential organisms, comparing biodiversity across samples, and preparing reports.

The platform is intended for ecologists, conservation teams, and biology students working with environmental sequence datasets.

## Features

- **Dataset upload:** Submit FASTA, FASTQ, CSV, or TSV files with sample location, collection date, environmental source, and DNA marker information.
- **Sequence quality checks:** Validate nucleotide characters, profile GC content and ambiguous bases, and apply Phred quality scoring and filtering.
- **Taxonomic classification:** Review an eight-rank hierarchy from Domain to Species, with uncertainty kept visible when a match supports only a genus-level assignment.
- **Marker-aware species matching:** Match sequences against compatible reference repositories and review sequence identity, query coverage, E-values, confidence status, and accession details.
- **Biodiversity assessment:** Calculate Species Richness, Shannon Diversity, Simpson Index, and Pielou Evenness across samples, sites, and habitats.
- **Interactive visualizations:** Explore taxonomic hierarchies, species distributions, taxonomic composition, and multi-sample diversity comparisons.
- **Scientific reports:** Export PDF and CSV reports containing sequence metrics and ecological interpretation.
- **AI-assisted synthesis:** Use Gemini-assisted interpretation to summarize verified analysis outputs. Species assignments and accession records come from the matching workflow.
- **Researcher accounts:** Create an account or sign in with email and password or Google. Password recovery is available from the sign-in page.
- **Research collaboration:** Contact the eDNA Explorer team about marker compatibility, institutional onboarding, and reporting workflows.

## Supported markers and reference sources

| DNA marker | Reference source shown on the site |
| --- | --- |
| COI | BOLD Systems |
| 16S and 18S | SILVA |
| ITS | UNITE |
| Compatible queries | NCBI BLAST |

## Analysis workflow

1. Upload a sequence dataset and provide sample metadata.
2. Validate sequence integrity and review quality metrics.
3. Match sequences against marker-compatible reference sources.
4. Inspect organism matches, alignment metrics, and confidence.
5. Compare biodiversity metrics across samples and habitats.
6. Generate and export a PDF or CSV report.

## Data and interpretation

The site describes authenticated, per-user researcher data and token verification. It also distinguishes simulated demonstration datasets from real laboratory uploads.

Taxonomic uncertainty is kept explicit: pending and genus-level matches remain labeled as uncertain. AI-assisted ecological interpretation is intended to explain verified analysis results rather than create species assignments or accession records.

## Getting started

Visit the [live demo](https://untitled-9524-332426757527.asia-south1.run.app) and choose **Start Analysis** to create a researcher account. Existing users can choose **Login** to access their datasets and reports.
