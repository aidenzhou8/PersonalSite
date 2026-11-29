import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { marked } from "marked";
import katex from "katex";
import "katex/dist/katex.min.css";

function renderMarkdownWithMath(md) {
  const tokens = [];
  const stash = (html) => {
    const id = `@@MATH_TOKEN_${tokens.length}@@`;
    tokens.push(html);
    return id;
  };

  const codePlaceholders = [];
  let src = md.replace(/```[\s\S]*?```/g, (m) => {
    const id = `@@CODE_BLOCK_${codePlaceholders.length}@@`;
    codePlaceholders.push(m);
    return id;
  });
  src = src.replace(/`[^`\n]+`/g, (m) => {
    const id = `@@CODE_INLINE_${codePlaceholders.length}@@`;
    codePlaceholders.push(m);
    return id;
  });

  src = src.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr) =>
    stash(
      `<div class="math-block">${katex.renderToString(expr.trim(), {
        displayMode: true,
        throwOnError: false,
      })}</div>`
    )
  );

  src = src.replace(/(?<!\\)\$([^\s$](?:[^$\n]*?[^\s$])?)\$/g, (_, expr) =>
    stash(
      katex.renderToString(expr.trim(), {
        displayMode: false,
        throwOnError: false,
      })
    )
  );

  src = src.replace(/@@CODE_(?:BLOCK|INLINE)_(\d+)@@/g, (_, idx) => codePlaceholders[Number(idx)]);

  let html = marked.parse(src, { gfm: true, breaks: false });
  html = html.replace(/<p>(@@MATH_TOKEN_\d+@@)<\/p>/g, "$1");
  html = html.replace(/@@MATH_TOKEN_(\d+)@@/g, (_, idx) => tokens[Number(idx)]);

  return html;
}

export default function PostView({ post }) {
  const html = useMemo(() => renderMarkdownWithMath(post.content), [post.content]);

  return (
    <article className="pt-10 pb-20 md:pt-14">
      <Link
        to="/writing"
        className="interactive inline-flex items-center gap-1.5 text-[13px] font-medium text-theme-text-dim transition-colors hover:text-theme-text"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Writing</span>
      </Link>

      <header className="mt-8 pb-8 border-b border-theme-border-subtle">
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.03em] text-theme-text md:text-[34px]">
          {post.title}
        </h1>
        <p className="mt-3 font-mono text-[12px] text-theme-text-dim">
          {post.date ? `${post.date} · ` : ""}
          {post.readingMinutes} min read
          {post.draft ? " · draft" : ""}
        </p>
      </header>

      <div
        className="prose-post pt-8"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </article>
  );
}
