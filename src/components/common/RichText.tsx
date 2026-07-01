import { Fragment, type CSSProperties, type ReactNode } from "react";

/**
 * Render plain text that may contain **highlighted** spans using `**word**`
 * syntax. The highlighted span gets `highlightClassName` (default
 * `text-gradient`). All other formatting is ignored — admins can only
 * change the words, not styling.
 */
export function RichText({
  text,
  highlightClassName = "text-gradient",
  highlightStyle,
}: {
  text: string | undefined | null;
  highlightClassName?: string;
  highlightStyle?: CSSProperties;
}): ReactNode {
  if (!text) return null;
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className={highlightClassName} style={highlightStyle}>
            {part}
          </span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      )}
    </>
  );
}