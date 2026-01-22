'use client'

import { XIcon } from '@/components/icon/Icon'
import StreamingMarkdown from '@/components/markdown/StreamingMarkdown'
import { PendingAssistant, ThreadEvent } from '@/lib/chat/types'
import { RoutineValidationResult } from '@/lib/routine/validate'
import { useEffect, useRef } from 'react'
import styles from './ChatBubble.module.css'
import ChatMessage from './ChatMessage'
import CodeOutputBlock from './CodeOutputBlock'
import CopyIconButton from './CopyIconButton'
import RoutineRunValidationSummary from './routine-run/RoutineRunValidationSummary'

type RoutineOption = {
  id: string
  title: string
}

type RoutineSearchBubbleProps = {
  query: string
  routines: RoutineOption[]
  loading: boolean
  error: boolean
  onQueryChange: (value: string) => void
  onSelect: (routine: RoutineOption) => void
  onClose?: () => void
}

type RoutineSelectionBubbleProps = {
  routineId?: string
  routineTitle: string
  onEnsureRoutineLoaded?: (routineId: string) => void
  onRunRoutine?: () => void
  runLabel?: string
  runDisabled?: boolean
  runPending?: boolean
  runError?: string | null
  validationResult?: RoutineValidationResult | null
  onOpenRoutine?: () => void
  onFocusNode?: (nodeId: string) => void
}

export const Bubble = ({ e }: { e: ThreadEvent }) => {
  const role = (e.role ?? 'assistant') as 'user' | 'assistant' | 'system' | 'task' | 'routine'
  const isAssistant = role === 'assistant'

  const contentNode = isAssistant ? (
    <StreamingMarkdown text={e.content ?? ''} isStreaming={false} />
  ) : (
    e.content
  )

  const codeOutputs = isAssistant ? e.codeOutputs ?? [] : []
  const canCopy = isAssistant && !!e.content

  return (
    <div className={isAssistant ? styles.copyWrapper : undefined}>
      <ChatMessage
        role={role}
        content={contentNode}
        muted={role === 'system'}
      >
        {!!codeOutputs.length && <CodeOutputBlock chunks={codeOutputs} isStreaming={false} />}
      </ChatMessage>
      <CopyIconButton
        getText={() => e.content ?? ''}
        isVisible={canCopy}
        visibleKey={e.id}
        ariaLabel='Copy message'
      />
    </div>
  )
}

export const PendingBubble = ({ p }: { p: PendingAssistant }) => {
  // Pending assistant uses streaming markdown; final formatting + highlighting happens after stream ends.
  const codeOutputs = p.codeOutputs ?? []
  const text = p.content || (p.status === 'streaming' && codeOutputs.length === 0 ? '…' : '')

  return (
    <ChatMessage
      role='assistant'
      content={<StreamingMarkdown text={text} isStreaming={p.status === 'streaming'} />}
      muted
    >
      {!!codeOutputs.length && <CodeOutputBlock chunks={codeOutputs} isStreaming={p.status === 'streaming'} />}
    </ChatMessage>
  )
}

export const RoutineSearchBubble = (props: RoutineSearchBubbleProps) => {
  return (
    <div className={`${styles.wrapper} ${styles.routineSearchWrapper}`}>
      <div className={`${styles.content} ${styles.routineSearch}`}>
        <div className={styles.routineSearchHeader}>
          <span className={styles.routineSearchTitle}>Search routines</span>
          {props.onClose && (
            <button className={styles.routineSearchClose} type="button" onClick={props.onClose} aria-label="Close">
              <XIcon className={styles.routineSearchCloseIcon} />
            </button>
          )}
        </div>
        <input
          className={styles.routineSearchInput}
          placeholder="Find a routine…"
          type="search"
          value={props.query}
          onChange={e => props.onQueryChange(e.target.value)}
        />
        <div className={styles.routineSearchHint}>Link an existing routine to this thread.</div>

        <div className={styles.routineSearchList}>
          {props.loading && <div className={styles.routineSearchHint}>Loading routines…</div>}
          {props.error && <div className={styles.routineSearchError}>Failed to load routines.</div>}
          {!props.loading && !props.error && props.routines.length === 0 && (
            <div className={styles.routineSearchHint}>No routines yet.</div>
          )}
          {!props.loading &&
            !props.error &&
            props.routines.map(r => (
              <button
                key={r.id}
                className={styles.routineSearchRow}
                type="button"
                onClick={() => props.onSelect(r)}
              >
                <div className={styles.routineSearchRowTitle}>{r.title?.trim() || 'Untitled routine'}</div>
                <div className={styles.routineSearchSelect}>Select</div>
              </button>
            ))}
        </div>
      </div>
    </div>
  )
}

export const RoutineSelectionBubble = ({
  routineId,
  routineTitle,
  onEnsureRoutineLoaded,
  onRunRoutine,
  runLabel,
  runDisabled,
  runPending,
  runError,
  validationResult,
  onOpenRoutine,
  onFocusNode
}: RoutineSelectionBubbleProps) => {
  const ensuredRef = useRef<string | null>(null)
  useEffect(() => {
    if (!routineId || !onEnsureRoutineLoaded) return
    const alreadyEnsured = ensuredRef.current === routineId
    if (!alreadyEnsured) {
      ensuredRef.current = routineId
      onEnsureRoutineLoaded(routineId)
    }
  }, [routineId, onEnsureRoutineLoaded])

  const showRun = !!onRunRoutine
  const buttonLabel = runPending ? 'Starting…' : runLabel ?? 'Run routine'

  return (
    <div className={`${styles.wrapper} ${styles.routineSearchWrapper}`}>
      <div className={`${styles.content} ${styles.routineSelection}`}>
        <div className={styles.routineSearchHeader}>
          <span className={styles.routineSearchTitle}>{routineTitle || 'Untitled routine'}</span>
        </div>
        {showRun && (
          <div className={styles.runRow}>
            <button
              type='button'
              className={styles.runButton}
              onClick={onRunRoutine}
              disabled={runDisabled || runPending}
              title={runDisabled ? (runError || 'Fix validation errors to run this routine') : undefined}
            >
              {buttonLabel}
            </button>
            {runError && <div className={styles.runError}>{runError}</div>}
            {validationResult && validationResult.errors.length > 0 && (
              <RoutineRunValidationSummary
                result={validationResult}
                onOpenRoutine={onOpenRoutine}
                onFocusNode={onFocusNode}
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}
