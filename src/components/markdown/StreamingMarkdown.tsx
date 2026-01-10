"use client"

import ReactMarkdown from "react-markdown"
import type { Components } from "react-markdown"
import remarkGfm from "remark-gfm"
import type { ComponentPropsWithoutRef } from "react"
import { memo, useEffect, useMemo, useState } from "react"
import styles from "./StreamingMarkdown.module.css"

type StreamingMarkdownProps = {
  text: string
  isStreaming: boolean
  className?: string
}

type LinkProps = ComponentPropsWithoutRef<"a"> & { node?: unknown }
type CodeProps = ComponentPropsWithoutRef<"code"> & { inline?: boolean; node?: unknown }

const STREAM_DEBOUNCE_MS = 45

const KEYWORDS = [
  "const",
  "let",
  "var",
  "function",
  "return",
  "if",
  "else",
  "for",
  "while",
  "do",
  "switch",
  "case",
  "break",
  "continue",
  "class",
  "new",
  "import",
  "from",
  "export",
  "default",
  "extends",
  "implements",
  "interface",
  "public",
  "private",
  "protected",
  "async",
  "await",
  "try",
  "catch",
  "finally",
  "throw",
  "yield",
  "def",
  "self",
  "lambda",
  "package",
  "func",
  "struct",
  "type",
  "map",
  "make",
  "chan",
  "select",
  "defer",
  "go",
  "trait",
  "impl",
  "mut",
  "ref",
  "match",
  "enum",
  "use",
  "mod",
  "where",
  "true",
  "false",
  "null",
  "undefined",
  "nil",
  "None"
]

const KEYWORD_SET = new Set(KEYWORDS)
const KEYWORD_PATTERN = KEYWORDS.join("|")

const TOKEN_REGEX = new RegExp(
  [
    "/\\*[\\s\\S]*?\\*/",
    "//[^\\n]*",
    "#[^\\n]*",
    "\"(?:\\\\.|[^\"\\\\])*\"",
    "'(?:\\\\.|[^'\\\\])*'",
    "`(?:\\\\.|[^`\\\\])*`",
    "\\b\\d+(?:\\.\\d+)?\\b",
    `\\b(?:${KEYWORD_PATTERN})\\b`
  ].join("|"),
  "g"
)

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;")

const highlightCode = (code: string) => {
  let output = ""
  let lastIndex = 0
  let match: RegExpExecArray | null

  TOKEN_REGEX.lastIndex = 0

  while ((match = TOKEN_REGEX.exec(code))) {
    const token = match[0]
    const start = match.index

    output += escapeHtml(code.slice(lastIndex, start))

    let className = ""
    if (token.startsWith("/*") || token.startsWith("//") || token.startsWith("#")) {
      className = "comment"
    } else if (token.startsWith("\"") || token.startsWith("'") || token.startsWith("`")) {
      className = "string"
    } else if (/^\d/.test(token)) {
      className = "number"
    } else if (KEYWORD_SET.has(token)) {
      className = "keyword"
    }

    if (className) {
      output += `<span class=\"token ${className}\">${escapeHtml(token)}</span>`
    } else {
      output += escapeHtml(token)
    }

    lastIndex = start + token.length
  }

  output += escapeHtml(code.slice(lastIndex))
  return output
}

const isSafeHref = (href?: string) => {
  if (!href) return false
  const value = href.trim().toLowerCase()
  if (value.startsWith("#")) return true
  if (value.startsWith("/")) return true
  if (value.startsWith("./") || value.startsWith("../")) return true
  if (value.startsWith("mailto:")) return true
  if (value.startsWith("tel:")) return true
  if (value.startsWith("http://") || value.startsWith("https://")) return true
  return false
}

const isExternalHref = (href: string) =>
  href.startsWith("http://") || href.startsWith("https://")

const StreamingMarkdown = ({ text, isStreaming, className }: StreamingMarkdownProps) => {
  const [debouncedText, setDebouncedText] = useState(text)

  useEffect(() => {
    // While streaming, debounce markdown parsing so we do not re-render on every token.
    // When streaming ends, we render the final markdown and enable syntax highlighting.
    if (!isStreaming) {
      setDebouncedText(text)
      return
    }

    const handle = window.setTimeout(() => {
      setDebouncedText(text)
    }, STREAM_DEBOUNCE_MS)

    return () => window.clearTimeout(handle)
  }, [text, isStreaming])

  const markdownText = isStreaming ? debouncedText : text

  const components = useMemo<Components>(() => {
    return {
      a: ({ href, children, node, ...props }: LinkProps) => {
        const safeHref = isSafeHref(href) ? href : undefined
        const isExternal = safeHref ? isExternalHref(safeHref) : false

        return (
          <a
            href={safeHref}
            className={styles.link}
            target={isExternal ? "_blank" : undefined}
            rel={isExternal ? "noreferrer noopener" : undefined}
            {...props}
          >
            {children}
          </a>
        )
      },
      code: ({ inline, className: codeClassName, children, node, ...props }: CodeProps) => {
        const raw = String(children ?? "").replace(/\n$/, "")
        const match = /language-(\w+)/.exec(codeClassName ?? "")
        const language = match?.[1]

        if (inline) {
          return (
            <code className={styles.inlineCode} {...props}>
              {children}
            </code>
          )
        }

        if (isStreaming) {
          return (
            <pre className={styles.codeBlock}>
              <code className={styles.codeBlockInner}>{raw}</code>
            </pre>
          )
        }

        const highlighted = highlightCode(raw)

        return (
          <pre className={styles.codeBlock}>
            <code
              className={[styles.codeBlockInner, language ? `language-${language}` : ""]
                .filter(Boolean)
                .join(" ")}
              {...props}
              dangerouslySetInnerHTML={{ __html: highlighted }}
            />
          </pre>
        )
      }
    }
  }, [isStreaming])

  return (
    <ReactMarkdown
      className={[styles.markdown, className ?? ""].filter(Boolean).join(" ")}
      remarkPlugins={[remarkGfm]}
      skipHtml
      components={components}
    >
      {markdownText}
    </ReactMarkdown>
  )
}

export default memo(StreamingMarkdown)
