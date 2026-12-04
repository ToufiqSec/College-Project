export interface GovtEdnaPortal {
  name: string;
  agency: string;
  scope: string;
  description: string;
  url: string;
  tag: string;
}

export const GOVT_EDNA_PORTALS: GovtEdnaPortal[] = [
  {
    name: 'CMLRE (Centre for Marine Living Resources & Ecology)',
    agency: 'Ministry of Earth Sciences, Govt. of India',
    scope: 'India · Marine & Deep-Sea Biodiversity',
    description:
      'Coordinates national marine living resource surveys, deep-sea benthic biodiversity research, and Indian Ocean ecosystem monitoring.',
    url: 'https://www.cmlre.gov.in/',
    tag: 'Govt. of India',
  },
  {
    name: 'IndOBIS (Indian Ocean Biodiversity Information System)',
    agency: 'CMLRE · Regional OBIS Node',
    scope: 'India · Marine Species Occurrence',
    description:
      'Regional Indian Ocean biogeographic repository publishing verified marine species occurrence and survey records.',
    url: 'https://indobis.in/',
    tag: 'India Portal',
  },
  {
    name: 'Zoological Survey of India (ZSI)',
    agency: 'MoEFCC, Govt. of India',
    scope: 'India · Faunal Taxonomy & DNA Barcoding',
    description:
      'National faunal taxonomy authority maintaining reference collections, DNA barcoding initiatives, and biodiversity inventories across India.',
    url: 'https://zsi.gov.in/',
    tag: 'MoEFCC',
  },
  {
    name: 'Botanical Survey of India (BSI)',
    agency: 'MoEFCC, Govt. of India',
    scope: 'India · Plant & Fungal Biodiversity',
    description:
      'Apex national institution for survey, taxonomic documentation, and conservation of India’s plant and allied genetic resources.',
    url: 'https://bsi.gov.in/',
    tag: 'MoEFCC',
  },
  {
    name: 'OBIS (Ocean Biodiversity Information System)',
    agency: 'UNESCO-IOC',
    scope: 'Global · Marine eDNA & Occurrence Data',
    description:
      'Global open-access clearinghouse for marine biodiversity and DNA-derived species occurrence datasets aligned to Darwin Core standards.',
    url: 'https://www.obis.org/',
    tag: 'Intergovernmental',
  },
  {
    name: 'GBIF (Global Biodiversity Information Facility)',
    agency: 'International Open Data Infrastructure',
    scope: 'Global · Species & Metabarcoding Records',
    description:
      'Intergovernmental network providing open access to biodiversity occurrence records, including DNA-derived and metabarcoding datasets.',
    url: 'https://www.gbif.org/',
    tag: 'Global Open Data',
  },
  {
    name: 'NOAA Ocean DNA Explorer & Omics',
    agency: 'NOAA (U.S. Dept. of Commerce)',
    scope: 'USA / Global · Marine eDNA Surveys',
    description:
      'Public federal marine eDNA portal and omics program sharing standardized environmental DNA sequence surveys and taxon detections.',
    url: 'https://www.oceandnaexplorer.org/',
    tag: 'US Federal',
  },
  {
    name: 'USGS Environmental DNA (eDNA) Science',
    agency: 'U.S. Geological Survey',
    scope: 'USA · Freshwater & Invasive Species eDNA',
    description:
      'Federal ecological research program publishing eDNA sampling protocols, assay standards, and aquatic species surveillance data.',
    url: 'https://www.usgs.gov/mission-areas/ecosystems/edna',
    tag: 'US Federal',
  },
];
