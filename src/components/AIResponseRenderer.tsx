"use client";

import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy } from "lucide-react";
import { safeLink, sanitizeAnswer } from "@/lib/ai-guards";

interface AIResponseRendererProps {
  content: string;
}

export default function AIResponseRenderer({ content }: AIResponseRendererProps) {
  // Pre-clean content to handle any edge cases
  const sanitizedContent = sanitizeAnswer(content || "");

  return (
    <div className="ai-markdown-renderer text-sm sm:text-[15px] text-zinc-100 leading-relaxed font-sans max-w-none break-words">
      <ReactMarkdown
        skipHtml
        disallowedElements={["img", "iframe", "script", "object", "embed"]}
        urlTransform={safeLink}
        remarkPlugins={[remarkGfm]}
        components={{
          // Headings
          h1: ({ children }) => (
            <h1 className="text-base sm:text-lg font-bold text-white mt-4 mb-2 pb-1.5 border-b border-white/10 flex items-center gap-1.5">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-sm sm:text-base font-bold text-emerald-400 mt-3.5 mb-2 flex items-center gap-1.5 tracking-tight">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-sm sm:text-[15px] font-semibold text-zinc-100 mt-3 mb-1.5 tracking-tight">
              {children}
            </h3>
          ),
          h4: ({ children }) => (
            <h4 className="text-sm font-semibold text-zinc-300 mt-2 mb-1">
              {children}
            </h4>
          ),

          // Paragraphs
          p: ({ children }) => (
            <p className="mb-3 last:mb-0 leading-relaxed text-zinc-200 text-sm sm:text-[15px]">
              {children}
            </p>
          ),

          // Emphasis
          strong: ({ children }) => (
            <strong className="font-semibold text-white">
              {children}
            </strong>
          ),
          em: ({ children }) => (
            <em className="italic text-zinc-300">
              {children}
            </em>
          ),

          // Lists
          ul: ({ children }) => (
            <ul className="list-disc list-outside ml-5 mb-3 space-y-1.5 text-zinc-200 text-sm sm:text-[15px]">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal list-outside ml-5 mb-3 space-y-1.5 text-zinc-200 text-sm sm:text-[15px]">
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li className="leading-relaxed pl-1 text-sm sm:text-[15px]">
              {children}
            </li>
          ),

          // Responsive GFM Tables
          table: ({ children }) => (
            <div className="my-3 overflow-x-auto rounded-xl border border-white/15 bg-zinc-950/90 shadow-md">
              <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[320px]">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-[#181a20] border-b border-white/15 text-zinc-300 font-semibold uppercase tracking-wider text-[11px] sm:text-xs">
              {children}
            </thead>
          ),
          tbody: ({ children }) => (
            <tbody className="divide-y divide-white/10">
              {children}
            </tbody>
          ),
          tr: ({ children }) => (
            <tr className="hover:bg-white/5 transition-colors">
              {children}
            </tr>
          ),
          th: ({ children }) => (
            <th className="py-2.5 px-3 font-semibold text-zinc-100 whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="py-2.5 px-3 text-zinc-300 leading-relaxed align-top">
              {children}
            </td>
          ),

          // Blockquotes
          blockquote: ({ children }) => (
            <blockquote className="my-2.5 pl-3 border-l-2 border-emerald-500 bg-emerald-950/20 py-2 pr-3 rounded-r-lg text-xs sm:text-sm italic text-zinc-300">
              {children}
            </blockquote>
          ),

          // Code blocks & Inline code
          code: ({ node, className, children, ...props }: any) => {
            const isInline = !node || node?.position?.start?.line === node?.position?.end?.line && !String(children).includes("\n");
            const match = /language-(\w+)/.exec(className || "");
            const language = match ? match[1] : "";

            if (isInline) {
              return (
                <code
                  className="px-1.5 py-0.5 rounded bg-zinc-800/90 text-emerald-300 font-mono text-xs sm:text-sm border border-white/10"
                  {...props}
                >
                  {children}
                </code>
              );
            }

            return <CodeBlock language={language} code={String(children).replace(/\n$/, "")} />;
          },

          // Safe Links
          a: ({ href, children }) => {
            // Block unsafe schemes like javascript:
            const safeHref = href ? safeLink(href) : "";
            return (
              <a
                href={safeHref}
                target={safeHref.startsWith("http") ? "_blank" : undefined}
                rel={safeHref.startsWith("http") ? "noopener noreferrer" : undefined}
                className="text-emerald-400 hover:text-emerald-300 underline underline-offset-2 transition-colors font-medium"
              >
                {children}
              </a>
            );
          },

          // Horizontal rule
          hr: () => <hr className="my-3 border-t border-white/10" />
        }}
      >
        {sanitizedContent}
      </ReactMarkdown>
    </div>
  );
}

// Separate Code Block Component with Copy Action
function CodeBlock({ language, code }: { language?: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-3 rounded-xl border border-white/10 bg-[#0d0e12] overflow-hidden shadow-inner">
      <div className="px-3 py-1.5 bg-[#14151a] border-b border-white/10 flex justify-between items-center text-[10px] text-zinc-400 font-mono">
        <span>{language || "code"}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 hover:text-white transition px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10"
          title="Copy code"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-[11px] font-mono text-zinc-200 leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}
