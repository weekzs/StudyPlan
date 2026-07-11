import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from "react";

type Props = {
  text: string;
  className?: string;
  onNavigate?: (href: string) => void;
};

function isInternalHref(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//");
}

function MarkdownLink({
  href = "",
  onNavigate,
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  onNavigate?: (href: string) => void;
  children?: ReactNode;
}) {
  const internal = isInternalHref(href);

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (
      !internal ||
      !onNavigate ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    event.preventDefault();
    onNavigate(href);
  }

  return (
    <a
      {...props}
      className="font-medium text-blue-700 underline decoration-blue-300 underline-offset-2 transition hover:text-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2"
      href={href}
      onClick={handleClick}
      rel={internal ? undefined : "noopener noreferrer"}
      target={internal ? undefined : "_blank"}
    >
      {children}
    </a>
  );
}

export function MarkdownText({ text, className = "", onNavigate }: Props) {
  if (!text.trim()) return null;

  return (
    <div className={`markdown-body break-words text-sm leading-6 text-slate-600 ${className}`}>
      <ReactMarkdown
        rehypePlugins={[rehypeSanitize]}
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ children, href, ...props }) => (
            <MarkdownLink href={href} onNavigate={onNavigate} {...props}>
              {children}
            </MarkdownLink>
          ),
          h1: ({ children }) => (
            <h1 className="mb-2 mt-3 text-lg font-bold text-slate-950">{children}</h1>
          ),
          h2: ({ children }) => (
            <h2 className="mb-2 mt-3 text-base font-bold text-slate-950">{children}</h2>
          ),
          h3: ({ children }) => (
            <h3 className="mb-1.5 mt-2.5 text-sm font-bold text-slate-950">{children}</h3>
          ),
          p: ({ children }) => <p className="my-1.5 whitespace-pre-wrap">{children}</p>,
          ul: ({ children }) => <ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>,
          ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>,
          li: ({ children }) => <li className="pl-1">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-l-2 border-slate-300 pl-3 text-slate-500">
              {children}
            </blockquote>
          ),
          code: ({ children, className: codeClassName }) => {
            const inline = !codeClassName;
            if (inline) {
              return (
                <code className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[0.92em] font-semibold text-slate-800">
                  {children}
                </code>
              );
            }
            return <code className={codeClassName}>{children}</code>;
          },
          pre: ({ children }) => (
            <pre className="my-2 overflow-x-auto rounded-lg bg-slate-950 px-3 py-2 text-xs leading-5 text-slate-100">
              {children}
            </pre>
          ),
          table: ({ children }) => (
            <div className="my-2 overflow-x-auto rounded-lg border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-xs">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="bg-slate-50 px-2 py-1.5 text-left font-semibold text-slate-700">
              {children}
            </th>
          ),
          td: ({ children }) => <td className="border-t border-slate-100 px-2 py-1.5">{children}</td>,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
