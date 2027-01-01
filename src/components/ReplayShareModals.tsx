import { useEffect, useMemo, useRef, useState } from 'react';
import { formatReplayText } from '../replay/replayRecorder';
import { renderReplayToPngBlob } from '../replay/replayPngExporter';
import {
  buildReplayTextFileContent,
  buildShortReplayShareUrl,
  encodeReplayPayload,
  extractReplayPayloadFromInput,
  fetchReplayFromServer,
  formatReplayFilename,
  getReplayGameVersion,
  isShortReplayId,
  parseReplayFromInput,
  saveReplayToServer,
} from '../replay/replaySerialization';
import type { ReplayData } from '../replay/replayTypes';
import { playUiError, playUiPopupEnter, playUiPopupLeave, playUiTabSelect } from '../utils/audio';

function BackArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}

function downloadBlobData(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyClipboardText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fallback below */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function SaveReplayModal({
  replay,
  onBackToSettings,
  onClose,
  onShowToast,
}: {
  replay: ReplayData;
  onBackToSettings: () => void;
  onClose: () => void;
  onShowToast?: (msg: string) => void;
}) {
  const previewText = useMemo(() => formatReplayText(replay), [replay]);
  const [exportingPng, setExportingPng] = useState(false);
  const [exportingTxt, setExportingTxt] = useState(false);
  const [savingLink, setSavingLink] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{ kind: 'ok' | 'warn'; text: string } | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    playUiPopupEnter();
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        playUiPopupLeave();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const scheduleResetCopied = () => {
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => {
      setCopiedText(false);
      setCopiedLink(false);
      copiedTimerRef.current = null;
    }, 2200);
  };

  const handleClose = () => {
    playUiPopupLeave();
    onClose();
  };

  const handleBack = () => {
    playUiTabSelect();
    onBackToSettings();
  };

  const handleSavePng = async () => {
    if (exportingPng) return;
    playUiTabSelect();
    setExportingPng(true);
    setStatusNotice(null);
    try {
      const blob = await renderReplayToPngBlob(replay);
      if (!blob) {
        playUiError();
        setStatusNotice({ kind: 'warn', text: 'Could not render replay image. Try again.' });
        onShowToast?.('Could not export replay PNG.');
        return;
      }
      const filename = formatReplayFilename(replay, 'png');
      downloadBlobData(filename, blob);
      setStatusNotice({ kind: 'ok', text: `Saved ${filename}` });
      onShowToast?.(`Saved ${filename}`);
    } catch {
      playUiError();
      setStatusNotice({ kind: 'warn', text: 'Could not export replay PNG.' });
      onShowToast?.('Could not export replay PNG.');
    } finally {
      setExportingPng(false);
    }
  };

  const handleSaveTxt = async () => {
    if (exportingTxt) return;
    playUiTabSelect();
    setExportingTxt(true);
    setStatusNotice(null);
    try {
      const payload = await encodeReplayPayload(replay);
      const content = buildReplayTextFileContent(replay, payload);
      const filename = formatReplayFilename(replay, 'txt');
      downloadBlobData(filename, new Blob([content], { type: 'text/plain;charset=utf-8' }));
      setStatusNotice({ kind: 'ok', text: `Saved ${filename}` });
      onShowToast?.(`Saved ${filename}`);
    } catch {
      playUiError();
      setStatusNotice({ kind: 'warn', text: 'Could not save replay text file.' });
      onShowToast?.('Could not save replay text file.');
    } finally {
      setExportingTxt(false);
    }
  };

  const handleCopyText = async () => {
    playUiTabSelect();
    try {
      const payload = await encodeReplayPayload(replay);
      const content = buildReplayTextFileContent(replay, payload);
      const ok = await copyClipboardText(content);
      if (!ok) {
        playUiError();
        setStatusNotice({ kind: 'warn', text: 'Clipboard blocked — use "Save as text file" instead.' });
        onShowToast?.('Could not copy replay text.');
        return;
      }
      setCopiedLink(false);
      setCopiedText(true);
      setStatusNotice({ kind: 'ok', text: 'Copied!' });
      scheduleResetCopied();
    } catch {
      playUiError();
      setStatusNotice({ kind: 'warn', text: 'Could not copy replay text.' });
      onShowToast?.('Could not copy replay text.');
    }
  };

  const handleCopyLink = async () => {
    if (savingLink) return;
    playUiTabSelect();
    setSavingLink(true);
    setStatusNotice(null);
    try {
      const payload = await encodeReplayPayload(replay);
      const saved = await saveReplayToServer(payload, getReplayGameVersion(replay));
      if (!saved.ok) {
        playUiError();
        setCopiedText(false);
        setCopiedLink(false);
        const msg =
          saved.status === 413
            ? 'Replay is too large for a link — please use "Save as text file" instead.'
            : 'Could not create a shareable link right now — please use "Save as text file" instead.';
        setStatusNotice({ kind: 'warn', text: msg });
        onShowToast?.(msg);
        return;
      }

      const url = buildShortReplayShareUrl(window.location.origin, window.location.pathname, saved.id);
      const ok = await copyClipboardText(url);
      if (!ok) {
        playUiError();
        setStatusNotice({ kind: 'warn', text: 'Could not copy link to clipboard.' });
        onShowToast?.('Could not copy replay link.');
        return;
      }
      setCopiedText(false);
      setCopiedLink(true);
      setStatusNotice({ kind: 'ok', text: 'Copied replay link!' });
      scheduleResetCopied();
    } catch {
      playUiError();
      setStatusNotice({ kind: 'warn', text: 'Could not build replay link.' });
      onShowToast?.('Could not build replay link.');
    } finally {
      setSavingLink(false);
    }
  };

  return (
    <div
      className="modal-backdrop audio-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Save Replay"
      data-testid="save-replay-modal"
      onClick={handleClose}
    >
      <div className="match-menu-box save-replay-modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="match-menu-head save-replay-head">
          <div className="save-replay-title-group">
            <button
              type="button"
              className="match-menu-close save-replay-back-btn"
              data-testid="btn-save-replay-back"
              aria-label="Back to Settings"
              title="Back to Settings"
              onClick={handleBack}
            >
              <BackArrowIcon />
            </button>
            <h2>Save Replay</h2>
          </div>
        </div>

        <pre
          className="save-replay-preview"
          data-testid="save-replay-preview"
          aria-label="Readable replay summary"
        >
          {previewText}
        </pre>

        {statusNotice && (
          <div
            className={`save-replay-status ${statusNotice.kind === 'warn' ? 'is-warn' : 'is-ok'}`}
            data-testid="save-replay-status"
            role="status"
          >
            {statusNotice.text}
          </div>
        )}

        <div className="save-replay-actions">
          <button
            type="button"
            className="match-menu-btn is-primary"
            data-testid="btn-export-png"
            disabled={exportingPng}
            onClick={() => void handleSavePng()}
          >
            {exportingPng ? 'Rendering PNG…' : 'Save as PNG'}
          </button>

          <button
            type="button"
            className="match-menu-btn is-secondary"
            data-testid="btn-export-txt"
            disabled={exportingTxt}
            onClick={() => void handleSaveTxt()}
          >
            {exportingTxt ? 'Saving…' : 'Save as text file'}
          </button>

          <button
            type="button"
            className="match-menu-btn is-secondary"
            data-testid="btn-copy-replay-text"
            onClick={() => void handleCopyText()}
          >
            {copiedText ? 'Copied!' : 'Copy text file'}
          </button>

          <button
            type="button"
            className="match-menu-btn is-secondary"
            data-testid="btn-copy-replay-link"
            disabled={savingLink}
            onClick={() => void handleCopyLink()}
          >
            {savingLink ? 'Creating link…' : copiedLink ? 'Copied!' : 'Copy link'}
          </button>

          <button
            type="button"
            className="match-menu-btn is-secondary"
            data-testid="btn-save-replay-close"
            onClick={handleClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export function LoadReplayModal({
  onLoaded,
  onClose,
}: {
  onLoaded: (replay: ReplayData) => void;
  onClose: () => void;
}) {
  const [rawInput, setRawInput] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parsedReplay, setParsedReplay] = useState<ReplayData | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    playUiPopupEnter();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        playUiPopupLeave();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      setParsing(false);
      setParsedReplay(null);
      setParseError(null);
      return;
    }

    let cancelled = false;
    setParsing(true);
    const extracted = extractReplayPayloadFromInput(trimmed);
    const loader =
      extracted && isShortReplayId(extracted)
        ? fetchReplayFromServer(extracted).then((res) =>
            res.ok ? { ok: true as const, replay: res.replay } : { ok: false as const, error: res.error }
          )
        : parseReplayFromInput(trimmed);

    void loader.then((res) => {
      if (cancelled) return;
      setParsing(false);
      if (res.ok) {
        setParsedReplay(res.replay);
        setParseError(null);
      } else {
        setParsedReplay(null);
        setParseError(res.error);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [rawInput]);

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawInput(reader.result);
      }
    };
    reader.onerror = () => {
      playUiError();
      setParseError('Could not read that file.');
    };
    reader.readAsText(file);
  };

  const handleClose = () => {
    playUiPopupLeave();
    onClose();
  };

  return (
    <div
      className="modal-backdrop audio-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Load Replay"
      data-testid="load-replay-modal"
      onClick={handleClose}
    >
      <div className="match-menu-box load-replay-modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="match-menu-head">
          <h2>Load Replay</h2>
        </div>

        <p className="load-replay-help">
          Upload a saved <strong>.txt</strong> replay file, or paste its contents or a replay link.
        </p>

        <textarea
          className="load-replay-textarea"
          data-testid="load-replay-textarea"
          rows={6}
          placeholder="Paste a saved replay or replay link..."
          value={rawInput}
          onChange={(e) => setRawInput(e.target.value)}
        />

        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,text/plain"
          data-testid="load-replay-file-input"
          style={{ display: 'none' }}
          onChange={(e) => {
            handleFileChange(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        {(parsing || parsedReplay || parseError) && (
          <div
            className={`load-replay-status ${parsedReplay ? 'is-ok' : parseError ? 'is-err' : 'is-loading'}`}
            data-testid={parseError ? 'load-replay-error' : 'load-replay-preview'}
            role={parseError ? 'alert' : 'status'}
          >
            {parsing && 'Reading replay…'}
            {!parsing && parsedReplay && (
              <>
                <div className="load-replay-matchup">
                  {parsedReplay.pigPlayerName} (Pigs) vs. {parsedReplay.birdPlayerName} (Birds)
                </div>
                <div className="load-replay-meta">
                  {parsedReplay.mode} · {parsedReplay.totalRounds} round{parsedReplay.totalRounds === 1 ? '' : 's'} ·{' '}
                  {parsedReplay.steps.length} steps
                </div>
              </>
            )}
            {!parsing && parseError && parseError}
          </div>
        )}

        <div className="load-replay-actions">
          <button
            type="button"
            className="match-menu-btn is-secondary"
            data-testid="btn-upload-replay-txt"
            onClick={() => {
              playUiTabSelect();
              fileInputRef.current?.click();
            }}
          >
            Upload .txt File
          </button>
          <button
            type="button"
            className="match-menu-btn is-primary"
            data-testid="btn-watch-loaded-replay"
            disabled={parsing || !parsedReplay}
            onClick={() => {
              if (!parsedReplay) return;
              playUiTabSelect();
              onLoaded(parsedReplay);
            }}
          >
            Watch Replay
          </button>
          <button
            type="button"
            className="match-menu-btn is-secondary"
            data-testid="btn-load-replay-close"
            onClick={handleClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
