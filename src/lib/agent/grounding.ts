import "server-only";

import { getAbout, getCompanies, getKnowledge, getProjects } from "@/lib/content";

/* Every number the designer has written anywhere, so generated text can be checked
   against it: a number the content never states is a made-up number. */

const norm = (n: string) => n.replace(/,/g, "").replace(/\.$/, "");

export function numbersIn(text: string) {
  return (text.match(/\d[\d,.]*/g) ?? []).map(norm);
}

export function knownNumbers() {
  const corpus = [
    getAbout().raw,
    ...getKnowledge().map((k) => k.raw),
    ...getCompanies().map((c) => c.raw),
    ...getProjects().map((p) => p.raw),
  ].join("\n");
  return new Set(numbersIn(corpus));
}

/** Numbers in `text` that appear nowhere in the content. */
export function ungroundedNumbers(text: string, known = knownNumbers()) {
  return [...new Set(numbersIn(text))].filter((n) => !known.has(n));
}
