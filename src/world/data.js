export const PROFILE = {
  name: "Aiden Zhou",
  email: "aiden.zhou@yale.edu",
  tagline: "CS & Math at Yale (on leave) · Member of Technical Staff at Cohere",
  bio: [
    "I study computer science and mathematics at Yale. Right now, I’m on leave at Cohere as a Member of Technical Staff, working on post-training: RL infrastructure, evaluation, and training recipes.",
    "More broadly, I’m drawn to pure math, theoretical machine learning, AI safety, and computational neuroscience. Before spending most of my time thinking about machines, I spent much of it thinking about chess — representing Canada at four World Youth Championships.",
    "This archipelago is built on an infinite aperiodic monotile that never repeats. Fly anywhere, inspect the monuments, play the research labs, and see what’s hidden."
  ],
  links: [
    { label: "GitHub", href: "https://github.com/aidenzhou8" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/aidenzhou/" },
    { label: "Resume", href: "/resume.pdf" },
    { label: "Email", href: "mailto:aiden.zhou@yale.edu" },
  ],
};

export const ISLANDS = [
  {
    id: "citadel",
    name: "Hat Citadel",
    shortName: "Citadel",
    subtitle: "Origin · Aiden Zhou",
    pos: [0, 0, 0],
    radius: 22,
    viewOffset: [0, 12, 26],
    accent: "#38bdf8",
    chord: [220, 277.18, 329.63, 440], // A major 7 shimmer
    keyHint: "1",
  },
  {
    id: "observatory",
    name: "Research Observatory",
    shortName: "Papers",
    subtitle: "Playable Papers · ICML & NeurIPS",
    pos: [0, 4, -82],
    radius: 21,
    viewOffset: [0, 14, 28],
    accent: "#2dd4bf",
    chord: [196, 246.94, 293.66, 392], // G major 9 crystalline
    keyHint: "2",
  },
  {
    id: "chess",
    name: "Grandmaster’s Citadel",
    shortName: "Chess",
    subtitle: "USCF National Master · 3D Arena",
    pos: [82, 3, -10],
    radius: 20,
    viewOffset: [-24, 15, 22],
    accent: "#fbbf24",
    chord: [146.83, 220, 261.63, 329.63], // D minor 9 resonant
    keyHint: "3",
  },
  {
    id: "spire",
    name: "Experience Spire",
    shortName: "Experience",
    subtitle: "Cohere · Yale · SPAR",
    pos: [-82, 5, -12],
    radius: 20,
    viewOffset: [26, 16, 22],
    accent: "#a78bfa",
    chord: [174.61, 220, 261.63, 349.23], // F major 7 warm
    keyHint: "4",
  },
  {
    id: "garden",
    name: "Garden of Verses",
    shortName: "Writing",
    subtitle: "Journalism · Essays · Poetry",
    pos: [0, 2, 82],
    radius: 19,
    viewOffset: [0, 12, -26],
    accent: "#fb7185",
    chord: [164.81, 207.65, 246.94, 329.63], // E major / pentatonic
    keyHint: "5",
  },
  {
    id: "skylab",
    name: "Aperiodic Sky Lab",
    shortName: "3D Sweeper",
    subtitle: "3D Sweeper & Tile(a, b) Continuum",
    pos: [0, 44, 0],
    radius: 22,
    viewOffset: [0, 24, 26],
    accent: "#f59e0b",
    chord: [261.63, 329.63, 392, 493.88], // C major 7 ethereal
    keyHint: "6",
  },
];

export const EXPERIENCE = [
  {
    org: "Cohere",
    period: "May 2026 – Present",
    href: "https://cohere.com/",
    elevation: "Summit Spire",
    roles: [
      {
        role: "Member of Technical Staff",
        period: "Jul 2026 – Present",
        current: true,
        summary:
          "Working on post-training: RL infrastructure, evaluation, and training recipes, with a focus on efficiency.",
      },
      {
        role: "Machine Learning Intern",
        period: "May 2026 – Jun 2026",
        summary:
          "Sovereign AI team. Contributed to data infrastructure and foundation model post-training for the public sector.",
      },
    ],
  },
  {
    org: "Supervised Program for Alignment Research",
    period: "Feb 2026 – May 2026",
    href: "/efficient-safety-benchmark.pdf",
    elevation: "Mid Terrace",
    roles: [
      {
        role: "Research Intern",
        period: "Feb 2026 – May 2026",
        summary:
          "Extended fluid benchmarking to LLM safety evaluations using Item Response Theory, cutting evaluation cost by 80–99.9% while keeping Spearman’s ρ > 0.90. Accepted at AI4GOOD @ ICML 2026. Mentored by Diogo Cruz and Vamshi Bonagiri.",
      },
    ],
  },
  {
    org: "Yale University",
    period: "Jan 2025 – May 2026",
    href: "https://cncl.yale.edu/",
    elevation: "Base Terrace",
    roles: [
      {
        role: "Teaching Assistant · Math Department",
        period: "Aug 2025 – May 2026",
        summary:
          "Led office hours, workshops, and 1-on-1 tutoring for Calculus I/II and Real Analysis.",
      },
      {
        role: "Research Intern · Wu Tsai Institute",
        period: "Jan 2025 – Oct 2025",
        href: "/wu-tsai-proposal.pdf",
        summary:
          "Built and evaluated bio-plausible computer vision models in PyTorch, Nvdiffrast, and MATLAB, plus a data pipeline for 50+ GB of ECoG recordings on CUDA/Slurm clusters. Mentored by Daniel Calbick and Prof. Ilker Yildirim at the Cognitive and Neural Computation Lab.",
      },
    ],
  },
];

export const EDUCATION = {
  institution: "Yale University",
  degree: "B.S. in Computer Science and Mathematics (on leave)",
  years: "2024 – 2028",
  coursework:
    "Algorithms · Computational Vision · Deep Learning on Graph Structured Data · Advanced Linear Algebra · Analysis I/II · Discrete Math · Measure Theory",
  directedStudies: "Directed Studies: Literature, Philosophy, Historical and Political Thought",
};

export const PAPERS = [
  {
    id: "adaptgns",
    shortTitle: "AdaptGNS",
    title: "Adaptive Interaction Graphs for Particle Simulation",
    href: "https://openreview.net/pdf?id=IcLmHEb5HO",
    codeHref: "https://github.com/aidenzhou8/AdaptGNS",
    venueTag: "ICML 2026",
    venue: "Workshop on AI for Physics",
    venueHref: "https://ai4physics-workshop.github.io/",
    authors: "Zhou, A. (solo author)",
    tldr: "Trains a heteroscedastic variance head alongside acceleration in a GNN simulator so high-uncertainty particles (splash zones, free surfaces) dynamically expand their interaction radius at minimal extra compute.",
    bibtex: `@inproceedings{zhou2026adaptive,
  title={Adaptive Interaction Graphs for Particle Simulation},
  author={Zhou, Aiden},
  booktitle={ICML 2026 Workshop on AI for Physics},
  year={2026}
}`,
  },
  {
    id: "irt",
    shortTitle: "IRT Safety Evals",
    title: "Efficient Safety Benchmarking via Item Response Theory",
    href: "/efficient-safety-benchmark.pdf",
    venueTag: "ICML 2026",
    venue: "Workshop on Trustworthy AI for Good",
    venueHref: "https://trustworthy-ai-for-good.github.io/",
    authors: "Spagliardi, F.*, Silva, M.*, Datta, A.*, Zhou, A., Bonagiri, V., Cruz, D.",
    tldr: "Applies Item Response Theory and Fisher-information adaptive selection across six safety benchmarks, preserving full rankings (Spearman’s ρ > 0.90) with 80–99.9% fewer queries — just 6 of 5,694 items on AIR-Bench 2024.",
    bibtex: `@inproceedings{spagliardi2026efficient,
  title={Efficient Safety Benchmarking via Item Response Theory},
  author={Spagliardi, F. and Silva, M. and Datta, A. and Zhou, Aiden and Bonagiri, Vamshi and Cruz, Diogo},
  booktitle={ICML 2026 Workshop on Trustworthy AI for Good},
  year={2026}
}`,
  },
  {
    id: "polysemanticity",
    shortTitle: "Polysemanticity",
    title: "From Tokens to Semantics: The Emergence and Stabilization of Polysemanticity in Language Models",
    href: "/from-tokens-to-semantics.pdf",
    venueTag: "NeurIPS 2025",
    venue: "Workshop on Mechanistic Interpretability",
    venueHref: "https://mechinterpworkshop.com/",
    authors: "Limaye, S.*, Ramesh, A.*, Zhou, A.*, et al.",
    tldr: "Tracks how individual neurons transition across training from token-level sensitivity to entangled polysemantic representations and when those semantic directions stabilize.",
    bibtex: `@inproceedings{limaye2025tokens,
  title={From Tokens to Semantics: The Emergence and Stabilization of Polysemanticity in Language Models},
  author={Limaye, S. and Ramesh, A. and Zhou, Aiden and others},
  booktitle={NeurIPS 2025 Workshop on Mechanistic Interpretability},
  year={2025}
}`,
  },
];

export const WRITING = [
  {
    title: "The best and worst of Yale dining",
    outlet: "Yale Daily News",
    href: "https://yaledailynews.com/articles/data-the-best-and-worst-of-yale-dining",
  },
  {
    title: "Yale Men’s Basketball, by the numbers",
    outlet: "Yale Daily News",
    href: "https://yaledailynews.com/articles/data-yale-mens-basketball-by-the-numbers",
  },
  {
    title: "Yale professors donated overwhelmingly to Democrats in 2025",
    outlet: "Yale Daily News · data",
    href: "https://yaledailynews.com/articles/yale-professors-donated-overwhelmingly-to-democrats-in-2025",
  },
  {
    title: "Reading Without Pride: Augustine’s Childlike Conversion",
    outlet: "Yale Poorvu Center",
    href: "https://poorvucenter.yale.edu/sites/default/files/2026-01/Zhou-DRST001.pdf",
  },
  {
    title: "Faint Scent of Floating Plums",
    outlet: "Blue Marble Review",
    href: "https://bluemarblereview.com/faint-scent-of-floating-plums/",
  },
];

export const CHESS_INFO = {
  blurb:
    "Represented Canada at four World Youth Chess Championships, reaching 6th in the world for my age group. USCF National Master · 37th at the World Open · 39th at the North American Open.",
  profileUrl: "https://www.chess.com/member/karpovian123/",
  embedUrl: "https://www.chess.com/emboard?id=14723929",
  // Curated tactical mate-in-2 challenge (White to move & force mate in 2)
  // Classic Morphy/Opera-inspired mating net: White Q on d1, R on d8? Let's use an unmistakable crisp Mate-in-2!
  // White: Kg1, Qf6, Re1, pawns g2, h2; Black: Kg8, Qd7, Re8, pawns f7, g7, h7 -> Wait: let's verify legal Mate-in-2!
  // White: Kg1, Qh6, Rd8, pawns f2, g2, h2. Black: Kh8, Qe7, Rf8, pawns g7, h7.
  // 1. Rxf8+ Qxf8 2. Qxg7# (Wait: Qf8 defends g7! So 1. Qxg7+ Kxg7 2. Rxf8 doesn't mate).
  // Let's use an ironclad, classic Mate-in-2:
  // White: Kg1, Qa8, Re1, Bd5; Black: Kh8, Rf8, pawns g7, h7 ->
  // Even cleaner: Smothered/Back-rank Queen sacrifice Mate-in-2!
  // White: Kg1, Qd8, Re7, pawns g2, h2; Black: Kh8, Rg8, Qb2, pawns g7, h7.
  // Wait: simpler & super famous:
  // Position: White: Kg1, Qf3, Rd1, Bg5, pawns f2, g2, h2. Black: Kh8, Qc7, Rf8, Rd8, pawns g7, h7.
  // Let's verify a 100% forced, unique Mate-in-2:
  // White: Kg1, Qb3, Rd7, Bg6; Black: Kh8, Rg8, pawns g7, h7.
  // Wait: 1. Qh3! threatens Qxh7# (since h7 is only defended by Kh8, wait: h7 is defended by Kh8, supported by Bg6 -> Qxh7#!!).
  // Black's ONLY defense to Qxh7# is ...h6 (blocking? No, h6 stops Qxh7#!). Then 2. Qxh6+ gxh6 3. Rh7# (that's mate in 3).
  // Let's pick an EXACT, 100% unique Mate-in-2 where EVERY Black reply gets mated on move 2:
  // White: Kg1, Qg6, Re1, pawns g2, h2. Black: Kh8, Rf8, pawns g7, h7? (1. Re8! threatens Rxf8# and Qxg7# -> 1...Rxe8 2. Qxe8#, 1...hxg6 2. Rxf8#)
  // Wait: check 1...Kg8! If 1. Re8 Rxe8 2. Qxe8#, if 1...Kg8 2. Rxf8+ Kxf8 (not mate!).
  // How about: White: Kg1, Qf6, Re1, pawns g2, h2. Black: Kh8, Rg8, Qd8, pawns g7, h7.
  // Try: White: Kg1, Qc4, Rd1, Ng5, pawns g2, h2. Black: Kh8, Rf8, Qa5, pawns f7, g7, h7.
  // 1. Nf7+ Kg8 2. Nh6+ Kh8 3. Qg8+ Rxg8 4. Nf7# (Philidor's smothered mate — iconic 4-move forcing line, or start at move 3!).
  // YES!! Starting at the iconic Queen-sacrifice Philidor Smothered Mate (Mate in 2!):
  // White: Kg1, Qc4, Nh6, pawns g2, h2. Black: Kh8, Rf8, Qa5, pawns f7, g7, h7.
  // 1. Qg8+!! Rxg8 (only legal move — Kh8 cannot take g8 because Nh6 protects g8!)
  // 2. Nf7#!! (Smothered mate! Kh8 boxed in by g7, h7, and its own Rg8!)
  // Check legality: Is Qg8+ legal from c4? c4-d5-e6-f7(blocked by black pawn f7!). Move White Queen to b3 or d5 or c8?
  // From a2 -> b3 -> c4 -> d5 -> e6 -> f7 (blocked!). From a2? No!
  // Put White Queen on b3 with NO pawn on f7 (put Black pawn on e7, Black Rook on f8, Black King on h8, Black pawns g7, h7, Black Queen on c7)!
  // Let's check! White: Kg1, Qb3, Nh6, pawns f2, g2, h2. Black: Kh8, Rf8, Qc7, pawns e7, g7, h7.
  // 1. Qg8+!! (b3-c4-d5-e6-f7-g8 is completely open!)
  // Can Black play Kxg8? NO, Nh6 covers g8!
  // Can Black block? NO, it's adjacent to Kh8!
  // Black's ONLY legal move is 1...Rxg8!
  // 2. Nf7#!!
  // Check if Black can take Nf7: e7 pawn moves DOWN (to e6/d6/f6), NOT f7! Qc7? Put Black Queen on a5 instead so c7 doesn't cover f7!
  // Check Qa5: does Qa5 cover f7? a5-b5-c5-d5-e5-f5 (rank 5), a5-b6-c7-d8 (diag), a5-b4-c3-d2-e1 (diag). NO!
  // Check Rf8: moved to g8! Does Rg8 cover f7? NO!
  // Check Kh8: can it move to g8 (own rook), g7 (own pawn), h7 (own pawn)? NO!
  // 100% IRONCLAD, FORCED, ICONIC PHILIDOR SMOTHERED MATE IN 2!!
  puzzle: {
    title: "The Smothered Finale",
    prompt: "White to move — find the forced mate in 2.",
    hint: "A royal sacrifice seals the corner.",
    initialPieces: [
      { id: "wK", color: "w", type: "K", sq: "g1" },
      { id: "wQ", color: "w", type: "Q", sq: "b3" },
      { id: "wN", color: "w", type: "N", sq: "h6" },
      { id: "wP1", color: "w", type: "P", sq: "f2" },
      { id: "wP2", color: "w", type: "P", sq: "g2" },
      { id: "wP3", color: "w", type: "P", sq: "h2" },
      { id: "bK", color: "b", type: "K", sq: "h8" },
      { id: "bR", color: "b", type: "R", sq: "f8" },
      { id: "bQ", color: "b", type: "Q", sq: "a5" },
      { id: "bP1", color: "b", type: "P", sq: "e7" },
      { id: "bP2", color: "b", type: "P", sq: "g7" },
      { id: "bP3", color: "b", type: "P", sq: "h7" },
    ],
    solution: [
      { from: "b3", to: "g8", san: "Qg8+!!", reply: { from: "f8", to: "g8", san: "Rxg8" } },
      { from: "h6", to: "f7", san: "Nf7#", reply: null },
    ],
  },
};

export const RELICS = [
  { id: "hat", name: "The Reflected Hat", islandId: "citadel", hint: "Inspect the golden reflected monotile pulsing on Hat Citadel." },
  { id: "chess", name: "Philidor’s Crown", islandId: "chess", hint: "Solve the smothered mate-in-2 on the East 3D chessboard." },
  { id: "terminal", name: "Root Shell", islandId: "citadel", hint: "Open the hidden world terminal with backtick (`)." },
  { id: "rings", name: "Orbital Resonance", islandId: "observatory", hint: "Fly through all 3 luminous boost rings encircling the sky." },
  { id: "skylab", name: "Sky Lab Architect", islandId: "skylab", hint: "Win the 3D Aperiodic Minesweeper floating on the Sky Lab." },
];

export const REALITIES = [
  {
    id: "twilight",
    label: "Twilight",
    skyTop: 0x050816,
    skyMid: 0x0f1b38,
    skyHorizon: 0x1e355c,
    fogColor: 0x0e1933,
    fogDensity: 0.0046,
    oceanDeep: 0x050c1d,
    oceanShallow: 0x113663,
    oceanGlow: 0x38bdf8,
    sunColor: 0x93c5fd,
    sunIntensity: 1.45,
    ambientColor: 0x334e80,
    ambientIntensity: 0.9,
    bloomStrength: 0.55,
    islandTop: 0x131d33,
    islandSide: 0x0a1120,
    accent: 0x38bdf8,
    gold: 0xfbbf24,
    wireframe: false,
    eclipse: false,
    isLight: false,
  },
  {
    id: "daylight",
    label: "Daylight",
    skyTop: 0x1e64a8,
    skyMid: 0x6cb0e0,
    skyHorizon: 0xf5e8d3,
    fogColor: 0xd9e4ec,
    fogDensity: 0.0036,
    oceanDeep: 0x165685,
    oceanShallow: 0x3ba4bd,
    oceanGlow: 0xfef3c7,
    sunColor: 0xfff4d6,
    sunIntensity: 2.1,
    ambientColor: 0xbcd4ea,
    ambientIntensity: 1.15,
    bloomStrength: 0.25,
    islandTop: 0xf4f0e8,
    islandSide: 0xd9d1c3,
    accent: 0x0284c7,
    gold: 0xd97706,
    wireframe: false,
    eclipse: false,
    isLight: true,
  },
  {
    id: "eclipse",
    label: "Total Eclipse",
    skyTop: 0x020205,
    skyMid: 0x09070d,
    skyHorizon: 0x261306,
    fogColor: 0x07050a,
    fogDensity: 0.0052,
    oceanDeep: 0x030306,
    oceanShallow: 0x1c0f05,
    oceanGlow: 0xf59e0b,
    sunColor: 0xf59e0b,
    sunIntensity: 1.35,
    ambientColor: 0x2d1c10,
    ambientIntensity: 0.72,
    bloomStrength: 0.85,
    islandTop: 0x111014,
    islandSide: 0x070709,
    accent: 0xf59e0b,
    gold: 0xfde047,
    wireframe: false,
    eclipse: true,
    isLight: false,
  },
  {
    id: "blueprint",
    label: "Cobalt Blueprint",
    skyTop: 0x09245e,
    skyMid: 0x104296,
    skyHorizon: 0x1b5ec7,
    fogColor: 0x104296,
    fogDensity: 0.0044,
    oceanDeep: 0x0b3275,
    oceanShallow: 0x1a58bd,
    oceanGlow: 0xffffff,
    sunColor: 0xffffff,
    sunIntensity: 1.4,
    ambientColor: 0x6096f0,
    ambientIntensity: 1.0,
    bloomStrength: 0.45,
    islandTop: 0x1449a3,
    islandSide: 0x0d367d,
    accent: 0xffffff,
    gold: 0xfde047,
    wireframe: true,
    eclipse: false,
    isLight: false,
  },
  {
    id: "chalkboard",
    label: "Chalkboard",
    skyTop: 0x0d1c16,
    skyMid: 0x183026,
    skyHorizon: 0x254739,
    fogColor: 0x152b22,
    fogDensity: 0.0048,
    oceanDeep: 0x0f211a,
    oceanShallow: 0x1e4033,
    oceanGlow: 0xf3d26b,
    sunColor: 0xf3f1e8,
    sunIntensity: 1.4,
    ambientColor: 0x456b5b,
    ambientIntensity: 0.95,
    bloomStrength: 0.42,
    islandTop: 0x1d3b2f,
    islandSide: 0x12261e,
    accent: 0xf3d26b,
    gold: 0xf3d26b,
    wireframe: false,
    eclipse: false,
    isLight: false,
  },
  {
    id: "risograph",
    label: "Risograph",
    skyTop: 0xdccbb0,
    skyMid: 0xf0e6d2,
    skyHorizon: 0xf7efe0,
    fogColor: 0xebe0ca,
    fogDensity: 0.004,
    oceanDeep: 0x2a5c54,
    oceanShallow: 0x3b7a6f,
    oceanGlow: 0xc83e2b,
    sunColor: 0xfff5e4,
    sunIntensity: 1.75,
    ambientColor: 0xd4c3a8,
    ambientIntensity: 1.15,
    bloomStrength: 0.18,
    islandTop: 0xf4ead6,
    islandSide: 0xd8c9ae,
    accent: 0xc83e2b,
    gold: 0xc83e2b,
    wireframe: false,
    eclipse: false,
    isLight: true,
  },
  {
    id: "elsewhere",
    label: "Elsewhere",
    skyTop: 0x120324,
    skyMid: 0x060b24,
    skyHorizon: 0x240a3a,
    fogColor: 0x0b051c,
    fogDensity: 0.0038,
    oceanDeep: 0x080317,
    oceanShallow: 0x2a0f4d,
    oceanGlow: 0xf472b6,
    sunColor: 0xe879f9,
    sunIntensity: 1.6,
    ambientColor: 0x5b21b6,
    ambientIntensity: 0.95,
    bloomStrength: 0.95,
    islandTop: 0x180e2e,
    islandSide: 0x0d061c,
    accent: 0xf472b6,
    gold: 0x38bdf8,
    wireframe: false,
    eclipse: true,
    isLight: false,
  },
];
