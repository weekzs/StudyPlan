import { memo, type MouseEvent } from "react";

type Props = {
  text: string;
  className?: string;
  linkClassName?: string;
  onNavigate?: (href: string) => void;
};

const LINK_PATTERN =
  /https?:\/\/[^\s<>"']+|\/(?:books\/[^\s<>"']+|day|trail|calendar|notes|habits|timeline)(?:\?[^\s<>"']+)?/g;
const TRAILING_PUNCTUATION = ".,!?;:，。！？；：、)]}）】》";

function splitTrailingPunctuation(value: string) {
  let link = value;
  let trailing = "";
  while (link.length > 0 && TRAILING_PUNCTUATION.includes(link.at(-1) ?? "")) {
    trailing = `${link.at(-1)}${trailing}`;
    link = link.slice(0, -1);
  }
  return { link, trailing };
}

function isExternalHref(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

function canHandleClientNavigation(event: MouseEvent<HTMLAnchorElement>) {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

export const LinkifiedText = memo(function LinkifiedText({
  text,
  className = "",
  linkClassName = "font-semibold text-blue-700 underline decoration-blue-300 underline-offset-2 transition hover:text-blue-900 hover:decoration-blue-500",
  onNavigate,
}: Props) {
  if (!text) return null;

  const parts: Array<{ kind: "text"; value: string } | { kind: "link"; href: string; text: string }> =
    [];
  let lastIndex = 0;

  for (const match of text.matchAll(LINK_PATTERN)) {
    const raw = match[0];
    const index = match.index ?? 0;
    if (index > lastIndex) {
      parts.push({ kind: "text", value: text.slice(lastIndex, index) });
    }

    const { link, trailing } = splitTrailingPunctuation(raw);
    if (link) {
      parts.push({ kind: "link", href: link, text: link });
    }
    if (trailing) {
      parts.push({ kind: "text", value: trailing });
    }
    lastIndex = index + raw.length;
  }

  if (lastIndex < text.length) {
    parts.push({ kind: "text", value: text.slice(lastIndex) });
  }

  return (
    <span className={className}>
      {parts.map((part, index) => {
        if (part.kind === "text") {
          return <span key={`${index}-text`}>{part.value}</span>;
        }

        const external = isExternalHref(part.href);
        return (
          <a
            className={linkClassName}
            href={part.href}
            key={`${index}-link`}
            onClick={(event) => {
              if (external || !onNavigate || !canHandleClientNavigation(event)) return;
              event.preventDefault();
              onNavigate(part.href);
            }}
            rel={external ? "noopener noreferrer" : undefined}
            target={external ? "_blank" : undefined}
          >
            {part.text}
          </a>
        );
      })}
    </span>
  );
});
