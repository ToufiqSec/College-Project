import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Database,
  Dna,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Globe2,
  Menu,
  Microscope,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { DnaBackgroundAnimation } from '../components/DnaBackgroundAnimation';
import { GlobalEdnaMap } from '../components/GlobalEdnaMap';
import { AnimatedCounter, Reveal } from '../components/MotionPrimitives';
import { ResilientImage } from '../components/ResilientImage';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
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
    title: 'Match with reference databases',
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

const MARKER_QUICK_INFO = [
  {
    code: 'COI',
    target: 'Metazoa & Fauna',
    databases: 'BOLD Systems · NCBI BLAST',
    section: 'features',
  },
  {
    code: '16S rRNA',
    target: 'Bacteria & Archaea',
    databases: 'SILVA · NCBI GenBank',
    section: 'features',
  },
  {
    code: '18S rRNA',
    target: 'Eukaryotic Plankton & Protists',
    databases: 'SILVA · NCBI GenBank',
    section: 'features',
  },
  {
    code: 'ITS',
    target: 'Fungi & Terrestrial Plants',
    databases: 'UNITE · NCBI GenBank',
    section: 'features',
  },
];

type PortalCategory = 'ALL' | 'INDIA' | 'GLOBAL' | 'US_FEDERAL';
type UpdateCategory = 'Government' | 'Global' | 'Endangered Species' | 'Research';

const REFERENCE_UPDATES: Array<{
  category: UpdateCategory;
  title: string;
  source: string;
  dateLabel: string;
  summary: string;
  url: string;
  isLiveConnected: boolean;
}> = [
  {
    category: 'Government',
    title: 'CMLRE & IndOBIS Marine Biodiversity Repository',
    source: 'Ministry of Earth Sciences, Govt. of India',
    dateLabel: 'Official Portal Reference',
    summary:
      'National marine living resource surveys and Indian Ocean species occurrence datasets. Live government feed API is not connected; follow the official portal for current releases.',
    url: 'https://www.cmlre.gov.in/',
    isLiveConnected: false,
  },
  {
    category: 'Government',
    title: 'Zoological & Botanical Surveys of India (ZSI / BSI)',
    source: 'MoEFCC, Govt. of India',
    dateLabel: 'Official Portal Reference',
    summary:
      'National faunal and floral taxonomic inventories, DNA barcoding reference collections, and regional biodiversity documentation.',
    url: 'https://zsi.gov.in/',
    isLiveConnected: false,
  },
  {
    category: 'Global',
    title: 'OBIS & GBIF Darwin Core eDNA Standards',
    source: 'UNESCO-IOC OBIS · GBIF',
    dateLabel: 'Official Portal Reference',
    summary:
      'Open-access global biodiversity networks supporting DNA-derived occurrence standards and marine/terrestrial metabarcoding datasets.',
    url: 'https://www.obis.org/',
    isLiveConnected: false,
  },
  {
    category: 'Endangered Species',
    title: 'Conservation Status Verification (IUCN Red List & ZSI)',
    source: 'IUCN Red List · ZSI India',
    dateLabel: 'Live Status API Not Connected',
    summary:
      'Species conservation categories (CR, EN, VU) must always be verified directly against authoritative IUCN Red List or ZSI records. No automated species-status claims are generated locally.',
    url: 'https://www.iucnredlist.org/',
    isLiveConnected: false,
  },
  {
    category: 'Research',
    title: 'Marker-Compatible Reference Alignments (NCBI, BOLD, SILVA, UNITE)',
    source: 'eDNA Explorer Pipeline',
    dateLabel: 'Active Platform Integration',
    summary:
      'Live NCBI BLAST (blastn) probing is active inside the Researcher Workspace alongside COI (BOLD), 16S/18S (SILVA), and ITS (UNITE) marker validation.',
    url: 'https://blast.ncbi.nlm.nih.gov/Blast.cgi',
    isLiveConnected: true,
  },
];

export function LandingPage({ onNavigate }: LandingPageProps) {
  const { user } = useAuth();
  const { preset } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [exploreDropdownOpen, setExploreDropdownOpen] = useState(false);

  const [heroSearch, setHeroSearch] = useState('');
  const [portalFilter, setPortalFilter] = useState<PortalCategory>('ALL');
  const [portalQuery, setPortalQuery] = useState('');
  const [updateTab, setUpdateTab] = useState<UpdateCategory>('Government');
  const [refDbCount, setRefDbCount] = useState<number>(5);

  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactInstitution, setContactInstitution] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactStatus, setContactStatus] = useState<'idle' | 'submitting' | 'sent' | 'error'>('idle');
  const [contactFeedback, setContactFeedback] = useState('');

  useEffect(() => {
    void apiRequest<{ referenceDatabases?: unknown[] }>('/api/config/public', {}, false)
      .then((res) => {
        if (Array.isArray(res.referenceDatabases) && res.referenceDatabases.length > 0) {
          setRefDbCount(res.referenceDatabases.length);
        }
      })
      .catch(() => {});
  }, []);

  const heroSuggestions = useMemo(() => {
    const q = heroSearch.trim().toLowerCase();
    if (!q) return [];
    const portalMatches = GOVT_EDNA_PORTALS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.agency.toLowerCase().includes(q) ||
        p.scope.toLowerCase().includes(q)
    ).map((p) => ({
      title: p.name,
      subtitle: `${p.agency} · ${p.scope}`,
      badge: p.tag,
      href: p.url,
      external: true as const,
    }));

    const markerMatches = MARKER_QUICK_INFO.filter(
      (m) =>
        m.code.toLowerCase().includes(q) ||
        m.target.toLowerCase().includes(q) ||
        m.databases.toLowerCase().includes(q)
    ).map((m) => ({
      title: `${m.code} Marker — ${m.target}`,
      subtitle: `Routed to ${m.databases}`,
      badge: 'DNA Marker',
      href: `#${m.section}`,
      external: false as const,
    }));

    return [...portalMatches, ...markerMatches].slice(0, 5);
  }, [heroSearch]);

  const filteredPortals = useMemo(() => {
    const q = portalQuery.trim().toLowerCase();
    return GOVT_EDNA_PORTALS.filter((p) => {
      const catMatch =
        portalFilter === 'ALL' ||
        (portalFilter === 'INDIA' && (p.tag === 'Govt. of India' || p.tag === 'India Portal' || p.tag === 'MoEFCC')) ||
        (portalFilter === 'GLOBAL' && (p.tag === 'Intergovernmental' || p.tag === 'Global Open Data')) ||
        (portalFilter === 'US_FEDERAL' && p.tag === 'US Federal');
      const textMatch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.agency.toLowerCase().includes(q) ||
        p.scope.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [portalFilter, portalQuery]);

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

  const scrollToSection = (sectionId: string) => {
    const target = document.getElementById(sectionId);
    if (target) {
      const headerOffset = sectionId === 'home' ? 0 : 64;
      const targetTop = target.getBoundingClientRect().top + window.scrollY - headerOffset;
      window.scrollTo({ top: Math.max(0, targetTop), behavior: 'auto' });
      window.history.replaceState(null, '', `#${sectionId}`);
    }
  };

  const handleMobileAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>, sectionId: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    setTimeout(() => scrollToSection(sectionId), 60);
  };

  return (
    <div id="home" className="min-h-screen bg-white text-slate-900">
      {/* Glassmorphic Scientific Header */}
      <header className="sticky top-0 z-40 glass-surface border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          {/* Brand Wordmark */}
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#0B1F3A] whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#0B1F3A] to-[#115E3B] text-white inline-flex items-center justify-center shadow-sm">
              <Dna className="w-4 h-4" />
            </span>
            <span>eDNA Explorer</span>
          </a>

          {/* Primary Navigation */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#home" className="hover:text-[#115E3B] transition-colors whitespace-nowrap shrink-0">
              Home
            </a>

            <div
              className="relative"
              onMouseEnter={() => setExploreDropdownOpen(true)}
              onMouseLeave={() => setExploreDropdownOpen(false)}
            >
              <button
                type="button"
                aria-expanded={exploreDropdownOpen}
                onClick={() => setExploreDropdownOpen((v) => !v)}
                className="inline-flex items-center gap-1 hover:text-[#115E3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-2"
              >
                <span>Platform</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
                    exploreDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {exploreDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.16 }}
                    className="absolute left-0 top-full w-60 bg-white border border-slate-200 rounded-xl shadow-lg p-2 space-y-0.5"
                  >
                    <a
                      href="#features"
                      onClick={() => setExploreDropdownOpen(false)}
                      className="block px-3 py-2 rounded-lg hover:bg-[#F2F8F4] text-slate-800"
                    >
                      <div className="text-xs font-semibold">Capabilities &amp; Workflow</div>
                      <div className="text-[11px] text-slate-500">QC, taxonomy, diversity &amp; AI</div>
                    </a>
                    <a
                      href="#how-it-works"
                      onClick={() => setExploreDropdownOpen(false)}
                      className="block px-3 py-2 rounded-lg hover:bg-[#F2F8F4] text-slate-800"
                    >
                      <div className="text-xs font-semibold">Scientific Pipeline</div>
                      <div className="text-[11px] text-slate-500">6-stage sequence methodology</div>
                    </a>
                    <a
                      href="#about"
                      onClick={() => setExploreDropdownOpen(false)}
                      className="block px-3 py-2 rounded-lg hover:bg-[#F2F8F4] text-slate-800"
                    >
                      <div className="text-xs font-semibold">About Problem 25042</div>
                      <div className="text-[11px] text-slate-500">Integrity &amp; research mission</div>
                    </a>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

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

          {/* Primary CTA & Theme Customizer */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <ThemeSwitcher />
            {user ? (
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                style={{
                  background: `linear-gradient(135deg, #0B1F3A, ${preset.primary})`,
                }}
                className="px-4 py-2 text-sm font-semibold text-white rounded-lg hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
              >
                Open Dashboard
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('/register')}
                style={{
                  background: `linear-gradient(135deg, #0B1F3A, ${preset.primary})`,
                }}
                className="px-4 py-2 text-sm font-semibold text-white rounded-lg hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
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
      <section className="relative overflow-hidden bg-gradient-to-b from-[#EEF6F2] via-[#F8FBFA] to-white border-b border-slate-200 sci-grid-bg">
        <DnaBackgroundAnimation />
        <motion.div
          aria-hidden="true"
          animate={{ scale: [1, 1.08, 1], opacity: [0.35, 0.5, 0.35] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full blur-3xl"
          style={{ background: `radial-gradient(circle, ${preset.secondary}33, transparent 70%)` }}
        />
        <motion.div
          aria-hidden="true"
          animate={{ scale: [1, 1.06, 1], opacity: [0.25, 0.4, 0.25] }}
          transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 rounded-full blur-3xl"
          style={{ background: `radial-gradient(circle, ${preset.primary}29, transparent 70%)` }}
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-white/95 border border-[#115E3B]/20 text-xs font-medium text-[#115E3B] shadow-xs mb-4">
                <Sparkles className="w-3.5 h-3.5 text-[#0D9488]" />
                <span>Environmental Genomics · Taxonomy · Biodiversity Analytics</span>
              </div>
              <h1
                className="font-display font-bold text-[#0B1F3A] tracking-tight leading-[1.08] mb-5"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
              >
                Discover Biodiversity Through{' '}
                <span
                  className="bg-clip-text text-transparent"
                  style={{
                    backgroundImage: `linear-gradient(120deg, ${preset.primary}, ${preset.secondary})`,
                  }}
                >
                  Environmental DNA
                </span>
              </h1>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mb-6">
                Transform environmental DNA datasets into verifiable biodiversity insights using
                marker-aware taxonomy identification, alpha-diversity indices, and grounded AI
                scientific synthesis.
              </p>

              {/* Prominent Quick Search Interface */}
              <div className="relative max-w-xl mb-6">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={heroSearch}
                    onChange={(e) => setHeroSearch(e.target.value)}
                    aria-label="Search DNA markers, reference databases, or government eDNA portals"
                    placeholder="Search markers (COI, 16S, ITS) or govt portals (CMLRE, ZSI, OBIS)..."
                    className="w-full pl-10 pr-4 py-3 text-sm bg-white border border-slate-300 rounded-xl shadow-xs focus:outline-none focus:ring-2 focus:ring-[#0D9488]/25 focus:border-[#115E3B]"
                  />
                </div>
                {heroSuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white border border-slate-200 rounded-xl shadow-lg divide-y divide-slate-100 overflow-hidden">
                    {heroSuggestions.map((item) =>
                      item.external ? (
                        <a
                          key={item.title}
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setHeroSearch('')}
                          className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[#F2F8F4] transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">{item.subtitle}</div>
                          </div>
                          <span className="text-[10px] font-mono font-semibold text-[#115E3B] bg-[#F2F8F4] px-2 py-0.5 rounded shrink-0">
                            {item.badge}
                          </span>
                        </a>
                      ) : (
                        <button
                          key={item.title}
                          type="button"
                          onClick={() => {
                            setHeroSearch('');
                            scrollToSection(item.href.replace('#', ''));
                          }}
                          className="w-full text-left flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[#F2F8F4] transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">{item.subtitle}</div>
                          </div>
                          <span className="text-[10px] font-mono font-semibold text-[#0B1F3A] bg-slate-100 px-2 py-0.5 rounded shrink-0">
                            {item.badge}
                          </span>
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate(user ? '/dashboard/taxonomy' : '/register')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-gradient-to-r from-[#0B1F3A] to-[#115E3B] rounded-xl hover:opacity-95 transition-all shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Explore Biodiversity</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#govt-data"
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection('govt-data');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#0B1F3A] bg-white border border-slate-300 rounded-xl hover:border-[#115E3B]/50 hover:bg-[#F2F7F4] transition-colors whitespace-nowrap shrink-0"
                >
                  <Globe2 className="w-4 h-4 text-[#115E3B]" />
                  <span>Explore Government Data</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-6 relative">
              {/* Animated DNA-themed halo behind the hero photo */}
              <motion.div
                aria-hidden="true"
                animate={{ opacity: [0.45, 0.75, 0.45], scale: [0.98, 1.02, 0.98] }}
                transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute -inset-3 rounded-3xl blur-xl"
                style={{
                  background: `linear-gradient(135deg, ${preset.primary}44, ${preset.secondary}44)`,
                }}
              />
              <div className="relative h-full min-h-[300px] rounded-2xl overflow-hidden border border-white/80 bg-[#F2F6F4] shadow-xl">
                <ResilientImage
                  src="/src/assets/images/hero_edna_ecosystem_v2.jpg"
                  alt="Clear river and forest ecosystem cross-section showing environmental DNA sampling and glowing DNA strands"
                  fallbackTitle="Environmental DNA Ecosystem Visualization"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Animated Real Platform Capabilities & Repository Strip */}
          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-8 border-t border-slate-200/80">
            <div className="bg-white/95 border border-slate-200 border-t-4 border-t-[#115E3B] rounded-xl p-4 shadow-xs hover:shadow-md transition-shadow">
              <div className="text-xs text-slate-500">Official Govt &amp; Global Portals</div>
              <div className="mt-1 font-display text-2xl font-bold text-[#0B1F3A]">
                <AnimatedCounter value={GOVT_EDNA_PORTALS.length} />
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-[#115E3B]">
                CMLRE · IndOBIS · ZSI · BSI · OBIS
              </div>
            </div>
            <div className="bg-white/95 border border-slate-200 border-t-4 border-t-[#0D9488] rounded-xl p-4 shadow-xs hover:shadow-md transition-shadow">
              <div className="text-xs text-slate-500">Reference Repositories</div>
              <div className="mt-1 font-display text-2xl font-bold text-[#0B1F3A]">
                <AnimatedCounter value={refDbCount} />
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-[#0D9488]">
                NCBI · BOLD · SILVA · UNITE
              </div>
            </div>
            <div className="bg-white/95 border border-slate-200 border-t-4 border-t-[#3730A3] rounded-xl p-4 shadow-xs hover:shadow-md transition-shadow">
              <div className="text-xs text-slate-500">Supported DNA Markers</div>
              <div className="mt-1 font-display text-2xl font-bold text-[#0B1F3A]">
                <AnimatedCounter value={4} />
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-[#3730A3]">
                16S · 18S · COI · ITS
              </div>
            </div>
            <div className="bg-white/95 border border-slate-200 border-t-4 border-t-[#0369A1] rounded-xl p-4 shadow-xs hover:shadow-md transition-shadow">
              <div className="text-xs text-slate-500">Validated Input Formats</div>
              <div className="mt-1 font-display text-2xl font-bold text-[#0B1F3A]">
                <AnimatedCounter value={6} />
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-[#0369A1]">
                FASTA · FA · FASTQ · FQ · CSV · TSV
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="scroll-mt-16 py-16 lg:py-24 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end mb-12">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0D9488] mb-2">
                Platform Capabilities
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1F3A] tracking-tight">
                End-to-end eDNA workflow built for empirical transparency
              </h2>
            </div>
            <div className="lg:col-span-5">
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Every pipeline stage validates sequence quality, preserves taxonomic uncertainty, and
                separates simulated demonstration datasets from real laboratory uploads.
              </p>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <Reveal className="lg:col-span-5 rounded-2xl overflow-hidden border border-slate-200 bg-[#F2F6F4] shadow-sm">
              <ResilientImage
                src="/src/assets/images/feature_sequencing_lab_1795615834286.jpg"
                alt="Genomic sequencing cartridges and micropipettes in environmental biology laboratory"
                fallbackTitle="Genomic Sequencing Laboratory"
                loading="lazy"
                className="w-full h-full object-cover min-h-[260px]"
              />
            </Reveal>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {FEATURES.map((feat, idx) => {
                const Icon = feat.icon;
                return (
                  <Reveal
                    key={feat.title}
                    delay={idx * 0.04}
                    className="bg-[#F8FAF9] border border-slate-200 rounded-xl p-5 flex flex-col justify-between hover:border-[#115E3B]/40 hover:shadow-sm transition-all"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="w-9 h-9 rounded-lg bg-white border border-slate-200 inline-flex items-center justify-center text-[#115E3B]">
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">{feat.meta}</span>
                      </div>
                      <h3 className="font-display text-base font-semibold text-[#0B1F3A] mb-1.5">
                        {feat.title}
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed">{feat.description}</p>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="scroll-mt-16 py-16 lg:py-24 bg-[#F7FAF8] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="max-w-2xl mb-12">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0D9488] mb-2">
              Scientific Pipeline
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1F3A] tracking-tight">
              How eDNA Explorer processes environmental sequence data
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {WORKFLOW_STEPS.map((item, idx) => (
              <Reveal
                key={item.step}
                delay={idx * 0.04}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col hover:border-[#115E3B]/40 hover:shadow-sm transition-all"
              >
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#EAF4EE] font-mono text-xs font-bold text-[#115E3B] mb-4">
                  {item.step}
                </span>
                <h3 className="font-display text-lg font-semibold text-[#0B1F3A] mb-2">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.detail}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* About the Project */}
      <section id="about" className="scroll-mt-16 py-16 lg:py-24 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <Reveal className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0D9488] mb-2">
                About the Project · Problem Statement 25042
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1F3A] tracking-tight mb-5">
                Non-invasive biodiversity intelligence grounded in scientific rigor
              </h2>
              <p className="text-base text-slate-600 leading-relaxed mb-4">
                Environmental DNA (eDNA) enables ecologists, conservation agencies, and biology
                researchers to detect aquatic, soil, sediment, and airborne organisms from trace
                genetic material without disturbing habitats.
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
                    <div className="text-sm font-semibold text-[#0B1F3A]">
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
                    <div className="text-sm font-semibold text-[#0B1F3A]">
                      Honest Uncertainty Handling
                    </div>
                    <div className="text-xs text-slate-600">
                      Genus-level and pending matches remain transparently labeled.
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>

            <Reveal className="lg:col-span-6">
              <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-200 bg-[#F2F6F4] shadow-sm">
                <ResilientImage
                  src="/src/assets/images/about_field_sampling_1795615833613.jpg"
                  alt="Environmental biologist collecting river water eDNA filtration sample in forest watershed"
                  fallbackTitle="Field eDNA Water Filtration"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Government & Public eDNA Data Portals */}
      <section id="govt-data" className="scroll-mt-16 py-16 lg:py-24 bg-[#F7FAF8] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0D9488] mb-2">
                Official Repositories &amp; Open Government Data
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1F3A] tracking-tight mb-3">
                Government &amp; Public eDNA Biodiversity Portals
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Verified national and intergovernmental portals supporting Indian marine and
                terrestrial biodiversity inventories, Darwin Core eDNA standards, and open
                reference datasets.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={portalQuery}
                  onChange={(e) => setPortalQuery(e.target.value)}
                  aria-label="Filter government eDNA portals"
                  placeholder="Filter portals..."
                  className="w-full sm:w-56 pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/25 focus:border-[#115E3B]"
                />
              </div>
            </div>
          </Reveal>

          {/* Interactive Worldwide eDNA Mapping System */}
          <div className="mb-8">
            <GlobalEdnaMap />
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-2 mb-6">
            {(
              [
                { id: 'ALL', label: 'All Official Portals' },
                { id: 'INDIA', label: 'India · MoEFCC & CMLRE' },
                { id: 'GLOBAL', label: 'Global · OBIS & GBIF' },
                { id: 'US_FEDERAL', label: 'US Federal · NOAA & USGS' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPortalFilter(tab.id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-full border transition-colors cursor-pointer ${
                  portalFilter === tab.id
                    ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                    : 'bg-white text-slate-700 border-slate-300 hover:border-[#115E3B]/50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filteredPortals.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              No government or public eDNA portals match your current filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {filteredPortals.map((portal) => (
                <a
                  key={portal.name}
                  href={portal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between hover:border-[#115E3B]/60 hover:shadow-md transition-all"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#115E3B] bg-[#F2F8F4] px-2 py-0.5 rounded">
                        <Globe2 className="w-3 h-3" />
                        {portal.tag}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#115E3B] shrink-0" />
                    </div>
                    <h3 className="font-display text-sm font-bold text-[#0B1F3A] group-hover:text-[#115E3B] mb-1">
                      {portal.name}
                    </h3>
                    <div className="text-[11px] font-medium text-slate-500 mb-2">
                      {portal.agency}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{portal.description}</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] font-mono text-slate-500">
                    {portal.scope}
                  </div>
                </a>
              ))}
            </div>
          )}
          {/* Categorized Updates & Reference Directory (Government, Global, Endangered Species, Research) */}
          <div id="updates" className="scroll-mt-16 mt-12 bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0B1F3A]">
                  Scientific Updates &amp; Source Directory
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Organized by official source category. Unconnected live feeds are clearly labeled.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['Government', 'Global', 'Endangered Species', 'Research'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setUpdateTab(cat)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      updateTab === cat
                        ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                        : 'bg-[#F8FAF9] text-slate-700 border-slate-200 hover:border-[#115E3B]/50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {REFERENCE_UPDATES.filter((u) => u.category === updateTab).map((item) => (
                <div
                  key={item.title}
                  className="p-4 rounded-xl border border-slate-200 bg-[#F8FAF9] flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <span className="text-[11px] font-mono font-semibold text-[#115E3B]">
                        {item.source}
                      </span>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                          item.isLiveConnected
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {item.dateLabel}
                      </span>
                    </div>
                    <h4 className="font-display text-sm font-bold text-[#0B1F3A]">{item.title}</h4>
                    <p className="text-xs text-slate-600 leading-relaxed mt-1.5">{item.summary}</p>
                  </div>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#115E3B] hover:underline self-start"
                  >
                    <span>Visit Official Source</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="scroll-mt-16 py-16 lg:py-24 bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="text-center mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0D9488] mb-2">
              Research Collaboration
            </p>
            <h2 className="font-display text-3xl font-bold text-[#0B1F3A] tracking-tight mb-3">
              Contact the eDNA Explorer Team
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Questions about marker compatibility, institutional onboarding, or biodiversity
              reporting workflows? Send us a message below.
            </p>
          </Reveal>

          <form
            onSubmit={handleContactSubmit}
            className="bg-[#F8FAF9] border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5 shadow-xs"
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
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#115E3B]/20 focus:border-[#115E3B]"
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
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#115E3B]/20 focus:border-[#115E3B]"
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
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#115E3B]/20 focus:border-[#115E3B]"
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
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#115E3B]/20 focus:border-[#115E3B]"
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
              className="w-full sm:w-auto px-6 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#0B1F3A] to-[#115E3B] rounded-lg hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {contactStatus === 'submitting' ? 'Sending...' : 'Send Inquiry'}
            </button>
          </form>
        </div>
      </section>

      {/* Deep-Navy Scientific Footer */}
      <footer className="bg-[#0B1F3A] text-slate-300 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-5">
            <div className="inline-flex items-center gap-2 font-display text-base font-bold text-white">
              <Dna className="w-4 h-4 text-[#34D399]" />
              <span>eDNA Explorer</span>
            </div>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed max-w-sm">
              Identifying Taxonomy and Assessing Biodiversity from Environmental DNA Datasets ·
              Problem Statement 25042.
            </p>
          </div>
          <div className="md:col-span-7 flex flex-wrap items-center md:justify-end gap-6 text-xs text-slate-300">
            <a href="#about" className="hover:text-white transition-colors">
              About
            </a>
            <a href="#features" className="hover:text-white transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-white transition-colors">
              Methodology
            </a>
            <a href="#govt-data" className="hover:text-white transition-colors">
              Govt Data
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="inline-flex items-center gap-1 hover:text-white transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#34D399]" />
              <span>Researcher Login</span>
            </button>
            <span className="text-slate-500">
              © {new Date().getFullYear()} eDNA Explorer
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
