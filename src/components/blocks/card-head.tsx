import { CompanyLogo } from "@/components/ds/company-logo";
import { Pill, type PillTone } from "@/components/ds/pill";

/** The top row of a project card: the company logo (a 36px tile with a 16px
 *  mark) on its own row, the project's one or two badges on the right, each
 *  in its category's color. */
export function CardHead({ logo, company, badges = [] }: { logo?: string; company: string; badges?: string[] }) {
  if (!logo && !badges.length) return null;
  return (
    <div className="flex min-w-0 items-start justify-between gap-3">
      {logo ? <CompanyLogo src={logo} company={company} size={36} mark={16} /> : <span />}
      {badges.length ? (
        <div className="flex min-w-0 flex-wrap justify-end gap-1.5">
          {badges.map((b) => (
            <Pill key={b} variant="status-dot" tone={badgeTone(b)} size="md">
              {b}
            </Pill>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** A badge's color says what kind of work it is, the same everywhere: plum for
 *  AI and agents, teal for zero to one, cobalt for platforms and data, clay
 *  for strategy and research. Anything else is neutral. None of them carries
 *  a status (green, amber and red are for states). */
export function badgeTone(badge: string): PillTone {
  if (/\b(AI|Agents?)\b/i.test(badge)) return "plum";
  if (/0\s*→\s*1|zero to one/i.test(badge)) return "teal";
  if (/\b(Platform|Data)\b/i.test(badge)) return "cobalt";
  if (/\b(Strategy|Research|Vision)\b/i.test(badge)) return "clay";
  return "neutral";
}

/** A block's badges, from the list or the single badge older threads saved. */
export const badgesOf = (b: { badges?: string[]; badge?: string }) => b.badges ?? (b.badge ? [b.badge] : []);
