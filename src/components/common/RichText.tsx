import { Fragment, type ReactNode } from "react";

/**
 * Render plain text that may contain **highlighted** spans using `**word**`
 * syntax. The highlighted span gets `highlightClassName` (default
 * `text-gradient`). All other formatting is ignored — admins can only
 * change the words, not styling.
 */
export function RichText({
  text,
  highlightClassName = "text-gradient",
}: {
  text: string | undefined | null;
  highlightClassName?: string;
}): ReactNode {
  if (!text) return null;
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className={highlightClassName}>
            {part}
          </span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      )}
    </>
  );
}