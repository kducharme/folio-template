import { FigureGrid } from "@/components/ds/figure";
import { Markdown } from "@/components/ds/markdown";
import type { ProjectSection, Visual } from "@/lib/content";
import { mediaSrc, writtenText } from "@/lib/content-text";

/** A page's markdown sections, as a visitor reads them: the designer's TODO notes are
 *  left out, and so is a section with nothing written yet (no placeholders on
 *  the page; the agent knows what's missing). A case study's visuals sit
 *  under the section they belong to. */
export function ContentSections({
  sections,
  visuals = [],
  slug,
}: {
  sections: ProjectSection[];
  visuals?: Visual[];
  slug?: string;
}) {
  return (
    <>
      {sections.map((s) => {
        const text = writtenText(s.body);
        const pictures = slug ? visuals.filter((v) => v.section === s.id) : [];
        if (!text && !pictures.length) return null;
        return (
          <section key={s.id} id={s.id} className="flex flex-col gap-3">
            <h2 className="kit-h2">{s.title}</h2>
            {text ? <Markdown>{text}</Markdown> : null}
            {slug && pictures.length ? (
              <FigureGrid
                className="mt-2"
                items={pictures.map((v) => ({
                  src: mediaSrc(slug, v.file),
                  alt: v.alt ?? v.caption,
                  caption: v.caption,
                  width: v.width,
                  height: v.height,
                }))}
              />
            ) : null}
          </section>
        );
      })}
    </>
  );
}
