import Link from "next/link";
import type { ReactNode } from "react";

/**
 * A deliberately small markdown renderer for chat answers: paragraphs, bullet and
 * numbered lists, quotes, **bold**, *italic* and links. Only links inside glinted
 * (starting with "/") become links; anything else stays plain text.
 */
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)\s]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    const k = `${key}-${i++}`;
    if (tok.startsWith("**")) out.push(<strong key={k} className="font-semibold">{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith("[")) {
      const lm = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(tok);
      const href = lm?.[2] ?? "";
      out.push(
        href.startsWith("/") && !href.startsWith("//") ? (
          <Link key={k} href={href} className="font-medium text-accent underline decoration-accent/30 underline-offset-4 hover:decoration-accent">
            {lm?.[1]}
          </Link>
        ) : (
          lm?.[1] ?? tok
        ),
      );
    } else out.push(<em key={k}>{tok.slice(1, -1)}</em>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const lines = text.replace(/\r/g, "").split("\n");
  let i = 0;
  let b = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    const bullet = /^\s*[-*•]\s+/;
    const num = /^\s*\d+[.)]\s+/;
    if (bullet.test(line) || num.test(line)) {
      const ordered = num.test(line);
      const re = ordered ? num : bullet;
      const items: string[] = [];
      while (i < lines.length && re.test(lines[i])) items.push(lines[i++].replace(re, ""));
      const k = `b${b++}`;
      const Tag = ordered ? "ol" : "ul";
      blocks.push(
        <Tag key={k} className={`my-2 flex flex-col gap-1.5 pl-5 ${ordered ? "list-decimal" : "list-disc"} marker:text-muted`}>
          {items.map((it, j) => <li key={j}>{inline(it, `${k}-${j}`)}</li>)}
        </Tag>,
      );
      continue;
    }
    if (/^\s*>\s?/.test(line)) {
      const q: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, ""));
      const k = `b${b++}`;
      blocks.push(
        <blockquote key={k} className="my-2 border-l-2 border-accent/40 pl-3 text-muted">
          {inline(q.join(" "), k)}
        </blockquote>,
      );
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !bullet.test(lines[i]) && !num.test(lines[i]) && !/^\s*>/.test(lines[i]))
      para.push(lines[i++].replace(/^#+\s*/, ""));
    const k = `b${b++}`;
    blocks.push(<p key={k} className="my-2 first:mt-0 last:mb-0">{inline(para.join(" "), k)}</p>);
  }
  return <>{blocks}</>;
}
