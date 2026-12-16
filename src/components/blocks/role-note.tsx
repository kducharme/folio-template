import { withArrows } from "@/components/ds/arrow-text";

/** On a project card for someone the designer invited about a role: one line on why
 *  this project matters for that role. */
export function RoleNote({ note }: { note: string }) {
  return (
    <p className="bg-muted text-foreground rounded-md px-3 py-2 text-[13px] leading-5 text-pretty">
      <span className="font-semibold">For this role: </span>
      {withArrows(note)}
    </p>
  );
}
