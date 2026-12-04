import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Database,
  Dna,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Globe2,
  Menu,
  Microscope,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { ResilientImage } from '../components/ResilientImage';
import { useAuth } from '../contexts/AuthContext';
import { GOVT_EDNA_PORTALS } from '../data/govtEdnaPortals';
import { apiRequest } from '../services/apiClient';

interface LandingPageProps {
  onNavigate: (to: string) => void;
}

const FEATURES = [
  {
    icon: Upload,
    title: 'DNA Dataset Upload',
    meta: 'FASTA · FASTQ · CSV · TSV',
    description:
      'Drag-and-drop sequence ingestion with automated IUPAC character validation, Phred quality scoring, and structured sample metadata capture.',
  },
  {
    icon: Dna,
    title: 'Taxonomic Classification',
    meta: 'Domain to Species Hierarchy',
    description:
      'Full 8-rank taxonomic resolution from Domain through Species with explicit separation between species-level and genus-level uncertainty.',
  },
  {
    icon: BarChart3,
    title: 'Biodiversity Assessment',
    meta: 'Richness · Shannon · Simpson · Pielou',
    description:
      'Rigorous alpha-diversity indices calculated across sites and environmental sources with transparent methodological caveats.',
  },
  {
    icon: Microscope,
    title: 'Species Identification',
    meta: 'NCBI · BOLD · SILVA · UNITE',
    description:
      'Marker-aware matching across 16S, 18S, COI, and ITS loci with sequence identity, query coverage, and accession traceability.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Interactive Visualisations',
    meta: 'Hierarchy Trees · Sample Comparisons',
    description:
      'Interactive distribution charts, taxonomic composition breakdowns, and multi-sample diversity comparisons powered by Recharts.',
  },
  {
    icon: FileText,
    title: 'Scientific Report Generation',
    meta: 'PDF · CSV · Gemini Synthesis',
    description:
      'Export publication-ready PDF and CSV reports combining verified sequence metrics with AI-assisted ecological interpretation.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Upload DNA dataset',
    detail:
      'Submit FASTA, FASTQ, CSV, or TSV files alongside sample location, collection date, environmental source, and DNA marker metadata.',
  },
  {
    step: '02',
    title: 'Process DNA sequences',
    detail:
      'Execute nucleotide integrity checks, GC content profiling, ambiguous base ratios, and Phred quality filtering.',
  },
  {
    step: '03',
    title: 'Match sequences with reference databases',
    detail:
      'Route queries strictly to marker-compatible repositories such as BOLD Systems for COI, SILVA for 16S/18S, UNITE for ITS, or NCBI BLAST.',
  },
  {
    step: '04',
    title: 'Identify potential organisms',
    detail:
      'Inspect alignment identity, query coverage, E-values, and confidence status while preserving uncertain genus-level assignments.',
  },
  {
    step: '05',
    title: 'Calculate biodiversity metrics',
    detail:
      'Compute Species Richness, Shannon Diversity, Simpson Index, and Pielou Evenness across samples and habitats.',
  },
  {
    step: '06',
    title: 'Generate scientific reports',
    detail:
      'Synthesize grounded ecological interpretations with Gemini AI and export structured PDF and CSV research reports.',
  },
];

export function LandingPage({ onNavigate }: LandingPageProps) {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactInstitution, setContactInstitution] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactStatus, setContactStatus] = useState<'idle' | 'submitting' | 'sent' | 'error'>('idle');
  const [contactFeedback, setContactFeedback] = useState('');

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = contactName.trim();
    const trimmedEmail = contactEmail.trim();
    const trimmedInstitution = contactInstitution.trim();
    const trimmedMessage = contactMessage.trim();

    if (trimmedName.length < 2 || !trimmedEmail.includes('@') || trimmedMessage.length < 10) {
      setContactStatus('error');
      setContactFeedback(
        'Please provide your name, a valid email address, and a message (at least 10 characters).'
      );
      return;
    }

    setContactStatus('submitting');
    setContactFeedback('');
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>(
        '/api/contact',
        {
          method: 'POST',
          body: JSON.stringify({
            name: trimmedName,
            email: trimmedEmail,
            institution: trimmedInstitution,
            message: trimmedMessage,
          }),
        },
        false
      );
      setContactStatus('sent');
      setContactFeedback(res.message);
      setContactName('');
      setContactEmail('');
      setContactInstitution('');
      setContactMessage('');
    } catch (err) {
      setContactStatus('error');
      setContactFeedback(err instanceof Error ? err.message : 'Unable to send message.');
    }
  };

  const handleMobileAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>, sectionId: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    setTimeout(() => {
      const target = document.getElementById(sectionId);
      if (target) {
        const headerOffset = sectionId === 'home' ? 0 : 64;
        const targetTop = target.getBoundingClientRect().top + window.scrollY - headerOffset;
        window.scrollTo({ top: Math.max(0, targetTop), behavior: 'auto' });
        window.history.replaceState(null, '', `#${sectionId}`);
      }
    }, 60);
  };

  return (
    <div id="home" className="min-h-screen bg-white text-slate-900">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="font-display text-lg font-bold tracking-tight text-[#115E3B] whitespace-nowrap shrink-0"
          >
            eDNA Explorer
          </a>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#home" className="hover:text-[#115E3B] transition-colors whitespace-nowrap shrink-0">
              Home
            </a>
            <a href="#about" className="hover:text-[#115E3B] transition-colors whitespace-nowrap shrink-0">
              About
            </a>
            <a href="#features" className="hover:text-[#115E3B] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#115E3B] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#govt-data" className="hover:text-[#115E3B] transition-colors whitespace-nowrap shrink-0">
              Govt Data
            </a>
            <a href="#contact" className="hover:text-[#115E3B] transition-colors whitespace-nowrap shrink-0">
              Contact
            </a>
            {!user && (
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className="hover:text-[#115E3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Login
              </button>
            )}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="hidden md:flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#115E3B] rounded-lg hover:bg-[#0D4A2E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Dashboard
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('/register')}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#115E3B] rounded-lg hover:bg-[#0D4A2E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Create Account
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            className="md:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-lg"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div id="mobile-nav-drawer" className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-2 text-sm font-medium text-slate-700">
              <a href="#home" onClick={(e) => handleMobileAnchorClick(e, 'home')} className="py-1.5">
                Home
              </a>
              <a href="#about" onClick={(e) => handleMobileAnchorClick(e, 'about')} className="py-1.5">
                About
              </a>
              <a href="#features" onClick={(e) => handleMobileAnchorClick(e, 'features')} className="py-1.5">
                Features
              </a>
              <a href="#how-it-works" onClick={(e) => handleMobileAnchorClick(e, 'how-it-works')} className="py-1.5">
                How It Works
              </a>
              <a href="#govt-data" onClick={(e) => handleMobileAnchorClick(e, 'govt-data')} className="py-1.5">
                Govt Data
              </a>
              <a href="#contact" onClick={(e) => handleMobileAnchorClick(e, 'contact')} className="py-1.5">
                Contact
              </a>
            </div>
            <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate('/dashboard');
                  }}
                  className="w-full py-2.5 text-sm font-semibold text-white bg-[#115E3B] rounded-lg"
                >
                  Open Dashboard
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate('/login');
                    }}
                    className="w-full py-2.5 text-sm font-medium text-slate-800 border border-slate-300 rounded-lg"
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate('/register');
                    }}
                    className="w-full py-2.5 text-sm font-semibold text-white bg-[#115E3B] rounded-lg"
                  >
                    Create Account
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="bg-gradient-to-b from-[#F4F9F6] via-white to-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-[#115E3B] tracking-wide mb-3">
                Environmental Genomics · Taxonomy · Biodiversity Analytics
              </p>
              <h1
                className="font-display font-bold text-slate-900 tracking-tight leading-[1.1] mb-5"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
              >
                Discover Biodiversity Through Environmental DNA
              </h1>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mb-8">
                Transform environmental DNA datasets into meaningful biodiversity insights using
                advanced taxonomy identification and AI-assisted scientific analysis.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate(user ? '/dashboard/upload' : '/register')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#115E3B] rounded-lg hover:bg-[#0D4A2E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Start Analysis</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#features"
                  className="inline-flex items-center px-6 py-3 text-sm font-semibold text-[#115E3B] bg-white border border-[#115E3B]/30 rounded-lg hover:bg-[#F2F7F4] transition-colors whitespace-nowrap shrink-0"
                >
                  Explore Platform
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 bg-[#F2F6F4]">
                <ResilientImage
                  src="/src/assets/images/hero_edna_ecosystem_1795615832943.jpg"
                  alt="Cross-section of aquatic and terrestrial ecosystems illustrating environmental DNA sampling"
                  fallbackTitle="Environmental DNA Ecosystem Visualization"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Full-width 4-column scientific capability strip below hero */}
          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-8 border-t border-slate-200/80">
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <div className="text-xs text-slate-500">Supported DNA Markers</div>
              <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                16S · 18S · COI · ITS
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <div className="text-xs text-slate-500">Validated Sequence Inputs</div>
              <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                FASTA · FASTQ · CSV · TSV
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <div className="text-xs text-slate-500">Reference Repositories</div>
              <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                NCBI · BOLD · SILVA · UNITE
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <div className="text-xs text-slate-500">Ecological Indices</div>
              <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                Richness · Shannon · Simpson · Pielou
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="scroll-mt-16 py-16 lg:py-24 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end mb-12">
            <div className="lg:col-span-7">
              <p className="text-xs font-medium text-[#115E3B] mb-2">Platform Capabilities</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
                End-to-end eDNA workflow built for empirical transparency
              </h2>
            </div>
            <div className="lg:col-span-5">
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Every pipeline stage validates sequence quality, preserves taxonomic uncertainty, and
                separates simulated demonstration datasets from real laboratory uploads.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 bg-[#F2F6F4]">
              <ResilientImage
                src="/src/assets/images/feature_sequencing_lab_1795615834286.jpg"
                alt="Genomic sequencing cartridges and micropipettes in environmental biology laboratory"
                fallbackTitle="Genomic Sequencing Laboratory"
                className="w-full h-full object-cover min-h-[260px]"
              />
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="bg-[#F8FAF9] border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <Icon className="w-5 h-5 text-[#115E3B]" />
                        <span className="text-xs font-mono text-slate-500">{feat.meta}</span>
                      </div>
                      <h3 className="font-display text-base font-semibold text-slate-900 mb-1.5">
                        {feat.title}
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed">{feat.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="scroll-mt-16 py-16 lg:py-24 bg-[#F7FAF8] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-medium text-[#115E3B] mb-2">Scientific Pipeline</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
              How eDNA Explorer processes environmental sequence data
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col"
              >
                <span className="font-mono text-xs font-semibold text-[#115E3B] mb-3">
                  {item.step}.
                </span>
                <h3 className="font-display text-lg font-semibold text-slate-900 mb-2">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About the Project */}
      <section id="about" className="scroll-mt-16 py-16 lg:py-24 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-[#115E3B] mb-2">
                About the Project · Problem Statement 25042
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mb-5">
                Non-invasive biodiversity intelligence grounded in scientific rigor
              </h2>
              <p className="text-base text-slate-600 leading-relaxed mb-4">
                Environmental DNA (eDNA) enables ecologists, conservation agencies, and biology
                students to detect aquatic, soil, sediment, and airborne organisms from trace genetic
                material without disturbing habitats.
              </p>
              <p className="text-base text-slate-600 leading-relaxed mb-6">
                eDNA Explorer pairs validated sequence quality control and marker-specific database
                alignment with Gemini AI synthesis. Language models are strictly scoped to interpret
                verified outputs and never fabricate species assignments or accession records.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-[#115E3B] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      Isolated Researcher Data
                    </div>
                    <div className="text-xs text-slate-600">
                      Authenticated per-user storage and strict token verification.
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Database className="w-5 h-5 text-[#115E3B] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      Honest Uncertainty Handling
                    </div>
                    <div className="text-xs text-slate-600">
                      Genus-level and pending matches remain transparently labeled.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 bg-[#F2F6F4]">
                <ResilientImage
                  src="/src/assets/images/about_field_sampling_1795615833613.jpg"
                  alt="Environmental biologist collecting river water eDNA filtration sample in forest watershed"
                  fallbackTitle="Field eDNA Water Filtration"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Government & Public eDNA Data Portals */}
      <section id="govt-data" className="scroll-mt-16 py-16 lg:py-24 bg-[#F7FAF8] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mb-12">
            <p className="text-xs font-medium text-[#115E3B] mb-2">
              Official Repositories &amp; Open Government Data
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mb-3">
              Government &amp; Public eDNA Biodiversity Portals
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Verified national and intergovernmental portals supporting Indian marine and terrestrial
              biodiversity inventories, Darwin Core eDNA standards, and open reference datasets.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {GOVT_EDNA_PORTALS.map((portal) => (
              <a
                key={portal.name}
                href={portal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between hover:border-[#115E3B]/50 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#115E3B] bg-[#F2F8F4] px-2 py-0.5 rounded">
                      <Globe2 className="w-3 h-3" />
                      {portal.tag}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#115E3B] shrink-0" />
                  </div>
                  <h3 className="font-display text-sm font-bold text-slate-900 group-hover:text-[#115E3B] mb-1">
                    {portal.name}
                  </h3>
                  <div className="text-[11px] font-medium text-slate-500 mb-2">{portal.agency}</div>
                  <p className="text-xs text-slate-600 leading-relaxed">{portal.description}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] font-mono text-slate-500">
                  {portal.scope}
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="scroll-mt-16 py-16 lg:py-24 bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <p className="text-xs font-medium text-[#115E3B] mb-2">Research Collaboration</p>
            <h2 className="font-display text-3xl font-bold text-slate-900 tracking-tight mb-3">
              Contact the eDNA Explorer Team
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Questions about marker compatibility, institutional onboarding, or biodiversity
              reporting workflows? Send us a message below.
            </p>
          </div>

          <form
            onSubmit={handleContactSubmit}
            className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="contact-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Full Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Dr. Ananya Sharma"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#115E3B]/20 focus:border-[#115E3B]"
                />
              </div>
              <div>
                <label htmlFor="contact-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="researcher@university.edu"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#115E3B]/20 focus:border-[#115E3B]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="contact-inst" className="block text-sm font-medium text-slate-700 mb-1.5">
                Institution or Organization (Optional)
              </label>
              <input
                id="contact-inst"
                type="text"
                value={contactInstitution}
                onChange={(e) => setContactInstitution(e.target.value)}
                placeholder="Marine Ecology Institute"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#115E3B]/20 focus:border-[#115E3B]"
              />
            </div>

            <div>
              <label htmlFor="contact-msg" className="block text-sm font-medium text-slate-700 mb-1.5">
                Message
              </label>
              <textarea
                id="contact-msg"
                rows={4}
                required
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder="Tell us about your eDNA project, markers, or dataset questions..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#115E3B]/20 focus:border-[#115E3B]"
              />
            </div>

            {contactStatus === 'sent' && (
              <div className="flex items-center gap-2 text-sm text-[#115E3B] bg-[#F2F8F4] border border-[#115E3B]/20 rounded-lg px-4 py-3">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{contactFeedback}</span>
              </div>
            )}

            {contactStatus === 'error' && (
              <div className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-4 py-3">
                {contactFeedback}
              </div>
            )}

            <button
              type="submit"
              disabled={contactStatus === 'submitting'}
              className="w-full sm:w-auto px-6 py-2.5 text-sm font-semibold text-white bg-[#115E3B] rounded-lg hover:bg-[#0D4A2E] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {contactStatus === 'submitting' ? 'Sending...' : 'Send Inquiry'}
            </button>
          </form>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-white py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <div className="font-display text-base font-bold text-[#115E3B]">eDNA Explorer</div>
            <p className="text-xs text-slate-500 mt-1">
              Identifying Taxonomy and Assessing Biodiversity from eDNA Datasets · Problem Statement
              25042
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600">
            <a href="#about" className="hover:text-[#115E3B]">
              About
            </a>
            <a href="#features" className="hover:text-[#115E3B]">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#115E3B]">
              Methodology
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="hover:text-[#115E3B] cursor-pointer"
            >
              Researcher Login
            </button>
            <span className="text-slate-400">
              © {new Date().getFullYear()} eDNA Explorer
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
