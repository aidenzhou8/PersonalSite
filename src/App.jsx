import React, { Suspense, lazy, useState, useEffect, useLayoutEffect, useCallback, useRef } from "react";
import { flushSync } from "react-dom";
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
  RotateCcw,
  Flag,
} from "lucide-react";
import { EinsteinTiling, EinsteinHatMark } from "./EinsteinTiling";
import { SWEEPER_PRESETS } from "./aperiodicSweeper";
import { publishedPosts, getPostBySlug } from "./posts";

const PostView = lazy(() => import("./PostView"));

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
    period: "May 2026 – Present",
    href: "https://cohere.com/",
    roles: [
      {
        role: "Member of Technical Staff",
        period: "Jul 2026 – Present",
        current: true,
        summary: "Working on post-training and RL infrastructure.",
      },
      {
        role: "Machine Learning Intern",
        period: "May 2026 – Jun 2026",
        summary:
          "Sovereign AI team — contributed to data infrastructure and foundational model post-training for the public sector.",
      },
    ],
  },
  {
    org: "Yale University",
    period: "Jan 2025 – May 2026",
    location: "New Haven, CT",
    roles: [
      {
        role: "Teaching Assistant",
        unit: "Math Department",
        period: "Aug 2025 – May 2026",
        summary:
          "Led office hours, workshops, and 1-on-1 tutoring for Calculus I/II and Real Analysis, supporting 100+ students in mastering proofs, core concepts, and computational techniques.",
      },
      {
        role: "Research Intern",
        unit: "Wu Tsai Institute",
        period: "Jan 2025 – Oct 2025",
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
    ],
  },
  {
    org: "Supervised Program for Alignment Research",
    role: "Research Intern",
    period: "Feb 2026 – May 2026",
    location: "Remote",
    href: "/efficient-safety-benchmark.pdf",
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
        to safety evaluations, reducing cost whilst preserving true model rankings.{" "}
        <a
          href="/efficient-safety-benchmark.pdf"
          target="_blank"
          rel="noopener noreferrer"
          className="text-link"
        >
          Paper
        </a>{" "}
        accepted at AI4GOOD @ ICML 2026. Mentored by Diogo Cruz and Vamshi Bonagiri.
      </>
    ),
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

function EclipseIcon({ className = "h-4 w-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5a8.5 8.5 0 0 0 0 17 6.2 6.2 0 0 1 0-17Z" fill="currentColor" fillOpacity="0.28" stroke="none" />
      <circle cx="13.5" cy="12" r="5.5" />
    </svg>
  );
}

const SECRET_THEMES = {
  chalkboard: "Chalkboard",
  cobalt: "Cobalt Blueprint",
  risograph: "Risograph Paper",
  eclipse: "Total Eclipse",
};
const SECRET_THEME_ORDER = Object.keys(SECRET_THEMES);

function isSecretTheme(t) {
  return Object.prototype.hasOwnProperty.call(SECRET_THEMES, t);
}

function ThemeToggleIcon({ theme, className = "h-4 w-4" }) {
  if (isSecretTheme(theme)) return <EclipseIcon className={`${className} text-theme-accent`} />;
  if (theme === "dark") return <Sun className={className} />;
  return <Moon className={className} />;
}

function ThemeToggleButton({ theme, onToggle, onHoldSecret, className = "", iconClassName = "h-4 w-4" }) {
  const [holding, setHolding] = useState(false);
  const timerRef = useRef(null);
  const firedHoldRef = useRef(false);

  const cancelHold = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setHolding(false);
  }, []);

  useEffect(() => cancelHold, [cancelHold]);

  const handlePointerDown = (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    firedHoldRef.current = false;
    setHolding(true);
    const btn = e.currentTarget;
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      firedHoldRef.current = true;
      setHolding(false);
      onHoldSecret?.(btn);
    }, 650);
  };

  const handleClick = (e) => {
    if (firedHoldRef.current) {
      firedHoldRef.current = false;
      return;
    }
    onToggle?.(e);
  };

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onContextMenu={(e) => e.preventDefault()}
      onClick={handleClick}
      className={`interactive relative select-none touch-none ${className}`}
      aria-label={
        isSecretTheme(theme)
          ? `Exit ${SECRET_THEMES[theme]} mode`
          : theme === "dark"
            ? "Switch to light mode"
            : "Switch to dark mode"
      }
    >
      {holding ? (
        <svg
          viewBox="0 0 36 36"
          className="pointer-events-none absolute inset-0 h-full w-full -rotate-90 text-theme-accent"
          aria-hidden="true"
        >
          <circle
            cx="18"
            cy="18"
            r="15.9"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            pathLength="100"
            className="theme-hold-ring"
          />
        </svg>
      ) : null}
      <ThemeToggleIcon theme={theme} className={iconClassName} />
    </button>
  );
}

function BackgroundArt({
  theme,
  routeKey,
  inspectMode,
  colorMode,
  morph,
  showSupertiles,
  labUnlocked,
  secretSeed,
  sweeperActive,
  sweeperConfig,
  flagMode,
  zoomAction,
  themePulse,
  onTileHover,
  onStatsChange,
  onViewChange,
  onSecretPulse,
  onLabUnlock,
  onSweeperChange,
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
        morph={morph}
        showSupertiles={showSupertiles}
        labUnlocked={labUnlocked}
        secretSeed={secretSeed}
        sweeperActive={sweeperActive}
        sweeperConfig={sweeperConfig}
        flagMode={flagMode}
        zoomAction={zoomAction}
        themePulse={themePulse}
        onTileHover={onTileHover}
        onStatsChange={onStatsChange}
        onViewChange={onViewChange}
        onSecretPulse={onSecretPulse}
        onLabUnlock={onLabUnlock}
        onSweeperChange={onSweeperChange}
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

function TopNav({ routeKey, only, theme, toggleTheme, triggerSecretTheme, openInspect, scrolled }) {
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
          <ThemeToggleButton
            theme={theme}
            onToggle={toggleTheme}
            onHoldSecret={triggerSecretTheme}
            className="-mr-1.5 rounded-full p-2 text-theme-text-dim transition-colors hover:bg-theme-surface-hover hover:text-theme-text"
            iconClassName="h-4 w-4"
          />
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
    <article className="py-4">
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

const HAT_MORPH = 1 / 3;

const MORPH_PRESETS = [
  { id: "chevron", label: "Chevron", t: 0, formula: "Tile(0, 1)" },
  { id: "hat", label: "Hat", t: HAT_MORPH, formula: "Tile(1, √3)" },
  { id: "equilateral", label: "1,1", t: 0.5, formula: "Tile(1, 1)" },
  { id: "turtle", label: "Turtle", t: 2 / 3, formula: "Tile(√3, 1)" },
  { id: "comet", label: "Comet", t: 1, formula: "Tile(1, 0)" },
];

function describeMorph(t) {
  for (const p of MORPH_PRESETS) {
    if (Math.abs(t - p.t) < 0.012) {
      return `${p.label === "1,1" ? "Equilateral" : p.label} · ${p.formula}`;
    }
  }
  const theta = t * (Math.PI / 2);
  const a = (2 * Math.sin(theta)).toFixed(2);
  const b = (2 * Math.cos(theta)).toFixed(2);
  return `Tile(${a}, ${b})`;
}

const SONAR_META = {
  cold: { label: "cold · try elsewhere", dot: "bg-zinc-400" },
  warmer: { label: "warmer", dot: "bg-blue-400" },
  warm: { label: "warm · getting close", dot: "bg-sky-400" },
  burning: { label: "burning · right nearby", dot: "bg-amber-400" },
};

function formatTimer(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function TilingHud({
  theme,
  toggleTheme,
  triggerSecretTheme,
  colorMode,
  setColorMode,
  morph,
  setMorph,
  showSupertiles,
  setShowSupertiles,
  labUnlocked,
  justUnlocked,
  sonarHint,
  sweeperActive,
  sweeperConfig,
  sweeperState,
  sweeperElapsed,
  sweeperBest,
  flagMode,
  setFlagMode,
  onStartSweeper,
  onExitSweeper,
  onNewSweeperBoard,
  onChangeSweeperPreset,
  onRelock,
  hoveredTile,
  stats,
  viewInfo,
  onZoom,
  onClose,
}) {
  const ratio = stats.total ? ((stats.reflectedCount / stats.total) * 100).toFixed(1) : "0.0";
  const morphLabel = describeMorph(morph);
  const sonarInfo = sonarHint ? SONAR_META[sonarHint.tier] : null;
  const minesLeft = sweeperState ? sweeperState.mineTotal - sweeperState.flagCount : 0;
  const presetBest = sweeperState ? sweeperBest[sweeperState.presetId] : null;

  return (
    <>
      <div
        data-tiling-hud
        className="fixed top-6 left-6 right-6 z-30 flex items-start justify-between gap-4 pointer-events-none md:top-8 md:left-8 md:right-8"
      >
        <div className="pointer-events-auto space-y-0.5 rounded-2xl border border-theme-hud-border bg-theme-hud-bg px-3.5 py-2 backdrop-blur-md shadow-sm max-w-[calc(100vw-11rem)]">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-theme-text-muted">
            {sweeperActive ? (
              <>
                Aperiodic Sweeper
                {sweeperState ? (
                  <span className="ml-2 text-theme-accent">· {sweeperState.tileCount} tiles</span>
                ) : null}
              </>
            ) : (
              <>
                Einstein Aperiodic Monotile
                {labUnlocked && <span className="ml-2 text-theme-accent">· X-Ray Lab</span>}
              </>
            )}
          </p>
          <p className="font-mono text-[11px] text-theme-text-dim truncate">
            {sweeperActive && sweeperState ? (
              sweeperState.status === "won" ? (
                <span className="text-theme-accent">
                  Cleared in {formatTimer(sweeperElapsed)}
                  {presetBest != null ? ` · best ${formatTimer(presetBest)}` : ""}
                  <span className="hidden sm:inline"> · press N for a fresh aperiodic patch</span>
                </span>
              ) : sweeperState.status === "lost" ? (
                <span className="text-rose-500 dark:text-rose-400">
                  Hit a mine · {sweeperState.revealedCount}/{sweeperState.safeTotal} cleared
                  <span className="hidden sm:inline"> · press N to try a new patch</span>
                </span>
              ) : (
                <>
                  <span className="text-theme-text-muted tabular-nums">
                    {minesLeft} {minesLeft === 1 ? "mine" : "mines"} · {formatTimer(sweeperElapsed)}
                  </span>
                  <span className="hidden sm:inline">
                    {" "}
                    · right-click or F to flag · click number to chord
                  </span>
                </>
              )
            ) : justUnlocked ? (
              <span className="text-theme-accent">
                Found the hidden reflected hat — X-Ray Lab &amp; Tile(a, b) continuum unlocked.
              </span>
            ) : !labUnlocked && sonarInfo ? (
              <span className="inline-flex items-center gap-2">
                <span className={`inline-block h-1.5 w-1.5 rounded-full ${sonarInfo.dot}`} />
                <span className="text-theme-text-muted">{sonarInfo.label}</span>
                <span>· click tiles to search</span>
              </span>
            ) : hoveredTile ? (
              labUnlocked ? (
                `Tile #${String(hoveredTile.id + 1).padStart(4, "0")} · ${hoveredTile.metatile}-metatile · L1 ${
                  hoveredTile.supertile
                }-supertile · ${hoveredTile.reflected ? "reflected" : "standard"}`
              ) : (
                `Hat #${String(hoveredTile.id + 1).padStart(4, "0")} · ${hoveredTile.metatile}-metatile · ${
                  hoveredTile.reflected ? "reflected" : "standard"
                }`
              )
            ) : labUnlocked ? (
              <>
                {viewInfo.visibleCount} tiles · {morphLabel} · {ratio}% reflected (1/φ⁴)
              </>
            ) : (
              <>
                {viewInfo.visibleCount} hats in view · {ratio}% reflected
                <span className="hidden sm:inline"> · drag to pan · scroll to zoom · click tiles to search</span>
              </>
            )}
          </p>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          {sweeperActive && (
            <button
              type="button"
              onClick={onExitSweeper}
              className="interactive inline-flex items-center gap-1.5 rounded-full border border-theme-hud-border bg-theme-hud-bg px-3 py-1.5 font-mono text-[11px] text-theme-text-muted backdrop-blur-md transition-colors hover:text-theme-accent"
            >
              Lab
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="interactive inline-flex items-center gap-1.5 rounded-full border border-theme-hud-border bg-theme-hud-bg px-3 py-1.5 font-mono text-[11px] text-theme-text-muted backdrop-blur-md transition-colors hover:text-theme-accent"
            aria-label="Exit tiling explorer"
          >
            <span>Esc</span>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {sweeperActive && sweeperState?.status === "won" && (
        <div
          data-tiling-hud
          className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center px-6"
        >
          <div className="animate-void-reveal pointer-events-auto flex flex-col items-center gap-3 text-center">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-theme-text-dim">
              Aperiodic plane dissolved
            </p>
            <p className="text-[22px] font-medium tracking-[-0.02em] text-theme-text tabular-nums">
              Cleared in {formatTimer(sweeperElapsed)}
            </p>
            <button
              type="button"
              onClick={onNewSweeperBoard}
              className="interactive mt-1 inline-flex items-center gap-1.5 rounded-full border border-theme-hud-border bg-theme-hud-bg px-4 py-1.5 font-mono text-[11.5px] text-theme-text-muted backdrop-blur-md transition-colors hover:border-theme-accent hover:text-theme-accent"
            >
              Reassemble
            </button>
          </div>
        </div>
      )}

      <div
        data-tiling-hud
        className="fixed bottom-6 left-1/2 z-30 -translate-x-1/2 px-3 max-w-[calc(100vw-1.5rem)] flex flex-col items-center gap-2 md:bottom-8"
      >
        {labUnlocked && (
          <div className="flex flex-wrap items-center justify-center gap-2.5 rounded-full border border-theme-hud-border bg-theme-hud-bg px-3.5 py-1.5 backdrop-blur-md shadow-sm">
            <div className="flex items-center gap-0.5 shrink-0" role="group" aria-label="Tile shape presets">
              {MORPH_PRESETS.map((preset) => {
                const active = Math.abs(morph - preset.t) < 0.012;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setMorph(preset.t)}
                    className={`interactive rounded-full px-2 py-0.5 font-mono text-[10.5px] transition-colors ${
                      active
                        ? "bg-theme-surface text-theme-accent font-medium"
                        : "text-theme-text-dim hover:text-theme-text"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.002"
              value={morph}
              onChange={(e) => setMorph(parseFloat(e.target.value))}
              aria-label="Morph tiling from Chevron through Hat and Turtle to Comet"
              className="morph-slider w-28 sm:w-36 shrink-0"
            />
          </div>
        )}

        <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto whitespace-nowrap rounded-full border border-theme-hud-border bg-theme-hud-bg px-2.5 py-1.5 backdrop-blur-md shadow-sm">
          {labUnlocked && sweeperActive ? (
            <>
              <div className="flex items-center gap-0.5 shrink-0" role="group" aria-label="Board size">
                {SWEEPER_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onChangeSweeperPreset(p.id)}
                    className={`interactive rounded-full px-2.5 py-1 font-mono text-[11px] transition-colors ${
                      sweeperConfig.presetId === p.id
                        ? "bg-theme-surface text-theme-accent font-medium"
                        : "text-theme-text-dim hover:text-theme-text"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <span className="h-3.5 w-px bg-theme-border-subtle shrink-0" aria-hidden="true" />

              <button
                type="button"
                onClick={() => setFlagMode((v) => !v)}
                aria-pressed={flagMode}
                className={`interactive inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[11px] transition-colors shrink-0 ${
                  flagMode
                    ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 font-medium"
                    : "text-theme-text-dim hover:text-theme-text"
                }`}
              >
                <Flag className="h-3 w-3" />
                <span>Flag</span>
              </button>

              <button
                type="button"
                onClick={onNewSweeperBoard}
                className="interactive rounded-full px-2.5 py-1 font-mono text-[11px] text-theme-text-dim transition-colors hover:text-theme-accent shrink-0"
              >
                New
              </button>

              <span className="h-3.5 w-px bg-theme-border-subtle shrink-0" aria-hidden="true" />
            </>
          ) : labUnlocked ? (
            <>
              <div className="flex items-center gap-0.5 shrink-0" role="group" aria-label="Color mode">
                {[
                  ["minimal", "Minimal"],
                  ["metatiles", "H·T·P·F"],
                  ["chirality", "Reflected"],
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

              <button
                type="button"
                onClick={() => setShowSupertiles((v) => !v)}
                aria-pressed={showSupertiles}
                className={`interactive rounded-full px-2.5 py-1 font-mono text-[11px] transition-colors shrink-0 ${
                  showSupertiles
                    ? "bg-theme-surface text-theme-accent font-medium"
                    : "text-theme-text-dim hover:text-theme-text"
                }`}
              >
                Supertiles
              </button>

              <button
                type="button"
                onClick={onStartSweeper}
                className="interactive rounded-full px-2.5 py-1 font-mono text-[11px] text-theme-text-dim transition-colors hover:bg-theme-surface hover:text-theme-accent shrink-0"
              >
                Sweeper
              </button>

              <span className="h-3.5 w-px bg-theme-border-subtle shrink-0" aria-hidden="true" />
            </>
          ) : null}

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

          <ThemeToggleButton
            theme={theme}
            onToggle={toggleTheme}
            onHoldSecret={triggerSecretTheme}
            className="rounded-full p-1.5 text-theme-text-dim transition-colors hover:text-theme-accent shrink-0"
            iconClassName="h-3.5 w-3.5"
          />

          {labUnlocked && !sweeperActive && (
            <button
              type="button"
              onClick={onRelock}
              className="interactive rounded-full p-1.5 text-theme-text-dim transition-colors hover:text-theme-accent shrink-0"
              aria-label="Hide lab and pick a new hidden tile"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </>
  );
}

const THEME_KEY = "personal-site-theme";
const LAB_KEY = "personal-site-tiling-lab";
const SWEEPER_BEST_KEY = "personal-site-sweeper-best";

export default function App() {
  const { pathname } = useLocation();
  const pageIds = navItems.map(([id]) => id);
  const segments = pathname.replace(/^\/|\/$/g, "").split("/").filter(Boolean);
  const only = segments[0] || null;
  const postSlug = only === "writing" && segments.length === 2 ? segments[1] : null;
  const activePost = postSlug ? getPostBySlug(postSlug) : null;
  const unknown = Boolean(
    (only && !pageIds.includes(only)) ||
      (segments.length > 1 && !postSlug)
  );
  const routeKey = only && pageIds.includes(only) ? only : "home";
  const show = (id) => Boolean(only && only === id && !postSlug);
  const pageLabel = navItems.find(([id]) => id === only)?.[1];

  const [scrolled, setScrolled] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [inspectMode, setInspectMode] = useState(false);
  const [colorMode, setColorMode] = useState("metatiles");
  const [morph, setMorph] = useState(HAT_MORPH);
  const [showSupertiles, setShowSupertiles] = useState(false);
  const [labUnlocked, setLabUnlocked] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem(LAB_KEY) === "1";
    }
    return false;
  });
  const [secretSeed, setSecretSeed] = useState(() => Math.floor(Math.random() * 1000));
  const [sonarHint, setSonarHint] = useState(null);
  const [justUnlocked, setJustUnlocked] = useState(false);
  const [sweeperActive, setSweeperActive] = useState(false);
  const [sweeperConfig, setSweeperConfig] = useState({ presetId: "standard", seed: 0 });
  const [flagMode, setFlagMode] = useState(false);
  const [sweeperState, setSweeperState] = useState(null);
  const [sweeperElapsed, setSweeperElapsed] = useState(0);
  const [sweeperBest, setSweeperBest] = useState(() => {
    if (typeof window !== "undefined") {
      try {
        return JSON.parse(localStorage.getItem(SWEEPER_BEST_KEY) || "{}");
      } catch {
        return {};
      }
    }
    return {};
  });
  const [zoomAction, setZoomAction] = useState(null);
  const [themePulse, setThemePulse] = useState(null);
  const [blueprintNotice, setBlueprintNotice] = useState(false);
  const [hoveredTile, setHoveredTile] = useState(null);
  const [tilingStats, setTilingStats] = useState({ total: 0, reflectedCount: 0 });
  const [viewInfo, setViewInfo] = useState({ visibleCount: 0, zoomPct: 100 });
  const unlockTimerRef = useRef(null);
  const sonarTimerRef = useRef(null);
  const blueprintTimerRef = useRef(null);
  const activeTransitionRef = useRef(null);

  const [theme, setTheme] = useState(() => {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("theme");
      if (q && (q === "light" || q === "dark" || isSecretTheme(q))) return q;
      const saved = localStorage.getItem(THEME_KEY) || "light";
      return saved === "blueprint" ? "cobalt" : saved;
    }
    return "light";
  });
  const themeRef = useRef(theme);
  themeRef.current = theme;

  const { search } = useLocation();
  useEffect(() => {
    const q = new URLSearchParams(search).get("theme");
    if (q && (q === "light" || q === "dark" || isSecretTheme(q))) {
      document.documentElement.dataset.theme = q;
      themeRef.current = q;
      setTheme(q);
    }
  }, [search]);

  const transitionToTheme = useCallback((next, originEl, isBlueprint = false) => {
    themeRef.current = next;

    const rect = originEl?.getBoundingClientRect?.();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 40;
    const y = rect ? rect.top + rect.height / 2 : 32;

    const commitTheme = () => {
      document.documentElement.dataset.theme = next;
      setTheme(next);
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        // ignore storage failures
      }
    };

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (typeof document.startViewTransition === "function" && !reducedMotion) {
      try {
        activeTransitionRef.current?.skipTransition?.();
      } catch {
        // ignore if already finished
      }
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );
      const transition = document.startViewTransition(() => {
        flushSync(commitTheme);
      });
      activeTransitionRef.current = transition;
      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: isBlueprint ? 560 : 420,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              pseudoElement: "::view-transition-new(root)",
            }
          );
        })
        .catch(() => {});
      transition.finished
        .finally(() => {
          if (activeTransitionRef.current === transition) {
            activeTransitionRef.current = null;
          }
        })
        .catch(() => {});
    } else {
      commitTheme();
    }

    setThemePulse((prev) => ({
      id: (prev?.id || 0) + 1,
      x,
      y,
      isBlueprint,
      targetTheme: next,
    }));

    if (isBlueprint) {
      setBlueprintNotice(true);
      if (blueprintTimerRef.current) clearTimeout(blueprintTimerRef.current);
      blueprintTimerRef.current = setTimeout(() => setBlueprintNotice(false), 3800);
    } else {
      setBlueprintNotice(false);
    }
  }, []);

  const toggleTheme = useCallback(
    (e) => {
      const current = themeRef.current;
      const next = isSecretTheme(current) ? "light" : current === "dark" ? "light" : "dark";
      transitionToTheme(next, e?.currentTarget, false);
    },
    [transitionToTheme]
  );

  const triggerSecretTheme = useCallback(
    (originEl) => {
      const current = themeRef.current;
      const idx = SECRET_THEME_ORDER.indexOf(current);
      const next = SECRET_THEME_ORDER[(idx + 1) % SECRET_THEME_ORDER.length];
      transitionToTheme(next, originEl, true);
    },
    [transitionToTheme]
  );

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

  const handleSecretPulse = useCallback((pulse) => {
    setSonarHint(pulse);
    if (sonarTimerRef.current) clearTimeout(sonarTimerRef.current);
    sonarTimerRef.current = setTimeout(() => setSonarHint(null), 4500);
  }, []);

  const handleLabUnlock = useCallback(() => {
    setLabUnlocked(true);
    setSonarHint(null);
    setJustUnlocked(true);
    setColorMode("metatiles");
    try {
      localStorage.setItem(LAB_KEY, "1");
    } catch {
      // ignore storage failures
    }
    if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
    unlockTimerRef.current = setTimeout(() => setJustUnlocked(false), 5000);
  }, []);

  const handleRelock = useCallback(() => {
    setLabUnlocked(false);
    setJustUnlocked(false);
    setSonarHint(null);
    setSweeperActive(false);
    setFlagMode(false);
    setMorph(HAT_MORPH);
    setShowSupertiles(false);
    setSecretSeed((s) => s + 1 + Math.floor(Math.random() * 11));
    try {
      localStorage.removeItem(LAB_KEY);
    } catch {
      // ignore storage failures
    }
  }, []);

  const handleStartSweeper = useCallback(() => {
    setSweeperActive(true);
    setFlagMode(false);
    setSweeperElapsed(0);
  }, []);

  const handleExitSweeper = useCallback(() => {
    setSweeperActive(false);
    setFlagMode(false);
  }, []);

  const handleNewSweeperBoard = useCallback(() => {
    setFlagMode(false);
    setSweeperElapsed(0);
    setSweeperConfig((prev) => ({ ...prev, seed: prev.seed + 1 }));
  }, []);

  const handleChangeSweeperPreset = useCallback((presetId) => {
    setFlagMode(false);
    setSweeperElapsed(0);
    setSweeperConfig((prev) => ({ presetId, seed: prev.presetId === presetId ? prev.seed + 1 : 0 }));
  }, []);

  const handleSweeperChange = useCallback((nextState) => {
    setSweeperState(nextState);
    if (!nextState || nextState.status === "ready") {
      setSweeperElapsed(0);
      return;
    }
    if (nextState.startedAt && nextState.finishedAt) {
      const secs = Math.max(1, Math.round((nextState.finishedAt - nextState.startedAt) / 1000));
      setSweeperElapsed(secs);
      if (nextState.status === "won") {
        setSweeperBest((prev) => {
          const curBest = prev[nextState.presetId];
          if (curBest != null && curBest <= secs) return prev;
          const updated = { ...prev, [nextState.presetId]: secs };
          try {
            localStorage.setItem(SWEEPER_BEST_KEY, JSON.stringify(updated));
          } catch {
            // ignore storage failures
          }
          return updated;
        });
      }
    }
  }, []);

  useEffect(() => {
    if (!sweeperActive || !sweeperState || sweeperState.status !== "playing" || !sweeperState.startedAt) {
      return undefined;
    }
    const tick = () => {
      setSweeperElapsed(Math.floor((performance.now() - sweeperState.startedAt) / 1000));
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [sweeperActive, sweeperState]);

  useEffect(() => {
    return () => {
      if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
      if (sonarTimerRef.current) clearTimeout(sonarTimerRef.current);
      if (blueprintTimerRef.current) clearTimeout(blueprintTimerRef.current);
    };
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (activePost) {
      document.title = `${activePost.title} · ${profile.name}`;
    } else {
      document.title = pageLabel ? `${pageLabel} · ${profile.name}` : profile.name;
    }
  }, [pathname, pageLabel, activePost]);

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
      if (e.key === "Escape") {
        setSweeperActive(false);
        setInspectMode(false);
      } else if (e.key === "+" || e.key === "=") {
        triggerZoom("in");
      } else if (e.key === "-" || e.key === "_") {
        triggerZoom("out");
      } else if (e.key === "0") {
        triggerZoom("reset");
        if (!sweeperActive) setMorph(HAT_MORPH);
      } else if (labUnlocked && sweeperActive) {
        if (e.key === "f" || e.key === "F") setFlagMode((v) => !v);
        else if (e.key === "n" || e.key === "N") handleNewSweeperBoard();
        else if (e.key === "[") setMorph((m) => Math.max(0, +(m - 0.05).toFixed(3)));
        else if (e.key === "]") setMorph((m) => Math.min(1, +(m + 0.05).toFixed(3)));
      } else if (labUnlocked) {
        if (e.key === "1") setColorMode("minimal");
        else if (e.key === "2" || e.key === "m" || e.key === "M") setColorMode("metatiles");
        else if (e.key === "3" || e.key === "r" || e.key === "R") setColorMode("chirality");
        else if (e.key === "s" || e.key === "S") setShowSupertiles((v) => !v);
        else if (e.key === "[") setMorph((m) => Math.max(0, +(m - 0.05).toFixed(3)));
        else if (e.key === "]") setMorph((m) => Math.min(1, +(m + 0.05).toFixed(3)));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [inspectMode, labUnlocked, sweeperActive, triggerZoom, handleNewSweeperBoard]);

  const openInspect = () => setInspectMode(true);
  const closeInspect = () => {
    setSweeperActive(false);
    setInspectMode(false);
  };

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
        morph={morph}
        showSupertiles={showSupertiles}
        labUnlocked={labUnlocked}
        secretSeed={secretSeed}
        sweeperActive={sweeperActive}
        sweeperConfig={sweeperConfig}
        flagMode={flagMode}
        zoomAction={zoomAction}
        themePulse={themePulse}
        onTileHover={handleTileHover}
        onStatsChange={handleStatsChange}
        onViewChange={handleViewChange}
        onSecretPulse={handleSecretPulse}
        onLabUnlock={handleLabUnlock}
        onSweeperChange={handleSweeperChange}
      />

      {blueprintNotice && !inspectMode && isSecretTheme(theme) ? (
        <div
          role="status"
          className="pointer-events-none fixed bottom-6 left-1/2 z-30 -translate-x-1/2 rounded-full border border-theme-hud-border bg-theme-hud-bg px-3.5 py-1.5 font-mono text-[11px] text-theme-text-muted backdrop-blur-md shadow-sm whitespace-nowrap"
        >
          <span className="text-theme-accent">{SECRET_THEMES[theme]}</span> · hold again to cycle · click to exit
        </div>
      ) : null}

      {inspectMode ? (
        <TilingHud
          theme={theme}
          toggleTheme={toggleTheme}
          triggerSecretTheme={triggerSecretTheme}
          colorMode={colorMode}
          setColorMode={setColorMode}
          morph={morph}
          setMorph={setMorph}
          showSupertiles={showSupertiles}
          setShowSupertiles={setShowSupertiles}
          labUnlocked={labUnlocked}
          justUnlocked={justUnlocked}
          sonarHint={sonarHint}
          sweeperActive={sweeperActive}
          sweeperConfig={sweeperConfig}
          sweeperState={sweeperState}
          sweeperElapsed={sweeperElapsed}
          sweeperBest={sweeperBest}
          flagMode={flagMode}
          setFlagMode={setFlagMode}
          onStartSweeper={handleStartSweeper}
          onExitSweeper={handleExitSweeper}
          onNewSweeperBoard={handleNewSweeperBoard}
          onChangeSweeperPreset={handleChangeSweeperPreset}
          onRelock={handleRelock}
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
          triggerSecretTheme={triggerSecretTheme}
          openInspect={openInspect}
          scrolled={scrolled}
        />

        <div className="mx-auto flex w-full max-w-[42rem] flex-1 flex-col px-6 pb-12 md:px-8 md:pb-16">
          <div key={pathname} className={`animate-page-enter flex-1 ${only ? "" : "flex flex-col justify-center"}`}>
            {postSlug ? (
              activePost ? (
                <Suspense fallback={<div className="pt-14 pb-20" />}>
                  <PostView post={activePost} />
                </Suspense>
              ) : (
                <Navigate to="/writing" replace />
              )
            ) : (
              <>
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

                      if (item.roles) {
                        const { head, tail } = splitLastWord(item.org);
                        return (
                          <article
                            key={item.org}
                            className="py-4"
                          >
                            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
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
                                  {item.org}
                                </h3>
                              )}
                              <span className="font-mono text-[11.5px] text-theme-text-dim whitespace-nowrap shrink-0">
                                {item.period}
                              </span>
                            </div>

                            <div className="relative mt-3.5 ml-1 border-l border-theme-border-subtle pl-4 space-y-4">
                              {item.roles.map((sub) => {
                                const subLinked = sub.href && sub.href !== "#";
                                const subSplit = splitLastWord(sub.role);
                                return (
                                  <div key={`${item.org}-${sub.role}-${sub.unit || ""}`} className="relative">
                                    <span
                                      aria-hidden="true"
                                      className={`absolute -left-[19.5px] top-[8px] h-1.5 w-1.5 rounded-full ${
                                        sub.current ? "bg-theme-accent" : "bg-theme-text-dim opacity-40"
                                      }`}
                                    />
                                    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                        {subLinked ? (
                                          <a
                                            href={sub.href}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="interactive group text-[14.5px] font-medium tracking-[-0.01em] text-theme-text transition-colors hover:text-theme-accent"
                                          >
                                            {subSplit.head}
                                            <span className="whitespace-nowrap">
                                              {subSplit.tail}
                                              <ArrowUpRight className="ml-1 inline-block h-3 w-3 -translate-y-0.5 opacity-45 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-1 group-hover:opacity-100" />
                                            </span>
                                          </a>
                                        ) : (
                                          <h4 className="text-[14.5px] font-medium tracking-[-0.01em] text-theme-text">
                                            {sub.role}
                                          </h4>
                                        )}
                                        {sub.unit ? (
                                          <span className="text-[13.5px] text-theme-text-dim">· {sub.unit}</span>
                                        ) : null}
                                      </div>
                                      <span className="font-mono text-[11.5px] text-theme-text-dim whitespace-nowrap shrink-0">
                                        {sub.period}
                                      </span>
                                    </div>
                                    <p className="mt-1.5 text-[14.5px] leading-[1.68] text-theme-text-muted">
                                      {sub.summaryContent ?? sub.summary}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          </article>
                        );
                      }

                      const { head, tail } = splitLastWord(item.role);
                      return (
                        <article
                          key={`${item.org}-${item.role}`}
                          className="py-4"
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
                    {publishedPosts.length > 0 && (
                      <div className="space-y-1">
                        <SectionHeading>Notes</SectionHeading>
                        {publishedPosts.map((post) => (
                          <Link
                            key={post.slug}
                            to={`/writing/${post.slug}`}
                            className="interactive group block py-3.5"
                          >
                            <div className="flex items-baseline justify-between gap-4">
                              <span className="text-[15.5px] font-medium leading-snug tracking-[-0.01em] text-theme-text transition-colors group-hover:text-theme-accent">
                                {post.title}
                              </span>
                              {post.date ? (
                                <span className="font-mono text-[11.5px] text-theme-text-dim shrink-0">
                                  {post.date}
                                </span>
                              ) : null}
                            </div>
                            {post.summary ? (
                              <p className="mt-1.5 text-[13.5px] leading-relaxed text-theme-text-dim">
                                {post.summary}
                              </p>
                            ) : null}
                          </Link>
                        ))}
                      </div>
                    )}

                    <div className={publishedPosts.length > 0 ? "border-t border-theme-border-subtle pt-8 space-y-4 text-[15px] leading-[1.72] text-theme-text-muted" : "space-y-4 text-[15px] leading-[1.72] text-theme-text-muted"}>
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
                        className="interactive group block py-3.5"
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
              </>
            )}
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
