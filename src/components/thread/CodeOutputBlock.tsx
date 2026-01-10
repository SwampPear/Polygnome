"use client"

import { memo, useCallback, useEffect, useMemo, useState } from "react"
import { CopyIcon } from "@/components/icon/Icon"
import { highlightCode } from "@/components/markdown/highlight"
import type { CodeOutputChunk } from "@/lib/chat/types"
import styles from "./CodeOutputBlock.module.css"

type CodeOutputBlockProps = {
  chunks: CodeOutputChunk[]
  isStreaming: boolean
  className?: string
}

const prefixStderrLines = (text: string) => {
  if(!text) return ""
  return text
    .split("\n")
    .map(line => `stderr | ${line}`)
    .join("\n")
}

const buildOutputText = (chunks: CodeOutputChunk[]) => {
  return chunks
    .map(chunk => {
      const text = typeof chunk.text === "string" ? chunk.text : ""
      if(!text) return ""
      if(chunk.stream === "stderr") return prefixStderrLines(text)
      return text
    })
    .join("")
}

const CodeOutputBlock = ({ chunks, isStreaming, className }: CodeOutputBlockProps) => {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if(!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1200)
    return () => window.clearTimeout(timer)
  }, [copied])

  const { outputText, streamLabel, language } = useMemo(() => {
    let hasStdout = false
    let hasStderr = false
    let lang = ""

    chunks.forEach(chunk => {
      if(chunk.stream === "stdout") hasStdout = true
      if(chunk.stream === "stderr") hasStderr = true
      if(!lang && chunk.lang) lang = chunk.lang
    })

    const streamLabel = hasStdout && hasStderr ? "stdout+stderr" : hasStderr ? "stderr" : hasStdout ? "stdout" : ""

    return {
      outputText: buildOutputText(chunks),
      streamLabel,
      language: lang || "text"
    }
  }, [chunks])

  const handleCopy = useCallback(async () => {
    if(!outputText) return
    try {
      await navigator?.clipboard?.writeText(outputText)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }, [outputText])

  const shouldHighlight = !isStreaming && language !== "text"
  const highlighted = shouldHighlight ? highlightCode(outputText) : ""

  return (
    <div className={[styles.wrapper, className ?? ""].filter(Boolean).join(" ")}>
      <div className={styles.header}>
        <div className={styles.titleRow}>
          <span className={styles.title}>Output</span>
          {streamLabel && <span className={styles.streamBadge}>{streamLabel}</span>}
        </div>
        <button
          type="button"
          className={[styles.copyButton, copied ? styles.copyButtonCopied : ""].filter(Boolean).join(" ")}
          onClick={handleCopy}
          aria-label="Copy output"
        >
          <CopyIcon className={styles.copyIcon} />
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <div className={styles.body}>
        <pre className={styles.pre}>
          {shouldHighlight ? (
            <code
              className={[styles.code, `language-${language}`].filter(Boolean).join(" ")}
              dangerouslySetInnerHTML={{ __html: highlighted }}
            />
          ) : (
            <code className={styles.code}>{outputText}</code>
          )}
        </pre>
      </div>
    </div>
  )
}

export default memo(CodeOutputBlock)
