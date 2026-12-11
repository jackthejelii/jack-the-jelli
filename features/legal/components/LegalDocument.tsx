import { Children, cloneElement, isValidElement } from "react";
import { LEGAL_LAST_UPDATED } from "@/features/legal/lib/legal-info";

/**
 * The shell every policy page renders into.
 *
 * Typography is applied here with descendant variants rather than in each page
 * so the documents stay as plain prose JSX — the pages carry wording, this
 * carries the type scale. Display headings in the title face, policy text in
 * Inter (`font-plain`) at a readable measure, on the storefront's black.
 *
 * The section index is read from the document itself: every top-level `<h2>`
 * a page passes in gets an id and a number, and the same list becomes the
 * sticky contents rail on desktop. A page never has to keep a second list of
 * its headings in step with the first.
 */

interface Section {
  id: string;
  n: string;
  title: string;
}

function textOf(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: React.ReactNode }>(node))
    return textOf(node.props.children);
  return "";
}

function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export default function LegalDocument({
  eyebrow,
  title,
  intro,
  children,
}: {
  /** Numbered label above the title, e.g. "(01) — Delivery". */
  eyebrow?: string;
  title: string;
  intro: string;
  children: React.ReactNode;
}) {
  const sections: Section[] = [];
  const body = Children.map(children, (child) => {
    if (!isValidElement<{ children?: React.ReactNode }>(child)) return child;
    if (child.type !== "h2") return child;
    const heading = textOf(child.props.children);
    const section = {
      id: slugify(heading),
      n: String(sections.length + 1).padStart(2, "0"),
      title: heading,
    };
    sections.push(section);
    return cloneElement(child, {
      id: section.id,
      "data-n": section.n,
    } as React.HTMLAttributes<HTMLHeadingElement>);
  });

  return (
    <div className="mx-auto w-full max-w-[1500px] px-4 pt-36 pb-32 md:px-6 md:pt-44">
      <header className="border-border border-b pb-12 md:pb-16">
        {eyebrow ? (
          <p className="chrome-label text-muted-foreground">{eyebrow}</p>
        ) : null}
        <h1 className="chrome-display text-foreground mt-4 max-w-[14ch] text-[clamp(3rem,9vw,8.5rem)]">
          {title}
        </h1>
        <div className="mt-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <p className="font-plain text-foreground/75 max-w-md text-[17px] leading-relaxed">
            {intro}
          </p>
          <p className="chrome-label text-muted-foreground">
            Last updated {LEGAL_LAST_UPDATED}
          </p>
        </div>
      </header>

      <div className="mt-12 grid gap-12 md:mt-16 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:gap-20">
        {sections.length > 1 ? (
          <nav
            aria-label="On this page"
            className="hidden self-start lg:sticky lg:top-36 lg:block"
          >
            <div className="chrome-rule chrome-label text-foreground">
              <p>On this page</p>
              <ol className="mt-3 flex flex-col gap-2">
                {sections.map((s) => (
                  <li key={s.id}>
                    <a
                      href={`#${s.id}`}
                      className="focus-visible:outline-foreground flex gap-3 text-white/60 transition-opacity duration-(--motion-quick) hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                      <span className="text-white/35 tabular-nums">{s.n}</span>
                      <span>{s.title}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </nav>
        ) : null}

        <article
          className={[
            "font-plain max-w-[68ch] text-[16px] leading-[1.75] text-white/75 lg:col-start-2",
            // Section headings: display face over a hairline, numbered from data-n.
            "[&_h2]:chrome-display [&_h2]:text-foreground [&_h2]:border-border [&_h2]:mt-16 [&_h2]:mb-5 [&_h2]:scroll-mt-32 [&_h2]:border-t [&_h2]:pt-6 [&_h2]:text-[clamp(1.6rem,3.2vw,2.5rem)] [&_h2]:first:mt-0",
            "[&_h2]:before:chrome-label [&_h2]:before:text-muted-foreground [&_h2]:before:mb-4 [&_h2]:before:block [&_h2]:before:content-[attr(data-n)]",
            "[&_h3]:chrome-label [&_h3]:text-foreground [&_h3]:mt-10 [&_h3]:mb-3",
            // Body copy and lists.
            "[&_p]:mt-4 [&_p]:first:mt-0",
            "[&_li]:list-disc [&_li]:marker:text-white/35 [&_ul]:mt-4 [&_ul]:space-y-2 [&_ul]:pl-5",
            // Inline emphasis: lift colour rather than weight.
            "[&_strong]:text-foreground [&_strong]:font-normal",
            "[&_a]:text-foreground [&_a]:underline [&_a]:decoration-white/40 [&_a]:underline-offset-4 [&_a:hover]:decoration-white",
          ].join(" ")}
        >
          {body}
        </article>
      </div>
    </div>
  );
}
