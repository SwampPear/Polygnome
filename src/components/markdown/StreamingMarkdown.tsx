"use client"

import ReactMarkdown from "react-markdown"
import type { Components } from "react-markdown"
import remarkGfm from "remark-gfm"
import type { ComponentPropsWithoutRef } from "react"
import { memo, useEffect, useMemo, useState } from "react"
import { highlightCode } from "./highlight"
import styles from "./StreamingMarkdown.module.css"
import { CopyIcon } from "@/components/icon/Icon"

type StreamingMarkdownProps = {
  text: string
  isStreaming: boolean
  className?: string
}

type LinkProps = ComponentPropsWithoutRef<"a"> & { node?: unknown }
type CodeProps = ComponentPropsWithoutRef<"code"> & { inline?: boolean; node?: unknown }

const STREAM_DEBOUNCE_MS = 45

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

        const [copied, setCopied] = useState(false)

        useEffect(() => {
          if (!copied) return
          const timer = window.setTimeout(() => setCopied(false), 1200)
          return () => window.clearTimeout(timer)
        }, [copied])

        const handleCopy = async () => {
          try {
            await navigator?.clipboard?.writeText(raw)
            setCopied(true)
          } catch {
            setCopied(false)
          }
        }

        if (isStreaming) {
          return (
            <div className={styles.codeBlockWrapper}>
              <button
                type="button"
                className={[styles.codeBlockCopyButton, copied ? styles.codeBlockCopyButtonCopied : ""]
                  .filter(Boolean)
                  .join(" ")}
                onClick={handleCopy}
                aria-label="Copy code"
              >
                <CopyIcon className={styles.codeBlockCopyIcon} />
              </button>
              <pre className={styles.codeBlock}>
                <code className={styles.codeBlockInner}>{raw}</code>
              </pre>
            </div>
          )
        }

        const highlighted = highlightCode(raw)

        return (
          <div className={styles.codeBlockWrapper}>
            <button
              type="button"
              className={[styles.codeBlockCopyButton, copied ? styles.codeBlockCopyButtonCopied : ""]
                .filter(Boolean)
                .join(" ")}
              onClick={handleCopy}
              aria-label="Copy code"
            >
              <CopyIcon className={styles.codeBlockCopyIcon} />
            </button>
            <pre className={styles.codeBlock}>
              <code
                className={[styles.codeBlockInner, language ? `language-${language}` : ""]
                  .filter(Boolean)
                  .join(" ")}
                {...props}
                dangerouslySetInnerHTML={{ __html: highlighted }}
              />
            </pre>
          </div>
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
