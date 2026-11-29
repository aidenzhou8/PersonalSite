const rawModules = import.meta.glob("./posts/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, content: raw };

  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (val === "true") val = true;
    else if (val === "false") val = false;
    data[key] = val;
  }

  return { data, content: match[2] };
}

function estimateReadingMinutes(text) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

const allLoadedPosts = Object.entries(rawModules)
  .map(([path, raw]) => {
    const filename = path.split("/").pop() || "";
    if (filename.startsWith("_")) return null;
    const slug = filename.replace(/\.md$/, "");
    const { data, content } = parseFrontmatter(raw);
    return {
      slug,
      title: data.title || slug,
      date: data.date || "",
      summary: data.summary || "",
      draft: Boolean(data.draft),
      readingMinutes: estimateReadingMinutes(content),
      content,
    };
  })
  .filter(Boolean)
  .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

export const publishedPosts = allLoadedPosts.filter((p) => !p.draft);

export function getPostBySlug(slug) {
  return allLoadedPosts.find((p) => p.slug === slug) || null;
}
