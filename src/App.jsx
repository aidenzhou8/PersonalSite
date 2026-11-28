import React, { useState, useEffect, useCallback } from "react";
import { Link, NavLink, Navigate, useLocation } from "react-router-dom";
import {
  Github,
  Linkedin,
  Mail,
  FileText,
  ArrowUpRight,
  ArrowUp,
  ChevronDown,
  Sun,
  Moon,
  Check,
  X,
} from "lucide-react";
import { EinsteinTiling, EinsteinHatMark } from "./EinsteinTiling";

const profile = {
  name: "Aiden Zhou",
  location: "Toronto / New Haven / Vancouver",
  email: "aiden.zhou@yale.edu",
  links: [
    { label: "GitHub", href: "https://github.com/aidenzhou8", icon: Github },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/aidenzhou/", icon: Linkedin },
    { label: "Resume", href: "/resume.pdf", icon: FileText },
    { label: "Email", href: "mailto:aiden.zhou@yale.edu", icon: Mail },
  ],
};

const recentNews = [
  {
    date: "Summer 2026",
    title: "Machine Learning Intern @ Cohere",
    body: "Machine Learning Intern on Cohere’s Sovereign AI team, contributing to data infrastructure and foundational model post-training for the public sector.",
    href: "https://cohere.com/",
  },
  {
    date: "Now",
    title: "Adaptive graphs for physics simulation",
    body: "Developing GNN-based methods for fluid and granular simulation. Paper accepted at AI4Physics @ ICML 2026 and in preparation for ICLR 2027.",
  },
];

const experience = [
  {
    org: "Yale / Math Department",
    role: "Teaching Assistant",
    period: "Aug. 2025 — Present",
    location: "New Haven, CT",
    summary:
      "Lead office hours, workshops, and 1-on-1 tutoring for Calculus I/II and Real Analysis, supporting 100+ students in mastering proofs, core concepts, and computational techniques.",
  },
  {
    org: "Supervised Program for Alignment Research",
    role: "Research Intern",
    period: "Feb. 2026 — May 2026",
    location: "Remote",
    summary:
      "Extended fluid benchmarking to safety evaluations, reducing cost whilst preserving true model rankings. Paper accepted at AI4GOOD @ ICML 2026. Mentored by Diogo Cruz and Vamshi Bonagiri.",
    summaryContent: (
      <>
        Extended{" "}
        <a
          href="https://allenai.org/blog/fluid-benchmarking"
          target="_blank"
          rel="noopener noreferrer"
          className="text-theme-accent-muted hover:text-theme-accent transition-colors"
        >
          fluid benchmarking
        </a>{" "}
        to safety evaluations, reducing cost whilst preserving true model rankings. Paper accepted at AI4GOOD @ ICML 2026. Mentored by Diogo Cruz and Vamshi Bonagiri.
      </>
    ),
  },
  {
    org: "Wu Tsai Institute",
    role: "Research Intern",
    period: "Jan. 2025 — Oct. 2025",
    location: "New Haven, CT",
    href: "/wu-tsai-proposal.pdf",
    summary:
      "Developed and tested bio-plausible computer vision models using PyTorch, Nvdiffrast, and MATLAB. Designed a scalable ETL for 50+ GB of ECoG data; managed GPU workflows with CUDA and Slurm. Mentored by Daniel Calbick and Professor Ilker Yildirim at the Cognitive and Neural Computation Lab.",
    summaryContent: (
      <>
        Developed and tested bio-plausible computer vision models using PyTorch, Nvdiffrast, and MATLAB. Designed a scalable ETL for 50+ GB of ECoG data; managed GPU workflows with CUDA and Slurm. Mentored by Daniel Calbick and Professor Ilker Yildirim at the{" "}
        <a
          href="https://cncl.yale.edu/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-theme-accent-muted hover:text-theme-accent transition-colors"
        >
          Cognitive and Neural Computation Lab
        </a>
        .
      </>
    ),
  },
  {
    org: "Algoverse AI",
    role: "Machine Learning Researcher",
    period: "May 2025 — Aug. 2025",
    location: "Remote",
    summary:
      "Co-authored a paper on how polysemanticity develops during language model pretraining. Analyzed feature clusters across Pythia checkpoints to study how neuron activation spaces evolve from exploration to specialization. Presented at MechInterp @ NeurIPS 2025.",
  },
];

const papers = [
  {
    title: "Adaptive Interaction Graphs for Particle Simulation",
    href: "https://openreview.net/pdf?id=IcLmHEb5HO",
    year: "2026",
    authors: [{ name: "Zhou, A.", me: true }],
    venue: "ICML 2026 Workshop on AI for Physics",
    venueHref: "https://ai4physics-workshop.github.io/",
    bibtex: `@inproceedings{zhou2026adaptive,
  title={Adaptive Interaction Graphs for Particle Simulation},
  author={Zhou, Aiden},
  booktitle={ICML 2026 Workshop on AI for Physics},
  year={2026}
}`,
  },
  {
    title: "Efficient Safety Benchmarking via Item Response Theory",
    href: "/efficient-safety-benchmark.pdf",
    year: "2026",
    authors: [
      { name: "Spagliardi, F.*" },
      { name: "Silva, M.*" },
      { name: "Datta, A.*" },
      { name: "Zhou, A.", me: true },
      { name: "Bonagiri, V." },
      { name: "Cruz, D." },
    ],
    venue: "ICML 2026 Workshop on Trustworthy AI for Good",
    venueHref: "https://trustworthy-ai-for-good.github.io/",
    bibtex: `@inproceedings{spagliardi2026efficient,
  title={Efficient Safety Benchmarking via Item Response Theory},
  author={Spagliardi, F. and Silva, M. and Datta, A. and Zhou, Aiden and Bonagiri, Vamshi and Cruz, Diogo},
  booktitle={ICML 2026 Workshop on Trustworthy AI for Good},
  year={2026}
}`,
  },
  {
    title: "From Tokens to Semantics: The Emergence and Stabilization of Polysemanticity in Language Models",
    href: "/from-tokens-to-semantics.pdf",
    year: "2025",
    authors: [
      { name: "Limaye, S.*" },
      { name: "Ramesh, A.*" },
      { name: "Zhou, A.*", me: true },
      { name: "et al." },
    ],
    venue: "NeurIPS 2025 Workshop on Mechanistic Interpretability",
    venueHref: "https://mechinterpworkshop.com/",
    bibtex: `@inproceedings{limaye2025tokens,
  title={From Tokens to Semantics: The Emergence and Stabilization of Polysemanticity in Language Models},
  author={Limaye, S. and Ramesh, A. and Zhou, Aiden and others},
  booktitle={NeurIPS 2025 Workshop on Mechanistic Interpretability},
  year={2025}
}`,
  },
];

const journalism = [
  {
    title: "The best and worst of Yale dining",
    outlet: "article",
    note: "I scraped the Yale Menus app to analyze over 100,000 student food reviews. The story not only ranks Yale's best dining locations and entrees, but also provides a searchable directory of roughly 1,000 menu items.",
    href: "https://yaledailynews.com/articles/data-the-best-and-worst-of-yale-dining",
  },
  {
    title: "Yale Men's Basketball, by the numbers",
    outlet: "article",
    note: "I creatively present the Bulldogs' race to March Madness using animations and graphs, blending easy-to-grasp visuals with a thorough exploration of key statistics such as category leaders, scoring distribution, and shooting efficiency.",
    href: "https://yaledailynews.com/articles/data-yale-mens-basketball-by-the-numbers",
  },
  {
    title: "Yale professors donated overwhelmingly to Democrats in 2025",
    outlet: "article",
    note: "",
    sidenote: "data",
    href: "https://yaledailynews.com/articles/yale-professors-donated-overwhelmingly-to-democrats-in-2025",
  },
  {
    title: "Reading Without Pride: Augustine's Childlike Conversion",
    outlet: "essay",
    note: "",
    href: "https://poorvucenter.yale.edu/sites/default/files/2026-01/Zhou-DRST001.pdf",
  },
];

const poetry = [
  {
    title: "Faint Scent of Floating Plums",
    note: "",
    href: "https://bluemarblereview.com/faint-scent-of-floating-plums/",
  },
];

const education = {
  institution: "Yale University",
  degree: "B.S. in Computer Science and Mathematics",
  gpa: "3.93/4.0",
  years: "Aug. 2024 — May 2028",
  location: "New Haven, CT",
  selectedCoursework: "Algorithms · Computational Vision · Deep Learning on Graph Structured Data · Advanced Linear Algebra · Analysis I / II · Discrete Math · Measure Theory",
  directedStudies: "Directed Studies: Literature, Philosophy, Historical and Political Thought",
};

const chessEmbedUrl = "https://www.chess.com/emboard?id=14723929";
const chessProfileUrl = "https://www.chess.com/member/karpovian123/";

const chessBlurb =
  "I have represented Canada at four World Youth Chess Championships, achieving a top age group ranking of 6th in the world. I'm also a USCF National Master, placed 37th in the World Open, and 39th in the North American Open.";

const navItems = [
  ["experience", "Experience"],
  ["papers", "Papers"],
  ["writing", "Writing"],
  ["chess", "Chess"],
];

const pageSubtitles = {
  experience: "Research, industry, and teaching.",
  papers: "Machine learning, AI safety, and interpretability.",
  writing: "Journalism, essays, and poetry.",
  chess: "Competitive chess, past and present.",
};

const ROUTE_ROTATION = {
  home: 0,
  experience: 30,
  papers: 60,
  writing: 90,
  chess: 120,
};

function BackgroundArt({
  theme,
  routeKey,
  inspectMode,
  colorMode,
  zoomAction,
  onTileHover,
  onStatsChange,
  onViewChange,
}) {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          background: "linear-gradient(to bottom, var(--theme-bg) 0%, var(--theme-bg-alt) 100%)",
        }}
      />
      <EinsteinTiling
        theme={theme}
        routeKey={routeKey}
        inspectMode={inspectMode}
        colorMode={colorMode}
        zoomAction={zoomAction}
        onTileHover={onTileHover}
        onStatsChange={onStatsChange}
        onViewChange={onViewChange}
      />
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          opacity: inspectMode ? 0.35 : 1,
          background: "radial-gradient(ellipse 80% 80% at 50% 50%, transparent 52%, var(--theme-vignette) 100%)",
        }}
      />
    </div>
  );
}

function Section({ id, title, children }) {
  return (
    <section id={id} className="scroll-mt-24 pt-10 first:pt-8">
      {title ? (
        <h2 className="mb-5 font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-theme-text-dim">
          {title}
        </h2>
      ) : null}
      {children}
    </section>
  );
}

function InlineLink({ href, label, icon: Icon }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="interactive group inline-flex items-center gap-2 text-sm text-theme-text-muted transition-colors duration-200 hover:text-theme-accent"
    >
      <Icon className="h-3.5 w-3.5 opacity-75 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:opacity-100" />
      <span>{label}</span>
    </a>
  );
}

function TimelineItem({ kicker, title, body, bodyContent, href }) {
  const titleEl = href ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="interactive group inline-flex items-center gap-1.5 text-[17px] font-medium text-theme-text transition-colors hover:text-theme-accent"
    >
      {title}
      <ArrowUpRight className="h-4 w-4 opacity-55 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
    </a>
  ) : (
    <h3 className="text-[17px] font-medium text-theme-text">{title}</h3>
  );
  return (
    <div className="grid gap-3 py-7 md:grid-cols-[118px_1fr] md:gap-8">
      <p className="pt-1 font-mono text-[11px] font-medium uppercase tracking-wider text-theme-text-dim whitespace-nowrap">
        {kicker}
      </p>
      <div>
        {titleEl}
        <p className="mt-2 text-[15px] leading-relaxed text-theme-text-muted">{bodyContent ?? body}</p>
      </div>
    </div>
  );
}

function TextEntry({ overline, title, rightText, body, bodyContent, href, location }) {
  const rightColumn = (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-left shrink-0 md:flex-col md:items-end md:gap-1.5 md:text-right">
      <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-theme-text-dim whitespace-nowrap">
        {rightText}
      </p>
      {location ? (
        <>
          <span className="font-mono text-[11px] text-theme-text-dim/50 md:hidden" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-[11px] text-theme-text-dim/80 whitespace-nowrap">{location}</span>
        </>
      ) : null}
    </div>
  );

  const linked = href && href !== "#";
  const titleEl = linked ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="interactive group inline-flex items-center gap-1.5 text-[17px] font-medium text-theme-text transition-colors hover:text-theme-accent"
    >
      {title}
      <ArrowUpRight className="h-4 w-4 opacity-55 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
    </a>
  ) : (
    title
  );

  return (
    <div className="grid gap-3 py-7 md:grid-cols-[1fr_140px] md:gap-8">
      <div>
        {overline ? (
          <p className="mb-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-theme-text-dim">
            {overline}
          </p>
        ) : null}
        <h3 className="text-[17px] font-medium text-theme-text">{titleEl}</h3>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-theme-text-muted">{bodyContent ?? body}</p>
      </div>
      <div className="flex items-start justify-start md:justify-end md:pt-1">{rightColumn}</div>
    </div>
  );
}

function PaperEntry({ title, href, year, authors, venue, venueHref, bibtex }) {
  const [copied, setCopied] = useState(false);

  const copyBibtex = () => {
    if (!bibtex || !navigator.clipboard) return;
    navigator.clipboard.writeText(bibtex).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="grid gap-4 py-7 md:grid-cols-[1fr_92px] md:gap-8">
      <div>
        <h3 className="text-[17px] font-medium leading-snug text-theme-text">
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="interactive group transition-colors hover:text-theme-accent"
          >
            {title.slice(0, title.lastIndexOf(" "))}{" "}
            <span className="whitespace-nowrap">
              {title.slice(title.lastIndexOf(" ") + 1)}
              <ArrowUpRight className="ml-1.5 inline-block h-4 w-4 -translate-y-0.5 opacity-55 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-1 group-hover:opacity-100" />
            </span>
          </a>
        </h3>
        <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-theme-text-dim italic">
          {authors.map((author, i) => (
            <span key={`${author.name}-${i}`}>
              {i > 0 ? ", " : null}
              {author.me ? <strong className="font-medium text-theme-text-muted">{author.name}</strong> : author.name}
            </span>
          ))}{" "}
          <a
            href={venueHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-theme-accent-muted hover:text-theme-accent transition-colors not-italic"
          >
            {venue}
          </a>
          .
        </p>
      </div>
      <div className="flex items-center justify-between gap-3 md:flex-col md:items-end md:justify-start md:pt-1">
        <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-theme-text-dim whitespace-nowrap">
          {year}
        </p>
        {bibtex ? (
          <button
            type="button"
            onClick={copyBibtex}
            className="interactive inline-flex items-center gap-1 font-mono text-[11px] text-theme-text-dim transition-colors hover:text-theme-accent"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-theme-accent" />
                <span className="text-theme-accent">Copied</span>
              </>
            ) : (
              <span>BibTeX</span>
            )}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function ChessGameEmbed({ url }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="mt-8 border border-theme-border-subtle rounded-lg overflow-hidden transition-colors hover:border-theme-border">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="interactive w-full flex items-center justify-between gap-2 px-4 py-3 text-left text-sm font-medium text-theme-text-muted hover:text-theme-text transition-colors"
      >
        <span>One of my favorite games</span>
        <ChevronDown
          className={`h-4 w-4 text-theme-text-dim transition-transform duration-200 shrink-0 ${expanded ? "rotate-180" : ""}`}
        />
      </button>
      {expanded && (
        <div className="border-t border-theme-border-subtle bg-theme-bg-alt/50">
          {url ? (
            <iframe
              src={url}
              title="Chess game"
              className="w-full aspect-[4/3] max-h-[480px]"
              allowFullScreen
            />
          ) : (
            <p className="p-4 text-[13px] text-theme-text-dim">
              Add your Chess.com embed URL in the <code className="text-theme-text-muted">chessEmbedUrl</code> constant. Get it from any game: Share → Embed.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function TilingHud({
  theme,
  toggleTheme,
  colorMode,
  setColorMode,
  hoveredTile,
  stats,
  viewInfo,
  onZoom,
  onClose,
}) {
  const ratio = stats.total ? ((stats.reflectedCount / stats.total) * 100).toFixed(1) : "0.0";

  return (
    <>
      <div
        data-tiling-hud
        className="fixed top-6 left-6 right-6 z-30 flex items-start justify-between gap-4 pointer-events-none md:top-8 md:left-8 md:right-8"
      >
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-theme-text-muted">
            Einstein Aperiodic Monotile
          </p>
          <p className="font-mono text-[11px] text-theme-text-dim">
            {hoveredTile ? (
              `Hat #${String(hoveredTile.id + 1).padStart(4, "0")} · ${hoveredTile.metatile}-metatile · ${
                hoveredTile.reflected ? "reflected" : "standard"
              }`
            ) : (
              <>
                {viewInfo.visibleCount} hats in view · {ratio}% reflected
                <span className="hidden sm:inline"> · drag to pan · scroll to zoom</span>
              </>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="interactive pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-theme-hud-border bg-theme-hud-bg px-3 py-1.5 font-mono text-[11px] text-theme-text-muted backdrop-blur-md transition-colors hover:text-theme-accent shrink-0"
          aria-label="Exit tiling explorer"
        >
          <span>Esc</span>
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div
        data-tiling-hud
        className="fixed bottom-6 left-1/2 z-30 -translate-x-1/2 px-3 max-w-[calc(100vw-1.5rem)] md:bottom-8"
      >
        <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto whitespace-nowrap rounded-full border border-theme-hud-border bg-theme-hud-bg px-2.5 py-1.5 backdrop-blur-md shadow-sm">
          <div className="flex items-center gap-0.5 shrink-0" role="group" aria-label="Color mode">
            {[
              ["minimal", "Minimal"],
              ["metatiles", "H·T·P·F"],
              ["chirality", "Chiral"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setColorMode(id)}
                className={`interactive rounded-full px-2.5 py-1 font-mono text-[11px] transition-colors ${
                  colorMode === id
                    ? "bg-theme-surface text-theme-accent font-medium"
                    : "text-theme-text-dim hover:text-theme-text"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <span className="h-3.5 w-px bg-theme-border-subtle shrink-0" aria-hidden="true" />

          <div className="flex items-center gap-0.5 shrink-0" role="group" aria-label="Zoom controls">
            <button
              type="button"
              onClick={() => onZoom("out")}
              className="interactive rounded-full px-2 py-1 font-mono text-[12px] text-theme-text-dim transition-colors hover:text-theme-accent"
              aria-label="Zoom out"
              title="Zoom out (-)"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => onZoom("reset")}
              className="interactive rounded-full px-2 py-1 font-mono text-[11px] tabular-nums text-theme-text-dim transition-colors hover:text-theme-accent"
              title="Reset zoom and position (0)"
            >
              {viewInfo.zoomPct}%
            </button>
            <button
              type="button"
              onClick={() => onZoom("in")}
              className="interactive rounded-full px-2 py-1 font-mono text-[12px] text-theme-text-dim transition-colors hover:text-theme-accent"
              aria-label="Zoom in"
              title="Zoom in (+)"
            >
              +
            </button>
          </div>

          <span className="h-3.5 w-px bg-theme-border-subtle shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={toggleTheme}
            className="interactive rounded-full p-1.5 text-theme-text-dim transition-colors hover:text-theme-accent shrink-0"
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </>
  );
}

const THEME_KEY = "personal-site-theme";

export default function App() {
  const { pathname } = useLocation();
  const pageIds = navItems.map(([id]) => id);
  const only = pathname === "/" ? null : pathname.replace(/^\/|\/$/g, "");
  const unknown = Boolean(only && !pageIds.includes(only));
  const routeKey = only && pageIds.includes(only) ? only : "home";
  const show = (id) => (only ? only === id : id === "news" || id === "education");
  const pageLabel = navItems.find(([id]) => id === only)?.[1];

  const [showBackToTop, setShowBackToTop] = useState(false);
  const [inspectMode, setInspectMode] = useState(false);
  const [colorMode, setColorMode] = useState("metatiles");
  const [zoomAction, setZoomAction] = useState(null);
  const [hoveredTile, setHoveredTile] = useState(null);
  const [tilingStats, setTilingStats] = useState({ total: 0, reflectedCount: 0 });
  const [viewInfo, setViewInfo] = useState({ visibleCount: 0, zoomPct: 100 });

  const [theme, setTheme] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem(THEME_KEY) || "light";
    }
    return "light";
  });

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem(THEME_KEY, next);
  };

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const handleTileHover = useCallback((tile) => {
    setHoveredTile(tile);
  }, []);

  const handleStatsChange = useCallback((stats) => {
    setTilingStats(stats);
  }, []);

  const handleViewChange = useCallback((info) => {
    setViewInfo(info);
  }, []);

  const triggerZoom = useCallback((type) => {
    setZoomAction((prev) => ({ type, id: (prev?.id || 0) + 1 }));
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = pageLabel ? `${pageLabel} · ${profile.name}` : profile.name;
  }, [pathname, pageLabel]);

  useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 400);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!inspectMode) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") setInspectMode(false);
      else if (e.key === "+" || e.key === "=") triggerZoom("in");
      else if (e.key === "-" || e.key === "_") triggerZoom("out");
      else if (e.key === "0" || e.key === "r" || e.key === "R") triggerZoom("reset");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [inspectMode, triggerZoom]);

  const openInspect = () => {
    setInspectMode(true);
  };

  const closeInspect = () => {
    setInspectMode(false);
  };

  return (
    <div
      className={`min-h-screen bg-theme-bg text-theme-text antialiased transition-colors duration-300 [font-family:'Poppins',Inter,ui-sans-serif,system-ui,-apple-system,sans-serif] ${
        inspectMode ? "select-none touch-none cursor-grab" : ""
      }`}
      data-theme={theme}
    >
      <BackgroundArt
        theme={theme}
        routeKey={routeKey}
        inspectMode={inspectMode}
        colorMode={colorMode}
        zoomAction={zoomAction}
        onTileHover={handleTileHover}
        onStatsChange={handleStatsChange}
        onViewChange={handleViewChange}
      />

      {inspectMode ? (
        <TilingHud
          theme={theme}
          toggleTheme={toggleTheme}
          colorMode={colorMode}
          setColorMode={setColorMode}
          hoveredTile={hoveredTile}
          stats={tilingStats}
          viewInfo={viewInfo}
          onZoom={triggerZoom}
          onClose={closeInspect}
        />
      ) : null}

      <div
        className={`relative mx-auto max-w-2xl px-6 pt-10 pb-16 transition-all duration-300 md:max-w-[44rem] md:px-8 md:pt-14 md:pb-24 ${
          inspectMode ? "pointer-events-none invisible scale-[0.99] opacity-0" : "opacity-100"
        }`}
        aria-hidden={inspectMode || undefined}
        inert={inspectMode ? "" : undefined}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 sm:flex-nowrap">
          <Link
            to="/"
            className="order-1 group inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight text-theme-text transition-colors hover:text-theme-accent shrink-0"
          >
            <EinsteinHatMark
              className="h-4 w-4 text-theme-accent transition-transform duration-500 ease-out group-hover:scale-110"
              rotation={ROUTE_ROTATION[routeKey] ?? 0}
            />
            <span>{profile.name}</span>
          </Link>
          <div className="order-2 flex items-center gap-0.5 sm:order-3 sm:pl-1 shrink-0">
            <button
              type="button"
              onClick={openInspect}
              className="interactive rounded-full p-2 text-theme-text-dim transition-colors hover:text-theme-accent"
              title="Inspect Einstein tiling"
              aria-label="Inspect Einstein tiling"
            >
              <EinsteinHatMark className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="interactive -mr-2 rounded-full p-2 text-theme-text-dim transition-colors hover:text-theme-accent"
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
          <nav className="order-3 flex w-full items-center gap-x-6 gap-y-2 text-sm sm:order-2 sm:ml-auto sm:w-auto">
            {navItems.map(([href, label]) => (
              <NavLink
                key={href}
                to={`/${href}`}
                className={({ isActive }) =>
                  `interactive relative py-1 transition-colors duration-200 hover:text-theme-accent ${
                    isActive
                      ? "text-theme-text after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[1.5px] after:bg-theme-accent"
                      : "text-theme-text-dim"
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div key={pathname} className="animate-page-enter">
          <header className="pt-16 pb-12 md:pt-24 md:pb-14">
            {only ? (
              <>
                <h1 className="text-4xl font-semibold tracking-tight text-theme-text md:text-[2.75rem] md:leading-tight">
                  {pageLabel}
                </h1>
                <p className="mt-4 text-[15px] leading-relaxed text-theme-text-muted">
                  {pageSubtitles[only]}
                </p>
              </>
            ) : (
              <>
                <h1 className="text-4xl font-semibold tracking-tight text-theme-text md:text-[2.75rem] md:leading-tight">
                  Hi, I'm Aiden.
                </h1>
                <p className="mt-5 max-w-xl text-[15px] leading-[1.75] text-theme-text-muted">
                  I'm a junior at Yale studying Computer Science and Mathematics. I'm drawn to the intersection of theory and practice — from analysis, algorithms, and foundational machine learning to AI safety and computational neuroscience. I aim to develop scalable systems that serve the public interest. Beyond that, I write, play chess competitively, and tutor math.
                </p>
                <p className="mt-5 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-theme-text-dim">
                  {profile.location}
                </p>
                <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3">
                  {profile.links.map((link) => (
                    <InlineLink key={link.label} {...link} />
                  ))}
                </div>
              </>
            )}
          </header>

          <main className="border-t border-theme-border-subtle pt-4 pb-24 md:pt-6">
            {unknown ? <Navigate to="/" replace /> : null}
            {show("news") && (
              <Section id="news" title="Recent News">
                <div className="divide-y divide-theme-border-subtle">
                  {recentNews.map((item) => (
                    <TimelineItem
                      key={`${item.date}-${item.title}`}
                      kicker={item.date}
                      title={item.title}
                      body={item.body}
                      bodyContent={item.bodyContent}
                      href={item.href}
                    />
                  ))}
                </div>
              </Section>
            )}

            {show("education") && (
              <Section id="education" title="Education">
                <div className="divide-y divide-theme-border-subtle">
                  <div className="grid gap-3 py-7 md:grid-cols-[1fr_140px] md:gap-8">
                    <div>
                      <p className="text-[17px] font-medium text-theme-text">{education.institution}</p>
                      <p className="mt-2 text-[15px] leading-relaxed text-theme-text-muted">
                        {education.degree} · GPA: {education.gpa}
                      </p>
                    </div>
                    <div className="flex items-start justify-start md:justify-end md:pt-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-left shrink-0 md:flex-col md:items-end md:gap-1.5 md:text-right">
                        <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-theme-text-dim whitespace-nowrap">
                          {education.years}
                        </p>
                        <span className="font-mono text-[11px] text-theme-text-dim/50 md:hidden" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono text-[11px] text-theme-text-dim/80 whitespace-nowrap">
                          {education.location}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="py-7">
                    <p className="mb-2 font-mono text-[11px] font-medium uppercase tracking-wider text-theme-text-dim">
                      Selected coursework
                    </p>
                    <p className="text-[15px] leading-relaxed text-theme-text-muted">
                      {education.selectedCoursework}
                      <br />
                      {education.directedStudies}
                    </p>
                  </div>
                </div>
              </Section>
            )}

            {show("experience") && (
              <Section id="experience" title={only ? null : "Experience"}>
                <div className="divide-y divide-theme-border-subtle">
                  {experience.map((item) => (
                    <TextEntry
                      key={`${item.org}-${item.role}`}
                      overline={item.org}
                      title={item.role}
                      rightText={item.period}
                      body={item.summary}
                      bodyContent={item.summaryContent}
                      href={item.href}
                      location={item.location}
                    />
                  ))}
                </div>
              </Section>
            )}

            {show("papers") && (
              <Section id="papers" title={only ? null : "Papers"}>
                <div className="divide-y divide-theme-border-subtle">
                  {papers.map((paper) => (
                    <PaperEntry key={paper.title} {...paper} />
                  ))}
                </div>
              </Section>
            )}

            {show("writing") && (
              <Section id="writing" title={only ? null : "Writing"}>
                <div className="space-y-10">
                  <div>
                    <p className="mb-5 text-[15px] leading-[1.75] text-theme-text-muted">
                      I was a student journalist on the managing boards of two Yale publications. As Data Editor on the{" "}
                      <a
                        href="https://yaledailynews.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-theme-accent-muted hover:text-theme-accent transition-colors"
                      >
                        Yale Daily News
                      </a>
                      , I pitched data-driven stories and built interactive tools and graphics for the newsroom. I was also Features Editor and Senior Staff Writer at the{" "}
                      <a
                        href="https://www.yalescientific.org"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-theme-accent-muted hover:text-theme-accent transition-colors"
                      >
                        Yale Scientific Magazine
                      </a>
                      .
                    </p>
                    <p className="mb-8 text-[15px] leading-[1.75] text-theme-text-muted">
                      Beyond that, my poetry and essays have been selected for awards, including the Comet anthology and Yale's Poorvu Center Writing Contest. Below is a selection of my favorite reporting and creative work.
                    </p>
                    <div className="divide-y divide-theme-border-subtle border-t border-theme-border-subtle">
                      {journalism.map((piece) => {
                        const splitIdx = piece.title.lastIndexOf(" ");
                        const head = splitIdx > 0 ? piece.title.slice(0, splitIdx) + " " : "";
                        const tail = splitIdx > 0 ? piece.title.slice(splitIdx + 1) : piece.title;
                        return (
                          <a
                            key={piece.title + piece.outlet}
                            href={piece.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="interactive group flex items-baseline gap-4 py-4"
                          >
                            <span className="w-16 font-mono text-[11px] font-medium uppercase tracking-wider text-theme-text-dim shrink-0">
                              {piece.outlet}
                            </span>
                            <span className="flex-1 min-w-0 text-[15px] leading-snug text-theme-text group-hover:text-theme-accent transition-colors">
                              {head}
                              <span className="whitespace-nowrap">
                                {tail}
                                <ArrowUpRight className="ml-1.5 inline-block h-3.5 w-3.5 -translate-y-0.5 opacity-45 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-1 group-hover:opacity-100" />
                              </span>
                              {piece.sidenote ? (
                                <span className="ml-1.5 font-mono text-[11px] text-theme-text-dim">({piece.sidenote})</span>
                              ) : null}
                            </span>
                          </a>
                        );
                      })}
                      {poetry.map((piece) => {
                        const splitIdx = piece.title.lastIndexOf(" ");
                        const head = splitIdx > 0 ? piece.title.slice(0, splitIdx) + " " : "";
                        const tail = splitIdx > 0 ? piece.title.slice(splitIdx + 1) : piece.title;
                        return (
                          <a
                            key={piece.title}
                            href={piece.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="interactive group flex items-baseline gap-4 py-4"
                          >
                            <span className="w-16 font-mono text-[11px] font-medium uppercase tracking-wider text-theme-text-dim shrink-0">
                              poem
                            </span>
                            <span className="flex-1 min-w-0 text-[15px] leading-snug text-theme-text group-hover:text-theme-accent transition-colors">
                              {head}
                              <span className="whitespace-nowrap">
                                {tail}
                                <ArrowUpRight className="ml-1.5 inline-block h-3.5 w-3.5 -translate-y-0.5 opacity-45 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-1 group-hover:opacity-100" />
                              </span>
                            </span>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </Section>
            )}

            {show("chess") && (
              <Section id="chess" title={only ? null : "Chess"}>
                <div className="space-y-5">
                  <p className="text-[15px] leading-[1.75] text-theme-text-muted">{chessBlurb}</p>
                  <p className="text-[15px] leading-[1.75] text-theme-text-muted">
                    I try to stay active on{" "}
                    <a
                      href={chessProfileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-theme-accent-muted hover:text-theme-accent transition-colors"
                    >
                      chess.com
                    </a>{" "}
                    — send me a friend request!
                  </p>
                  <ChessGameEmbed url={chessEmbedUrl} />
                </div>
              </Section>
            )}
          </main>
        </div>

        <footer className="pt-6 pb-8 border-t border-theme-border-subtle space-y-3">
          <div className="flex items-center justify-between gap-4">
            <p className="font-mono text-[11px] text-theme-text-dim">© {new Date().getFullYear()} {profile.name}</p>
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={openInspect}
                className="interactive inline-flex items-center gap-1.5 font-mono text-[11px] text-theme-text-dim transition-colors hover:text-theme-accent"
              >
                <EinsteinHatMark className="h-3 w-3 text-theme-accent" />
                <span>Explore tiling</span>
              </button>
              {showBackToTop && (
                <a
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="interactive inline-flex items-center gap-1 font-mono text-[11px] text-theme-text-dim transition-colors hover:text-theme-text-muted"
                >
                  <ArrowUp className="h-3 w-3" />
                  <span>Top</span>
                </a>
              )}
            </div>
          </div>
          <p className="text-xs text-theme-text-dim">
            Background: an interactive aperiodic{" "}
            <a
              href="https://en.wikipedia.org/wiki/Einstein_problem"
              target="_blank"
              rel="noopener noreferrer"
              className="text-theme-accent-muted hover:text-theme-accent transition-colors"
            >
              Einstein tiling
            </a>{" "}
            — move your cursor or click anywhere.
          </p>
        </footer>
      </div>
    </div>
  );
}
