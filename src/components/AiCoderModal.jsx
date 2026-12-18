import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  GitCommitHorizontal,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Unlock,
  Wand2,
  X,
} from 'lucide-react';

const PIN_STORAGE_KEY = 'mise-studio-pin';

const STARTER_PROMPTS = [
  'Add a dark mode toggle button in the top navbar and save the preference in localStorage',
  'Add a daily water intake tracker (8 glasses) card to the Weekly Plan tab',
  'Show total prep + cook time badges on every recipe card in the Catalogue',
  'Add a quick custom snack protein/fiber logger to the Weekly Plan daily summary',
];

function formatRelativeTime(iso) {
  if (!iso) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export default function AiCoderModal({ onClose }) {
  const [pinInput, setPinInput] = useState('');
  const [savedPin, setSavedPin] = useState(() => {
    try {
      return sessionStorage.getItem(PIN_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [authStatus, setAuthStatus] = useState(() => (savedPin ? 'checking' : 'locked')); // locked | checking | unlocked
  const [authError, setAuthError] = useState('');
  const [needsSetup, setNeedsSetup] = useState(false);

  const [prompt, setPrompt] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [rollingBack, setRollingBack] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const [actionMsg, setActionMsg] = useState('');
  const [actionError, setActionError] = useState('');

  const [statusData, setStatusData] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [awaitingNewRunAt, setAwaitingNewRunAt] = useState(null);
  const [completedNewRunId, setCompletedNewRunId] = useState(null);

  const baselineRunIdRef = useRef(null);

  const fetchStatus = useCallback(async (pinToUse, silent = false) => {
    if (!pinToUse) return;
    if (!silent) setLoadingStatus(true);
    try {
      const res = await fetch('/api/ai-code/status', {
        headers: { 'X-Studio-Pin': pinToUse },
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setSavedPin('');
        try {
          sessionStorage.removeItem(PIN_STORAGE_KEY);
        } catch {}
        setAuthStatus('locked');
        setAuthError('Session locked — please re-enter your Studio PIN.');
        return;
      }
      if (!res.ok) {
        setActionError(data.error || 'Could not load deployment status.');
        return;
      }

      setStatusData(data);
      const latest = data.runs?.[0];
      if (
        latest &&
        baselineRunIdRef.current &&
        latest.id !== baselineRunIdRef.current &&
        latest.status === 'completed' &&
        latest.conclusion === 'success'
      ) {
        setCompletedNewRunId(latest.id);
        setAwaitingNewRunAt(null);
      }
    } catch {
      if (!silent) {
        setActionError('AI Studio API is only available on the deployed Cloudflare site.');
      }
    } finally {
      if (!silent) setLoadingStatus(false);
    }
  }, []);

  const verifyPin = useCallback(
    async (candidatePin) => {
      const trimmed = candidatePin.trim();
      if (!trimmed) return;
      setAuthStatus('checking');
      setAuthError('');
      setNeedsSetup(false);
      try {
        const res = await fetch('/api/ai-code/verify', {
          method: 'POST',
          headers: { 'X-Studio-Pin': trimmed },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setSavedPin('');
          try {
            sessionStorage.removeItem(PIN_STORAGE_KEY);
          } catch {}
          setAuthStatus('locked');
          setNeedsSetup(Boolean(data.needsSetup));
          setAuthError(data.error || 'Invalid Studio PIN.');
          return;
        }
        setSavedPin(trimmed);
        try {
          sessionStorage.setItem(PIN_STORAGE_KEY, trimmed);
        } catch {}
        setAuthStatus('unlocked');
        fetchStatus(trimmed);
      } catch {
        setAuthStatus('locked');
        setAuthError('Could not reach /api/ai-code/verify. Open the deployed Cloudflare URL to use AI Studio.');
      }
    },
    [fetchStatus]
  );

  // Auto-verify saved session PIN on mount
  useEffect(() => {
    if (savedPin && authStatus === 'checking') {
      verifyPin(savedPin);
    }
  }, [savedPin, authStatus, verifyPin]);

  const latestRun = statusData?.runs?.[0] || null;
  const isRunActive =
    latestRun && (latestRun.status === 'queued' || latestRun.status === 'in_progress');
  const shouldPoll =
    authStatus === 'unlocked' &&
    (isRunActive || (awaitingNewRunAt && Date.now() - awaitingNewRunAt < 60000));

  useEffect(() => {
    if (!shouldPoll || !savedPin) return;
    const id = setInterval(() => {
      fetchStatus(savedPin, true);
    }, 4000);
    return () => clearInterval(id);
  }, [shouldPoll, savedPin, fetchStatus]);

  const handleLock = () => {
    setSavedPin('');
    setPinInput('');
    setAuthStatus('locked');
    setStatusData(null);
    setActionMsg('');
    setActionError('');
    try {
      sessionStorage.removeItem(PIN_STORAGE_KEY);
    } catch {}
  };

  const handleSubmitPrompt = async (e) => {
    e.preventDefault();
    const cleaned = prompt.trim();
    if (cleaned.length < 5 || !savedPin) return;

    setSubmitting(true);
    setActionError('');
    setActionMsg('');
    setCompletedNewRunId(null);
    baselineRunIdRef.current = latestRun?.id || null;

    try {
      const res = await fetch('/api/ai-code/trigger', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Studio-Pin': savedPin,
        },
        body: JSON.stringify({ prompt: cleaned }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(data.error || 'Failed to start AI coding job.');
      } else {
        setActionMsg(data.message || 'AI coding job started!');
        setPrompt('');
        setAwaitingNewRunAt(Date.now());
        setTimeout(() => fetchStatus(savedPin, true), 2500);
      }
    } catch {
      setActionError('Network error starting AI coding job.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRollback = async () => {
    if (!savedPin) return;
    setRollingBack(true);
    setConfirmUndo(false);
    setActionError('');
    setActionMsg('');
    setCompletedNewRunId(null);
    baselineRunIdRef.current = latestRun?.id || null;

    try {
      const res = await fetch('/api/ai-code/rollback', {
        method: 'POST',
        headers: { 'X-Studio-Pin': savedPin },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(data.error || 'Failed to trigger rollback.');
      } else {
        setActionMsg(data.message || 'Rollback started! Reverting and redeploying...');
        setAwaitingNewRunAt(Date.now());
        setTimeout(() => fetchStatus(savedPin, true), 2500);
      }
    } catch {
      setActionError('Network error triggering rollback.');
    } finally {
      setRollingBack(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAF7F2] w-full sm:max-w-xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl border border-[#E7E0D6] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-white border-b border-[#E7E0D6] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#264638] text-[#FAF7F2] flex items-center justify-center shadow-xs">
              <Wand2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1F1A17] leading-tight">
                AI App Studio
              </h2>
              <p className="text-xs text-[#7A6F64]">
                Edit &amp; auto-deploy Mise with Gemini
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {authStatus === 'unlocked' && (
              <button
                onClick={handleLock}
                title="Lock AI Studio"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#6A5F55] hover:bg-[#F2ECE2] transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Lock</span>
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close AI App Studio"
              className="w-8 h-8 rounded-xl flex items-center justify-center text-[#6A5F55] hover:bg-[#F2ECE2] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {authStatus !== 'unlocked' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                verifyPin(pinInput);
              }}
              className="bg-white rounded-2xl border border-[#E7E0D6] p-5 space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#EDF5F0] text-[#264638] flex items-center justify-center shrink-0">
                  <Unlock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#1F1A17]">
                    Enter Studio PIN
                  </h3>
                  <p className="text-xs text-[#6A5F55] mt-0.5">
                    Protected so only you can ask Gemini to rewrite and redeploy Mise.
                  </p>
                </div>
              </div>

              <input
                type="password"
                inputMode="text"
                autoComplete="off"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Your Studio PIN"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E0D7CA] text-sm text-[#1F1A17] focus:outline-none focus:border-[#264638]"
              />

              {authError && (
                <div className="flex items-start gap-2 text-xs text-[#A94438] bg-[#FDF2F0] border border-[#F2CFC9] rounded-xl p-3">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium">{authError}</p>
                    {needsSetup && (
                      <p className="text-[#7A453E] mt-1">
                        Run <code className="font-mono">npx wrangler secret put STUDIO_PIN</code> to enable it.
                      </p>
                    )}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={authStatus === 'checking' || !pinInput.trim()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#264638] hover:bg-[#1E382D] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {authStatus === 'checking' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Unlocking...</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-4 h-4" />
                    <span>Unlock AI Studio</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <>
              {/* Reload banner when a new deploy succeeds */}
              {completedNewRunId && (
                <div className="rounded-2xl bg-[#EDF5F0] border border-[#BFDDC9] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-[#2F6B4F] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-semibold text-[#1F3D2F]">
                        Your update is live on Cloudflare!
                      </div>
                      <div className="text-xs text-[#3C614E]">
                        Reload the page to pull in the newly built version.
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => window.location.reload()}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#264638] hover:bg-[#1E382D] text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reload App</span>
                  </button>
                </div>
              )}

              {/* Prompt Composer */}
              <form
                onSubmit={handleSubmitPrompt}
                className="bg-white rounded-2xl border border-[#E7E0D6] p-4 space-y-3"
              >
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#6A5F55]">
                  Describe the change you want
                </label>
                <textarea
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder='e.g. "Add a dark mode toggle in the navbar" or "Add a protein snack quick-logger to Weekly Plan"'
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E0D7CA] text-sm text-[#1F1A17] placeholder:text-[#9A8F83] focus:outline-none focus:border-[#264638] resize-none"
                />

                {/* Starter Ideas */}
                <div className="flex flex-wrap gap-1.5">
                  {STARTER_PROMPTS.map((idea) => (
                    <button
                      key={idea}
                      type="button"
                      onClick={() => setPrompt(idea)}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-[#F5EFE6] hover:bg-[#EBE2D5] text-[#544B43] transition-colors text-left cursor-pointer"
                    >
                      + {idea.slice(0, 44)}...
                    </button>
                  ))}
                </div>

                {actionError && (
                  <div className="flex items-start gap-2 text-xs text-[#A94438] bg-[#FDF2F0] border border-[#F2CFC9] rounded-xl p-3">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{actionError}</span>
                  </div>
                )}

                {actionMsg && (
                  <div className="flex items-start gap-2 text-xs text-[#264638] bg-[#EDF5F0] border border-[#C5DFD0] rounded-xl p-3">
                    <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{actionMsg}</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-[#7A6F64]">
                    Builds &amp; deploys live only if <code className="font-mono">npm run build</code> passes.
                  </span>
                  <button
                    type="submit"
                    disabled={submitting || prompt.trim().length < 5}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C85A32] hover:bg-[#B24D28] disabled:opacity-50 text-white text-sm font-semibold shadow-xs transition-colors shrink-0 cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Starting...</span>
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-4 h-4" />
                        <span>Code &amp; Deploy</span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Live Job Status */}
              <div className="bg-white rounded-2xl border border-[#E7E0D6] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#6A5F55]">
                    Build &amp; Deploy Status
                  </div>
                  <button
                    type="button"
                    onClick={() => fetchStatus(savedPin)}
                    disabled={loadingStatus}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#2F6B4F] hover:underline cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>

                {statusData?.runs?.length > 0 ? (
                  <div className="space-y-2">
                    {statusData.runs.slice(0, 3).map((run) => {
                      const active = run.status === 'queued' || run.status === 'in_progress';
                      const ok = run.status === 'completed' && run.conclusion === 'success';
                      const failed = run.status === 'completed' && run.conclusion !== 'success';
                      return (
                        <div
                          key={run.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF7F2] border border-[#ECE4D9]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {active && <Loader2 className="w-4 h-4 text-[#C85A32] animate-spin shrink-0" />}
                            {ok && <CheckCircle2 className="w-4 h-4 text-[#2F6B4F] shrink-0" />}
                            {failed && <AlertCircle className="w-4 h-4 text-[#A94438] shrink-0" />}
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#1F1A17] truncate">
                                {run.name}
                              </div>
                              <div className="text-[11px] text-[#7A6F64] flex items-center gap-1.5">
                                <span className="capitalize">
                                  {active ? run.status.replace('_', ' ') : run.conclusion || run.status}
                                </span>
                                <span>•</span>
                                <Clock className="w-3 h-3" />
                                <span>{formatRelativeTime(run.createdAt)}</span>
                              </div>
                            </div>
                          </div>

                          <a
                            href={run.htmlUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#E7E0D6] text-[11px] font-medium text-[#544B43] hover:border-[#CFC3B4] shrink-0"
                          >
                            <span>Log</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[#7A6F64]">
                    {loadingStatus ? 'Checking GitHub Actions...' : 'No AI deploy runs yet.'}
                  </p>
                )}
              </div>

              {/* Recent Commits + 1-Tap Undo */}
              <div className="bg-white rounded-2xl border border-[#E7E0D6] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#6A5F55]">
                    Recent Versions
                  </div>

                  {!confirmUndo ? (
                    <button
                      type="button"
                      onClick={() => setConfirmUndo(true)}
                      disabled={rollingBack || (statusData?.commits?.length || 0) < 2}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FDF2F0] hover:bg-[#F9E3DF] disabled:opacity-40 text-[#A94438] border border-[#F2CFC9] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Undo Last Change</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmUndo(false)}
                        className="px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#6A5F55] hover:bg-[#F2ECE2] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleRollback}
                        disabled={rollingBack}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#A94438] hover:bg-[#8E372D] text-white text-xs font-semibold cursor-pointer"
                      >
                        {rollingBack ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="w-3.5 h-3.5" />
                        )}
                        <span>Confirm Undo</span>
                      </button>
                    </div>
                  )}
                </div>

                {statusData?.commits?.length > 0 ? (
                  <div className="space-y-1.5">
                    {statusData.commits.slice(0, 5).map((c) => (
                      <a
                        key={c.sha}
                        href={c.htmlUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-[#FAF7F2] transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <GitCommitHorizontal className="w-4 h-4 text-[#7A6F64] shrink-0" />
                          <span className="text-xs text-[#1F1A17] truncate">{c.message}</span>
                        </div>
                        <span className="text-[11px] font-mono text-[#7A6F64] shrink-0">
                          {c.sha}
                        </span>
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#7A6F64]">No commits loaded yet.</p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
