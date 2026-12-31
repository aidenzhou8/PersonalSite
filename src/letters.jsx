import React from "react";

const A = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
);

const Item = ({ href, title, by, children }) => (
  <li>
    <A href={href}>{title}</A>
    {by ? <span>{by}</span> : null}
    {children ? <span>{children}</span> : null}
  </li>
);

export const LETTERS = [
  {
    id: "hello",
    title: "Hello",
    body: (
      <>
        <p>
          I’m Aiden. I study CS and Math at Yale. Right now I’m on leave at <A href="https://cohere.com/">Cohere</A> as a
          Member of Technical Staff, working on post-training and RL infrastructure.
        </p>
        <p>
          I’m interested in pure math and theoretical approaches to machine learning, along with AI safety and
          computational neuroscience. In my free time I run, write, and play chess.
        </p>
        <p>
          You can write back at <A href="mailto:aiden.zhou@yale.edu">aiden.zhou@yale.edu</A>, or find me on{" "}
          <A href="https://github.com/aidenzhou8">GitHub</A> and{" "}
          <A href="https://www.linkedin.com/in/aidenzhou/">LinkedIn</A>.
        </p>
      </>
    ),
  },
  {
    id: "work",
    title: "Work",
    body: (
      <>
        <p>
          Since July 2026 I’ve been a Member of Technical Staff at <A href="https://cohere.com/">Cohere</A>. Before that I
          interned on its Sovereign AI team, on data infrastructure and post-training for the public sector.
        </p>
        <p>
          In spring 2026 I was a research intern with the Supervised Program for Alignment Research, making safety
          evaluations cheaper without losing the true model rankings.
        </p>
        <p>
          At Yale I was a teaching assistant for calculus and real analysis, and worked on bio-plausible vision models at the{" "}
          <A href="https://cncl.yale.edu/">Cognitive and Neural Computation Lab</A>.
        </p>
        <p>
          The longer version is in my <A href="/resume.pdf">resume</A>.
        </p>
      </>
    ),
  },
  {
    id: "papers",
    title: "Papers",
    body: (
      <ul>
        <Item
          href="https://openreview.net/pdf?id=IcLmHEb5HO"
          title="Adaptive Interaction Graphs for Particle Simulation"
          by="Zhou, A."
        >
          AI for Physics workshop, ICML 2026
        </Item>
        <Item
          href="/efficient-safety-benchmark.pdf"
          title="Efficient Safety Benchmarking via Item Response Theory"
          by="Spagliardi, F.*, Silva, M.*, Datta, A.*, Zhou, A., Bonagiri, V., Cruz, D."
        >
          Trustworthy AI for Good workshop, ICML 2026
        </Item>
        <Item
          href="/from-tokens-to-semantics.pdf"
          title="From Tokens to Semantics: The Emergence and Stabilization of Polysemanticity in Language Models"
          by="Limaye, S.*, Ramesh, A.*, Zhou, A.*, et al."
        >
          Mechanistic Interpretability workshop, NeurIPS 2025
        </Item>
      </ul>
    ),
  },
  {
    id: "writing",
    title: "Writing",
    body: (
      <ul>
        <Item href="https://bluemarblereview.com/faint-scent-of-floating-plums/" title="Faint Scent of Floating Plums">
          A poem
        </Item>
        <Item
          href="https://poorvucenter.yale.edu/sites/default/files/2026-01/Zhou-DRST001.pdf"
          title="Reading Without Pride: Augustine’s Childlike Conversion"
        >
          An essay
        </Item>
        <Item href="https://yaledailynews.com/articles/data-the-best-and-worst-of-yale-dining" title="The best and worst of Yale dining">
          Yale Daily News, from 100,000+ student reviews
        </Item>
        <Item href="https://yaledailynews.com/articles/data-yale-mens-basketball-by-the-numbers" title="Yale Men’s Basketball, by the numbers">
          Yale Daily News
        </Item>
        <Item
          href="https://yaledailynews.com/articles/yale-professors-donated-overwhelmingly-to-democrats-in-2025"
          title="Yale professors donated overwhelmingly to Democrats in 2025"
        >
          Yale Daily News
        </Item>
      </ul>
    ),
  },
  {
    id: "chess",
    title: "Chess",
    body: (
      <>
        <p>
          I’ve represented Canada at four World Youth Chess Championships, and was once ranked 6th in the world for my age.
          I’m also a USCF National Master.
        </p>
        <p>
          I try to stay active on <A href="https://www.chess.com/member/karpovian123/">chess.com</A>. Send me a friend
          request! Here is <A href="https://www.chess.com/emboard?id=14723929">one of my favourite games</A>.
        </p>
      </>
    ),
  },
];
