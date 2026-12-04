import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Globe2 } from 'lucide-react';
import { GOVT_EDNA_PORTALS } from '../../data/govtEdnaPortals';

const SAMPLE_FASTA = `>ESTUARY_SAMPLE_01
CCTCTACCTAATCTTCGGTGCATGAGCTGGAATAGTAGGCACCGCCTTAAGCCTACTAATTCGAGCAGAATTAAGCCAACCCGGCGCCCTTTTGGGCGATGACCAGATTTACAATGTAATCGTTACTGCCCATGCCTTCGTAATAATTTTCTTTATAGTAATACCAATTATAATCGGAGGCTTCGGAAACTGA
>ESTUARY_SAMPLE_02
ACTCTATTTTATTTTAGGTACATGATCTGGGATACTAGGAACATCATTAAGCATTCTAATTCGAGCTGAATTAGGGCACCCTGGAGCACTAATTGGGGATGATCAAATCTATAATGTAATTGTTACTGCCCATGCTTTTGTAATAATCTTTTTTATAGTAATGCCAATTATAATTGGTGGATTTGGAAATTGA`;

export function HelpSupportView() {
  const [copied, setCopied] = useState(false);

  const handleCopyFasta = async () => {
    await navigator.clipboard.writeText(SAMPLE_FASTA);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Scientific Documentation &amp; Format Guide
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          eDNA Explorer validates sequence syntax and quality metrics before storing datasets or
          routing alignments to marker-compatible reference repositories.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-4 bg-[#F8FAF9] border border-slate-200 rounded-lg">
            <div className="text-sm font-semibold text-slate-900 mb-1">
              Marker-to-Database Routing
            </div>
            <ul className="text-xs text-slate-600 space-y-1.5">
              <li>
                <span className="font-mono font-semibold text-slate-800">16S / 18S rRNA:</span>{' '}
                SILVA, NCBI GenBank, NCBI BLAST
              </li>
              <li>
                <span className="font-mono font-semibold text-slate-800">COI Barcoding:</span>{' '}
                BOLD Systems, NCBI GenBank, NCBI BLAST
              </li>
              <li>
                <span className="font-mono font-semibold text-slate-800">ITS Fungi/Plants:</span>{' '}
                UNITE, NCBI GenBank, NCBI BLAST
              </li>
            </ul>
          </div>

          <div className="p-4 bg-[#F8FAF9] border border-slate-200 rounded-lg">
            <div className="text-sm font-semibold text-slate-900 mb-1">
              Ecological Index Formulas
            </div>
            <ul className="text-xs text-slate-600 space-y-1.5 font-mono">
              <li>Richness (S) = Distinct resolved taxa</li>
              <li>Shannon (H&apos;) = -Σ p_i ln(p_i)</li>
              <li>Simpson (1 - D) = 1 - Σ p_i²</li>
              <li>Pielou (J&apos;) = H&apos; / ln(S)</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Sample FASTA Format Template
            </h3>
            <p className="text-xs text-slate-500">
              Save as .fasta to test real file upload, QC validation, and NCBI BLAST probing.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyFasta}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#115E3B]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Template'}</span>
          </button>
        </div>
        <pre className="p-4 bg-slate-900 text-emerald-100 rounded-lg text-xs font-mono overflow-x-auto">
          {SAMPLE_FASTA}
        </pre>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            Government &amp; Public eDNA Data Portals
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Official Indian and global biodiversity agencies providing reference records, eDNA
            protocols, and Darwin Core occurrence datasets.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {GOVT_EDNA_PORTALS.map((portal) => (
            <a
              key={portal.name}
              href={portal.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group p-4 bg-[#F8FAF9] border border-slate-200 rounded-lg hover:border-[#115E3B]/50 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#115E3B]">
                    <Globe2 className="w-3 h-3" />
                    {portal.tag}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#115E3B]" />
                </div>
                <div className="text-sm font-semibold text-slate-900 group-hover:text-[#115E3B]">
                  {portal.name}
                </div>
                <div className="text-[11px] text-slate-500 mb-1.5">{portal.agency}</div>
                <p className="text-xs text-slate-600 leading-relaxed">{portal.description}</p>
              </div>
              <div className="mt-2.5 text-[11px] font-mono text-slate-500">{portal.scope}</div>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
