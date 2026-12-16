import { KIT_TITLE } from "@/components/ds/kit/kit-row";
import { cn } from "@/lib/utils";

import { BlockFrame } from "./block-frame";
import type { BlockOf } from "./schema";

export function TableBlock({ block }: { block: BlockOf<"table"> }) {
  return (
    <BlockFrame>
      {block.title ? <h3 className={cn(KIT_TITLE, "mb-d-3 truncate")}>{block.title}</h3> : null}
      <div className="-mx-1 overflow-x-auto">
        <table className="w-full border-collapse text-[13px] leading-5">
          <thead>
            <tr className="border-border border-b">
              {block.columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn(
                    "kit-small text-muted-foreground h-8 px-1 align-middle font-medium whitespace-nowrap",
                    c.align === "right" ? "text-right" : "text-left",
                  )}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-border/60 divide-y">
            {block.rows.map((row, i) => (
              <tr key={i}>
                {block.columns.map((c, j) => (
                  <td
                    key={c.key}
                    className={cn(
                      "px-1 py-2 align-top",
                      j === 0 ? "text-foreground font-semibold" : "text-muted-foreground",
                      c.align === "right" && "text-right tabular-nums",
                    )}
                  >
                    {row[c.key] ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </BlockFrame>
  );
}
