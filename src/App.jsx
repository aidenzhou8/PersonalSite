import React, { useState, useEffect, useLayoutEffect, useCallback, useRef } from "react";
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
  email: "aiden.zhou@yale.edu",
  links: [
    { label: "GitHub", href: "https://github.com/aidenzhou8", icon: Github },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/aidenzhou/", icon: Linkedin },
    { label: "Resume", href: "/resume.pdf", icon: FileText },
    { label: "Email", href: "mailto:aiden.zhou@yale.edu", icon: Mail },
  ],
};

const experience = [
  {
    org: "Cohere",
    role: "Member of Technical Staff",
    period: "Present",
    href: "https://cohere.com/",
    summary: "Working on post-training and RL infrastructure.",
  },
  {
    org: "Cohere",
    role: "Machine Learning Intern",
    period: "Summer 2026",
    href: "https://cohere.com/",
    summary:
      "Sovereign AI team — contributed to data infrastructure and foundational model post-training for the public sector.",
  },
  {
    org: "Yale / Math Department",
    role: "Teaching Assistant",
    period: "Aug 2025 – Present",
    location: "New Haven, CT",
    summary:
      "Lead office hours, workshops, and 1-on-1 tutoring for Calculus I/II and Real Analysis, supporting 100+ students in mastering proofs, core concepts, and computational techniques.",
  },
  {
    org: "Supervised Program for Alignment Research",
    role: "Research Intern",
    period: "Feb – May 2026",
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
          className="text-link"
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
    period: "Jan – Oct 2025",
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
          className="text-link"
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
    period: "May – Aug 2025",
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
    venueTag: "ICML 2026",
    authors: [{ name: "Zhou, A.", me: true }],
    venue: "Workshop on AI for Physics",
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
    venueTag: "ICML 2026",
    authors: [
      { name: "Spagliardi, F.*" },
      { name: "Silva, M.*" },
      { name: "Datta, A.*" },
      { name: "Zhou, A.", me: true },
      { name: "Bonagiri, V." },
      { name: "Cruz, D." },
    ],
    venue: "Workshop on Trustworthy AI for Good",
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
    venueTag: "NeurIPS 2025",
    authors: [
      { name: "Limaye, S.*" },
      { name: "Ramesh, A.*" },
      { name: "Zhou, A.*", me: true },
      { name: "et al." },
    ],
    venue: "Workshop on Mechanistic Interpretability",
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
    outlet: "Article",
    note: "Analyzed 100,000+ student reviews scraped from Yale Menus to rank dining halls and build a searchable directory of ~1,000 dishes.",
    href: "https://yaledailynews.com/articles/data-the-best-and-worst-of-yale-dining",
  },
  {
    title: "Yale Men’s Basketball, by the numbers",
    outlet: "Article",
    note: "Interactive graphics breaking down scoring distribution, efficiency, and the Bulldogs’ run to March Madness.",
    href: "https://yaledailynews.com/articles/data-yale-mens-basketball-by-the-numbers",
  },
  {
    title: "Yale professors donated overwhelmingly to Democrats in 2025",
    outlet: "Article",
    note: "",
    sidenote: "data",
    href: "https://yaledailynews.com/articles/yale-professors-donated-overwhelmingly-to-democrats-in-2025",
  },
  {
    title: "Reading Without Pride: Augustine’s Childlike Conversion",
    outlet: "Essay",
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
  years: "2024 – 2028",
  selectedCoursework:
    "Algorithms · Computational Vision · Deep Learning on Graph Structured Data · Advanced Linear Algebra · Analysis I / II · Discrete Math · Measure Theory",
  directedStudies: "Directed Studies: Literature, Philosophy, Historical and Political Thought",
};

const chessEmbedUrl = "https://www.chess.com/emboard?id=14723929";
const chessProfileUrl = "https://www.chess.com/member/karpovian123/";

const chessBlurb =
  "I have represented Canada at four World Youth Chess Championships, achieving a top age group ranking of 6th in the world. I’m also a USCF National Master, placed 37th in the World Open, and 39th in the North American Open.";

const navItems = [
  ["experience", "Experience"],
  ["papers", "Papers"],
  ["writing", "Writing"],
  ["chess", "Chess"],
];

const ROUTE_ROTATION = {
  home: 0,
  experience: 30,
  papers: 60,
  writing: 90,
  chess: 120,
};

function splitLastWord(text) {
  const idx = text.lastIndexOf(" ");
  if (idx <= 0) return { head: "", tail: text };
  return { head: `${text.slice(0, idx)} `, tail: text.slice(idx + 1) };
}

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
          opacity: inspectMode ? 0 : 1,
          background:
            "radial-gradient(ellipse 56% 88% at 50% 42%, var(--theme-bg-wash) 0%, transparent 100%)",
        }}
      />
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          opacity: inspectMode ? 0.35 : 1,
          background:
            "radial-gradient(ellipse 84% 84% at 50% 50%, transparent 56%, var(--theme-vignette) 100%)",
        }}
      />
    </div>
  );
}

function TopNav({ routeKey, only, theme, toggleTheme, openInspect, scrolled }) {
  const navRef = useRef(null);
  const linkRefs = useRef({});
  const [pill, setPill] = useState({ left: 0, width: 0, visible: false });

  useLayoutEffect(() => {
    const update = () => {
      const navEl = navRef.current;
      const activeEl = only ? linkRefs.current[only] : null;
      if (!navEl || !activeEl) {
        setPill((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }
      setPill({
        left: activeEl.offsetLeft,
        width: activeEl.offsetWidth,
        visible: true,
      });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [only]);

  return (
    <header
      className={`sticky top-0 z-20 border-b transition-[background-color,border-color,backdrop-filter] duration-200 ${
        scrolled
          ? "border-theme-border-subtle bg-theme-hud-bg backdrop-blur-md"
          : "border-transparent bg-transparent"
      }`}
    >
      <div className="mx-auto flex max-w-[42rem] flex-wrap items-center justify-between gap-x-4 gap-y-2.5 px-6 py-3.5 sm:flex-nowrap md:px-8">
        <Link
          to="/"
          className="order-1 group inline-flex items-center gap-2 text-[15px] font-medium tracking-[-0.02em] text-theme-text transition-colors hover:text-theme-accent shrink-0"
        >
          <EinsteinHatMark
            className="h-4 w-4 text-theme-accent transition-transform duration-500 ease-out group-hover:scale-110"
            rotation={ROUTE_ROTATION[routeKey] ?? 0}
          />
          <span>{profile.name}</span>
        </Link>

        <div className="order-2 flex items-center gap-1 sm:order-3 shrink-0">
          <button
            type="button"
            onClick={openInspect}
            className="interactive inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[12px] font-medium text-theme-text-dim transition-colors hover:bg-theme-surface-hover hover:text-theme-text"
            aria-label="Inspect Einstein tiling"
          >
            <EinsteinHatMark className="h-3.5 w-3.5 text-theme-accent" />
            <span className="hidden sm:inline">Tiling</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="interactive -mr-1.5 rounded-full p-2 text-theme-text-dim transition-colors hover:bg-theme-surface-hover hover:text-theme-text"
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <nav
          ref={navRef}
          className="relative order-3 -ml-2.5 flex w-[calc(100%+0.625rem)] items-center gap-0.5 text-[13.5px] sm:order-2 sm:ml-auto sm:mr-2 sm:w-auto"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 rounded-full bg-theme-surface transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transform: `translateX(${pill.left}px)`,
              width: `${pill.width}px`,
              opacity: pill.visible ? 1 : 0,
            }}
          />
          {navItems.map(([href, label]) => (
            <NavLink
              key={href}
              to={`/${href}`}
              ref={(el) => {
                linkRefs.current[href] = el;
              }}
              className={({ isActive }) =>
                `interactive relative z-10 rounded-full px-3 py-1.5 transition-colors duration-200 hover:text-theme-text ${
                  isActive ? "text-theme-text font-medium" : "text-theme-text-dim hover:bg-theme-surface-hover"
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}

function SectionHeading({ children }) {
  return (
    <h2 className="mb-3 text-[13px] font-medium text-theme-text-dim">
      {children}
    </h2>
  );
}

function PaperEntry({ title, href, venueTag, authors, venue, venueHref, bibtex }) {
  const [copied, setCopied] = useState(false);
  const { head, tail } = splitLastWord(title);

  const copyBibtex = () => {
    if (!bibtex || !navigator.clipboard) return;
    navigator.clipboard.writeText(bibtex).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <article className="-mx-3.5 rounded-xl px-3.5 py-4 transition-colors duration-200 hover:bg-theme-surface-hover">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-md bg-theme-surface px-2 py-0.5 font-mono text-[11px] font-medium text-theme-text-muted">
            {venueTag}
          </span>
          <a
            href={venueHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[12.5px] text-theme-text-dim transition-colors hover:text-theme-accent"
          >
            {venue}
          </a>
        </div>
        <div className="flex items-center gap-3 font-mono text-[11.5px]">
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="interactive inline-flex items-center gap-0.5 text-theme-text-dim transition-colors hover:text-theme-accent"
          >
            <span>PDF</span>
            <ArrowUpRight className="h-3 w-3 opacity-70" />
          </a>
          {bibtex ? (
            <button
              type="button"
              onClick={copyBibtex}
              className="interactive inline-flex items-center gap-1 text-theme-text-dim transition-colors hover:text-theme-accent"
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

      <h3 className="mt-2.5 text-[16.5px] font-medium leading-snug tracking-[-0.015em] text-theme-text">
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="interactive group transition-colors hover:text-theme-accent"
        >
          {head}
          <span className="whitespace-nowrap">
            {tail}
            <ArrowUpRight className="ml-1 inline-block h-4 w-4 -translate-y-0.5 opacity-45 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-1 group-hover:opacity-100" />
          </span>
        </a>
      </h3>

      <p className="mt-1.5 text-[13.5px] leading-relaxed text-theme-text-dim">
        {authors.map((author, i) => (
          <span key={`${author.name}-${i}`}>
            {i > 0 ? ", " : null}
            {author.me ? (
              <span className="font-medium text-theme-text-muted">{author.name}</span>
            ) : (
              author.name
            )}
          </span>
        ))}
      </p>
    </article>
  );
}

function ChessGameEmbed({ url }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="mt-8 overflow-hidden rounded-xl border border-theme-border-subtle transition-colors hover:border-theme-hud-border">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="interactive w-full flex items-center justify-between gap-2 px-4 py-3.5 text-left text-[14px] font-medium text-theme-text-muted hover:text-theme-text transition-colors"
      >
        <span>One of my favorite games</span>
        <ChevronDown
          className={`h-4 w-4 text-theme-text-dim transition-transform duration-200 shrink-0 ${
            expanded ? "rotate-180" : ""
          }`}
        />
      </button>
      {expanded && (
        <div className="border-t border-theme-border-subtle bg-theme-bg-alt/60">
          <iframe
            src={url}
            title="Chess game"
            className="w-full aspect-[4/3] max-h-[480px]"
            allowFullScreen
          />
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
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-theme-text-muted">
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
            >
              −
            </button>
            <button
              type="button"
              onClick={() => onZoom("reset")}
              className="interactive rounded-full px-2 py-1 font-mono text-[11px] tabular-nums text-theme-text-dim transition-colors hover:text-theme-accent"
              aria-label="Reset zoom and position"
            >
              {viewInfo.zoomPct}%
            </button>
            <button
              type="button"
              onClick={() => onZoom("in")}
              className="interactive rounded-full px-2 py-1 font-mono text-[12px] text-theme-text-dim transition-colors hover:text-theme-accent"
              aria-label="Zoom in"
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
  const show = (id) => Boolean(only && only === id);
  const pageLabel = navItems.find(([id]) => id === only)?.[1];

  const [scrolled, setScrolled] = useState(false);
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
      setScrolled(window.scrollY > 12);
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

  const openInspect = () => setInspectMode(true);
  const closeInspect = () => setInspectMode(false);

  const allWriting = [
    ...journalism.map((piece) => ({ ...piece, kind: piece.outlet })),
    ...poetry.map((piece) => ({ ...piece, kind: "Poem" })),
  ];

  return (
    <div
      className={`min-h-screen bg-theme-bg font-sans text-theme-text antialiased transition-colors duration-300 ${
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
        className={`relative flex min-h-screen flex-col transition-all duration-300 ${
          inspectMode ? "pointer-events-none invisible scale-[0.99] opacity-0" : "opacity-100"
        }`}
        aria-hidden={inspectMode || undefined}
        inert={inspectMode ? "" : undefined}
      >
        <div className="h-4 md:h-6 shrink-0" aria-hidden="true" />
        <TopNav
          routeKey={routeKey}
          only={only}
          theme={theme}
          toggleTheme={toggleTheme}
          openInspect={openInspect}
          scrolled={scrolled}
        />

        <div className="mx-auto flex w-full max-w-[42rem] flex-1 flex-col px-6 pb-12 md:px-8 md:pb-16">
          <div key={pathname} className={`animate-page-enter flex-1 ${only ? "" : "flex flex-col justify-center"}`}>
          <div className={only ? "pt-12 pb-8 md:pt-16 md:pb-10" : "py-16 md:py-24"}>
            {only ? (
              <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.03em] text-theme-text md:text-[36px]">
                {pageLabel}
              </h1>
            ) : (
              <>
                <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.03em] text-theme-text md:text-[38px]">
                  Hi, I’m Aiden.
                </h1>
                <div className="mt-4 space-y-3.5 text-[15.5px] leading-[1.72] text-theme-text-muted">
                  <p>
                    I study CS and Math at Yale. Right now, I’m on leave at{" "}
                    <a
                      href="https://cohere.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-link"
                    >
                      Cohere
                    </a>{" "}
                    as a Member of Technical Staff, working on post-training and RL infrastructure. Alongside core research and engineering, my team focuses on making AI that supports the public interest of Canada.
                  </p>
                  <p>
                    More broadly, I’m interested in pure math and theoretical approaches to machine learning, along with AI safety and computational neuroscience. In my free time, I run, write, and play chess.
                  </p>
                </div>
                <div className="mt-6 flex flex-wrap items-center gap-2">
                  {profile.links.map(({ label, href, icon: Icon }) => (
                    <a
                      key={label}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="interactive group inline-flex items-center gap-1.5 rounded-full border border-theme-border-subtle bg-theme-bg/60 px-3 py-1.5 text-[13px] font-medium text-theme-text-muted backdrop-blur-sm transition-colors duration-150 hover:border-theme-hud-border hover:bg-theme-surface hover:text-theme-text"
                    >
                      <Icon className="h-3.5 w-3.5 text-theme-text-dim transition-colors group-hover:text-theme-accent" />
                      <span>{label}</span>
                    </a>
                  ))}
                </div>
              </>
            )}
          </div>

          {only ? (
            <main className="space-y-12 pb-20">
              {unknown ? <Navigate to="/" replace /> : null}

              {show("experience") && (
                <>
                  <section id="experience" className="border-t border-theme-border-subtle pt-6 space-y-2">
                    {experience.map((item) => {
                      const linked = item.href && item.href !== "#";
                      const { head, tail } = splitLastWord(item.role);
                      return (
                        <article
                          key={`${item.org}-${item.role}`}
                          className="-mx-3.5 rounded-xl px-3.5 py-4 transition-colors duration-150 hover:bg-theme-surface-hover"
                        >
                          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              {linked ? (
                                <a
                                  href={item.href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="interactive group text-[16px] font-medium tracking-[-0.01em] text-theme-text transition-colors hover:text-theme-accent"
                                >
                                  {head}
                                  <span className="whitespace-nowrap">
                                    {tail}
                                    <ArrowUpRight className="ml-1 inline-block h-3.5 w-3.5 -translate-y-0.5 opacity-45 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-1 group-hover:opacity-100" />
                                  </span>
                                </a>
                              ) : (
                                <h3 className="text-[16px] font-medium tracking-[-0.01em] text-theme-text">
                                  {item.role}
                                </h3>
                              )}
                              <span className="text-[14px] text-theme-text-dim">· {item.org}</span>
                            </div>
                            <span className="font-mono text-[11.5px] text-theme-text-dim whitespace-nowrap shrink-0">
                              {item.period}
                            </span>
                          </div>
                          <p className="mt-2 text-[14.5px] leading-[1.68] text-theme-text-muted">
                            {item.summaryContent ?? item.summary}
                          </p>
                        </article>
                      );
                    })}
                  </section>

                  <section id="education" className="border-t border-theme-border-subtle pt-8">
                    <SectionHeading>Education</SectionHeading>
                    <div className="space-y-4">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                        <div>
                          <h3 className="text-[16px] font-medium tracking-[-0.01em] text-theme-text">
                            {education.institution}
                          </h3>
                          <p className="mt-1 text-[14.5px] text-theme-text-muted">
                            {education.degree}
                          </p>
                        </div>
                        <span className="font-mono text-[11.5px] text-theme-text-dim whitespace-nowrap shrink-0">
                          {education.years}
                        </span>
                      </div>
                      <div className="space-y-1.5 text-[14px] leading-[1.68] text-theme-text-muted">
                        <p>
                          <span className="text-theme-text-dim">Coursework: </span>
                          {education.selectedCoursework}
                        </p>
                        <p className="text-theme-text-dim">{education.directedStudies}</p>
                      </div>
                    </div>
                  </section>
                </>
              )}

            {show("papers") && (
              <section id="papers" className="border-t border-theme-border-subtle pt-6 space-y-2">
                {papers.map((paper) => (
                  <PaperEntry key={paper.title} {...paper} />
                ))}
              </section>
            )}

            {show("writing") && (
              <section id="writing" className="border-t border-theme-border-subtle pt-8 space-y-8">
                <div className="space-y-4 text-[15px] leading-[1.72] text-theme-text-muted">
                  <p>
                    I was a student journalist on the managing boards of two Yale publications. As Data Editor on the{" "}
                    <a
                      href="https://yaledailynews.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-link"
                    >
                      Yale Daily News
                    </a>
                    , I pitched data-driven stories and built interactive tools and graphics for the newsroom. I was also Features Editor and Senior Staff Writer at the{" "}
                    <a
                      href="https://www.yalescientific.org"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-link"
                    >
                      Yale Scientific Magazine
                    </a>
                    .
                  </p>
                  <p>
                    Beyond that, my poetry and essays have been selected for awards, including the Comet anthology and Yale’s Poorvu Center Writing Contest. Below is a selection of my favorite reporting and creative work.
                  </p>
                </div>

                <div className="space-y-1 border-t border-theme-border-subtle pt-6">
                  {allWriting.map((piece) => {
                    const { head, tail } = splitLastWord(piece.title);
                    return (
                      <a
                        key={piece.title + piece.kind}
                        href={piece.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="interactive group -mx-3.5 block rounded-xl px-3.5 py-3.5 transition-colors duration-150 hover:bg-theme-surface-hover"
                      >
                        <div className="flex items-baseline justify-between gap-4">
                          <span className="text-[15.5px] font-medium leading-snug tracking-[-0.01em] text-theme-text transition-colors group-hover:text-theme-accent">
                            {head}
                            <span className="whitespace-nowrap">
                              {tail}
                              <ArrowUpRight className="ml-1 inline-block h-3.5 w-3.5 -translate-y-0.5 opacity-45 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-1 group-hover:opacity-100" />
                            </span>
                            {piece.sidenote ? (
                              <span className="ml-2 font-mono text-[11px] font-normal text-theme-text-dim">
                                ({piece.sidenote})
                              </span>
                            ) : null}
                          </span>
                          <span className="font-mono text-[11.5px] text-theme-text-dim shrink-0">
                            {piece.kind}
                          </span>
                        </div>
                        {piece.note ? (
                          <p className="mt-1.5 text-[13.5px] leading-relaxed text-theme-text-dim">
                            {piece.note}
                          </p>
                        ) : null}
                      </a>
                    );
                  })}
                </div>
              </section>
            )}

              {show("chess") && (
                <section id="chess" className="border-t border-theme-border-subtle pt-8">
                  <div className="space-y-4 text-[15px] leading-[1.72] text-theme-text-muted">
                    <p>{chessBlurb}</p>
                    <p>
                      I try to stay active on{" "}
                      <a
                        href={chessProfileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-link"
                      >
                        chess.com
                      </a>{" "}
                      — send me a friend request!
                    </p>
                  </div>
                  <ChessGameEmbed url={chessEmbedUrl} />
                </section>
              )}
            </main>
          ) : null}
        </div>

          <footer className="mt-auto border-t border-theme-border-subtle pt-6">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[12.5px] text-theme-text-dim">
              <p>© {new Date().getFullYear()} {profile.name}</p>
              <div className="flex items-center gap-4">
                <p>
                  Background:{" "}
                  <a
                    href="https://en.wikipedia.org/wiki/Einstein_problem"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-link"
                  >
                    Einstein aperiodic tiling
                  </a>
                  .
                </p>
                {showBackToTop && (
                  <a
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="interactive inline-flex items-center gap-1 transition-colors hover:text-theme-text"
                  >
                    <ArrowUp className="h-3 w-3" />
                    <span>Top</span>
                  </a>
                )}
              </div>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
