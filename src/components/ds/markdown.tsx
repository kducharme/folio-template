"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { SourceChip } from "@/components/blocks/sources";
import { withArrows } from "@/components/ds/arrow-text";
import { cn } from "@/lib/utils";

/** Close a marker the stream has opened but not yet closed, so a half-written
 *  `**bold` doesn't flash as literal asterisks. */
function balanceMarkers(text: string): string {
  if (text.includes("```")) return text;
  let out = text;
  for (const marker of ["**", "`"]) {
    if ((out.split(marker).length - 1) % 2 === 1) out += marker;
  }
  return out;
}

export function Markdown({
  children,
  streaming = false,
  className,
}: {
  children: string;
  streaming?: boolean;
  className?: string;
}) {
  const text = streaming ? balanceMarkers(children) : children;
  return (
    <div className={cn("chat-markdown text-foreground min-w-0 break-words", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        /* Keep src: links (citations) instead of stripping them as unsafe. */
        urlTransform={(url) => {
          if (url.startsWith("src:")) return url;
          const lower = url.trim().toLowerCase();
          if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("vbscript:")) return "";
          return url;
        }}
        components={{
          h1: ({ children: c }) => <h1 className="kit-h1">{withArrows(c)}</h1>,
          h2: ({ children: c }) => <h2 className="kit-h2">{withArrows(c)}</h2>,
          h3: ({ children: c }) => <h3 className="kit-h3">{withArrows(c)}</h3>,
          p: ({ children: c }) => <p className="kit-p">{withArrows(c)}</p>,
          li: ({ children: c }) => <li className="kit-p">{withArrows(c)}</li>,
          strong: ({ children: c }) => <strong>{withArrows(c)}</strong>,
          a: ({ href, children: c }) => {
            if (href?.startsWith("src:")) return <SourceChip id={href.slice(4)}>{c}</SourceChip>;
            const internal = href?.startsWith("/");
            return (
              <a href={href} {...(internal ? {} : { target: "_blank", rel: "noreferrer" })}>
                {c}
              </a>
            );
          },
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
