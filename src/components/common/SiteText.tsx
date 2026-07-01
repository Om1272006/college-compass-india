import type { CSSProperties } from "react";
import { useSiteContent } from "@/hooks/useSiteContent";
import { RichText } from "@/components/common/RichText";
import type { SiteContentKey } from "@/lib/siteContent";

/**
 * Renders admin-editable site content with optional per-field style
 * overrides (color + font size + highlight color). Falls back to the
 * default text/styles when the admin hasn't customised the field.
 */
export function SiteText({
  contentKey,
  highlight = false,
  defaultHighlightClassName = "text-gradient",
  as: Tag = "span",
  className,
}: {
  contentKey: SiteContentKey;
  highlight?: boolean;
  defaultHighlightClassName?: string;
  as?: keyof JSX.IntrinsicElements;
  className?: string;
}) {
  const { get, getStyle } = useSiteContent();
  const text = get(contentKey);
  const style = getStyle(contentKey);

  const wrapperStyle: CSSProperties = {};
  if (style.color) wrapperStyle.color = style.color;
  if (style.size) wrapperStyle.fontSize = `${style.size}px`;

  const highlightStyle: CSSProperties | undefined = style.highlightColor
    ? { color: style.highlightColor, background: "none", WebkitTextFillColor: style.highlightColor }
    : undefined;

  return (
    <Tag className={className} style={wrapperStyle}>
      {highlight ? (
        <RichText
          text={text}
          highlightClassName={
            highlightStyle ? "font-inherit" : defaultHighlightClassName
          }
          highlightStyle={highlightStyle}
        />
      ) : (
        text
      )}
    </Tag>
  );
}