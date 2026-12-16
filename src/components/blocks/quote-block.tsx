import type { BlockOf } from "./schema";

export function QuoteBlock({ block }: { block: BlockOf<"quote"> }) {
  return (
    <figure className="border-primary flex min-w-0 flex-col gap-2 border-l-2 py-1 pl-5">
      <blockquote className="font-display text-foreground text-[20px] leading-7 font-medium text-pretty">
        {block.text}
      </blockquote>
      {block.attribution ? (
        <figcaption className="kit-small text-muted-foreground">{block.attribution}</figcaption>
      ) : null}
    </figure>
  );
}
