import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { CleanInterviewStage } from './components/CleanInterviewStage';
import { DeveloperDossierModal } from './components/DeveloperDossierModal';
import { MinimalHeader } from './components/MinimalHeader';
import { auth, googleAuthProvider } from './lib/firebase';
import {
  BackupTriggerReason,
  BottleProfile,
  ChatModelTier,
  DossierBackupRecord,
  InterviewState,
  VoiceSettings,
} from './types/interview';
import { applyClientMutations, ClientMutation } from './utils/clientMutations';
import {
  appendBackupRecord,
  createBackupRecord,
  isBackupDue,
  loadLocalBackups,
  MAX_CLOUD_BACKUPS,
  MAX_LOCAL_BACKUPS,
  mergeCloudAndLocalBackups,
  saveLocalBackups,
} from './utils/backupManager';
import {
  appendTranscriptTurn,
  applyBottleUpdate,
  createInitialInterviewState,
  createInitialRequirements,
  DEFAULT_VOICE_SETTINGS,
  INITIAL_OPENING_QUESTION,
  mergeBottlesWithCatalog,
  normalizeVoiceSettings,
  updateTranscriptTurnText,
  VOICE_TONE_PRESETS,
} from './utils/dossierEngine';

const STORAGE_KEY = 'bears_batch_studio_v1';
const VOICE_STORAGE_KEY = 'bears_batch_voice_v2';

function loadSavedVoiceSettings(): VoiceSettings {
  try {
    const raw = window.localStorage.getItem(VOICE_STORAGE_KEY);
    if (!raw) return DEFAULT_VOICE_SETTINGS;
    return normalizeVoiceSettings(JSON.parse(raw) as Partial<VoiceSettings>);
  } catch {
    return DEFAULT_VOICE_SETTINGS;
  }
}

function normalizeState(parsed: InterviewState): InterviewState {
  const transcript =
    Array.isArray(parsed.transcript) &&
    parsed.transcript.length === 1 &&
    parsed.transcript[0]?.id === 'turn-welcome'
      ? [{ ...parsed.transcript[0], text: INITIAL_OPENING_QUESTION }]
      : parsed.transcript;

  const freshReqs = createInitialRequirements();
  const reqMap = new Map(freshReqs.map((r) => [r.id, r]));
  const normalizedRequirements = Array.isArray(parsed.requirements)
    ? parsed.requirements.map((r) => {
        const canonical = reqMap.get(r.id);
        if (!canonical) return r;
        return {
          ...canonical,
          status: r.status,
          capturedAnswer: r.capturedAnswer,
          clarificationNote: r.clarificationNote,
          updatedAt: r.updatedAt,
        };
      })
    : freshReqs;

  return {
    ...parsed,
    requirements: normalizedRequirements,
    bottles: mergeBottlesWithCatalog(parsed.bottles),
    transcript,
    annotations: Array.isArray(parsed.annotations) ? parsed.annotations : [],
    storylines: Array.isArray(parsed.storylines) ? parsed.storylines : [],
  };
}

function loadSavedState(): InterviewState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialInterviewState();
    const parsed = JSON.parse(raw) as InterviewState;
    if (
      parsed &&
      Array.isArray(parsed.requirements) &&
      Array.isArray(parsed.bottles) &&
      parsed.logistics
    ) {
      return normalizeState(parsed);
    }
  } catch {
    // Fallback to clean initial state
  }
  return createInitialInterviewState();
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('nl-NL', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function App() {
  const [state, setState] = useState<InterviewState>(() => loadSavedState());
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(() =>
    loadSavedVoiceSettings()
  );
  const [isDossierOpen, setIsDossierOpen] = useState(false);
  const [isSendingText, setIsSendingText] = useState(false);
  const [apiBannerError, setApiBannerError] = useState<string | null>(null);
  const [backups, setBackups] = useState<DossierBackupRecord[]>(() => loadLocalBackups());
  const [isBackupBusy, setIsBackupBusy] = useState(false);

  // Firebase user + strictly in-memory ID token
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthBusy, setIsAuthBusy] = useState(false);
  const idTokenRef = useRef<string | null>(null);
  const skipNextCloudSyncRef = useRef(false);
  const stateRef = useRef(state);
  const backupsRef = useRef(backups);
  const currentUserRef = useRef<User | null>(null);
  const backupInFlightRef = useRef(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    backupsRef.current = backups;
  }, [backups]);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  // Persist locally as guest fallback
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    try {
      window.localStorage.setItem(VOICE_STORAGE_KEY, JSON.stringify(voiceSettings));
    } catch {
      // ignore quota errors
    }
  }, [voiceSettings]);

  const handleUpdateVoiceSettings = useCallback((patch: Partial<VoiceSettings>) => {
    setVoiceSettings((prev) => {
      const next: Partial<VoiceSettings> = { ...prev, ...patch };
      if (patch.toneStyle && patch.toneStyle !== prev.toneStyle && patch.stability === undefined) {
        const preset = VOICE_TONE_PRESETS.find((t) => t.id === patch.toneStyle);
        if (preset) {
          next.stability = preset.defaultStability;
          next.similarityBoost = preset.defaultSimilarityBoost;
        }
      }
      return normalizeVoiceSettings(next);
    });
  }, []);

  const getFreshToken = useCallback(async (user: User | null): Promise<string | null> => {
    if (!user) return null;
    try {
      const token = await user.getIdToken();
      idTokenRef.current = token;
      return token;
    } catch {
      return idTokenRef.current;
    }
  }, []);

  // Listen to Firebase Auth state and load cloud dossier
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (!user) {
        idTokenRef.current = null;
        return;
      }
      const token = await getFreshToken(user);
      if (!token) return;

      try {
        const [dossierRes, backupsRes] = await Promise.all([
          fetch('/api/dossier', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch('/api/dossier/backups', {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (dossierRes.ok) {
          const dossierData = (await dossierRes.json()) as {
            dossier?: InterviewState | null;
          };
          if (
            dossierData.dossier &&
            Array.isArray(dossierData.dossier.requirements) &&
            Array.isArray(dossierData.dossier.bottles)
          ) {
            skipNextCloudSyncRef.current = true;
            setState(normalizeState(dossierData.dossier));
          }
        }

        if (backupsRes.ok) {
          const backupsData = (await backupsRes.json()) as {
            backups?: DossierBackupRecord[];
          };
          if (Array.isArray(backupsData.backups)) {
            setBackups((prev) =>
              mergeCloudAndLocalBackups(
                backupsData.backups ?? [],
                prev.filter((b) => b.source === 'local'),
                MAX_CLOUD_BACKUPS
              )
            );
          }
        }
      } catch {
        // Silent fallback; user still retains local state
      }
    });

    return () => unsubscribe();
  }, [getFreshToken]);

  const performBackup = useCallback(
    async (reason: BackupTriggerReason = 'scheduled') => {
      if (backupInFlightRef.current) return;
      backupInFlightRef.current = true;
      if (reason === 'manual') {
        setIsBackupBusy(true);
      }

      try {
        const snapshotState = stateRef.current;
        const localRecord = createBackupRecord(snapshotState, {
          reason,
          source: 'local',
        });

        const nextLocal = appendBackupRecord(
          loadLocalBackups(),
          localRecord,
          MAX_LOCAL_BACKUPS
        );
        saveLocalBackups(nextLocal);

        setBackups((prev) =>
          appendBackupRecord(prev, localRecord, MAX_CLOUD_BACKUPS)
        );

        const user = currentUserRef.current;
        if (user) {
          const token = await getFreshToken(user);
          if (token) {
            const res = await fetch('/api/dossier/backups', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({ state: snapshotState, reason }),
            });
            if (res.ok) {
              const data = (await res.json()) as { backup?: DossierBackupRecord };
              if (data.backup) {
                setBackups((prev) => {
                  const withoutLocalDup = prev.filter((b) => b.id !== localRecord.id);
                  return appendBackupRecord(
                    withoutLocalDup,
                    data.backup!,
                    MAX_CLOUD_BACKUPS
                  );
                });
              }
            }
          }
        }
      } catch {
        // Local backup is already persisted in localStorage
      } finally {
        backupInFlightRef.current = false;
        if (reason === 'manual') {
          setIsBackupBusy(false);
        }
      }
    },
    [getFreshToken]
  );

  // Automatic 15-minute backup scheduler (checks every 60s so sleep/wake never drifts)
  useEffect(() => {
    const checkAndRun = () => {
      const latestIso = backupsRef.current[0]?.createdAt ?? null;
      if (isBackupDue(latestIso)) {
        void performBackup('scheduled');
      }
    };

    const initialTimer = window.setTimeout(checkAndRun, 3000);
    const heartbeat = window.setInterval(checkAndRun, 60_000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(heartbeat);
    };
  }, [performBackup]);

  const handleRestoreBackup = useCallback(
    async (backup: DossierBackupRecord) => {
      await performBackup('pre_restore');
      setState(normalizeState(backup.snapshot));
    },
    [performBackup]
  );

  const handleDeleteBackup = useCallback(
    async (backup: DossierBackupRecord) => {
      const updatedLocal = loadLocalBackups().filter((b) => b.id !== backup.id);
      saveLocalBackups(updatedLocal);
      setBackups((prev) => prev.filter((b) => b.id !== backup.id));

      if (backup.source === 'cloud' && currentUserRef.current) {
        const token = await getFreshToken(currentUserRef.current);
        if (token) {
          try {
            await fetch(`/api/dossier/backups/${encodeURIComponent(backup.id)}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` },
            });
          } catch {
            // ignore network failure
          }
        }
      }
    },
    [getFreshToken]
  );

  // Debounced sync to server when signed in
  useEffect(() => {
    if (!currentUser) return;
    if (skipNextCloudSyncRef.current) {
      skipNextCloudSyncRef.current = false;
      return;
    }

    const timer = window.setTimeout(async () => {
      const token = await getFreshToken(currentUser);
      if (!token) return;
      try {
        await fetch('/api/dossier', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ state }),
        });
      } catch {
        // Keep local copy safe
      }
    }, 800);

    return () => window.clearTimeout(timer);
  }, [state, currentUser, getFreshToken]);

  const handleSignIn = useCallback(async () => {
    setApiBannerError(null);
    setIsAuthBusy(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Inloggen met Google is geannuleerd of mislukt.';
      setApiBannerError(msg);
    } finally {
      setIsAuthBusy(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setIsAuthBusy(true);
    try {
      await signOut(auth);
      idTokenRef.current = null;
    } finally {
      setIsAuthBusy(false);
    }
  }, []);

  const activeRequirement = useMemo(
    () =>
      state.requirements.find((r) => r.id === state.activeRequirementId) ??
      state.requirements[0],
    [state.requirements, state.activeRequirementId]
  );

  const handleSelectRequirement = useCallback((id: string) => {
    setState((prev) => ({ ...prev, activeRequirementId: id }));
  }, []);

  // Silent background application of extracted dossier/annotation/storyline mutations
  const handleApplyLiveMutations = useCallback((mutations: ClientMutation[]) => {
    setState((prev) => applyClientMutations(prev, mutations).nextState);
  }, []);

  const handleAddLiveTranscript = useCallback(
    (role: 'agent' | 'client', text: string) => {
      setState((prev) =>
        appendTranscriptTurn(prev, {
          role,
          mode: 'voice',
          timestamp: nowTimeLabel(),
          linkedRequirementId: prev.activeRequirementId,
          text,
        })
      );
    },
    []
  );

  const handleUpdateTranscriptTurn = useCallback(
    (turnId: string, newText: string) => {
      setState((prev) => updateTranscriptTurnText(prev, turnId, newText));
    },
    []
  );

  const handleSendTextTurn = useCallback(
    async (text: string) => {
      setApiBannerError(null);
      setIsSendingText(true);

      let snapshotAfterUser: InterviewState = state;
      setState((prev) => {
        snapshotAfterUser = appendTranscriptTurn(prev, {
          role: 'client',
          mode: 'text',
          timestamp: nowTimeLabel(),
          linkedRequirementId: prev.activeRequirementId,
          text,
        });
        return snapshotAfterUser;
      });

      try {
        const response = await fetch('/api/interview/turn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            state: snapshotAfterUser,
            model: ChatModelTier.HYDROGEN,
          }),
        });

        const data = (await response.json()) as {
          reply?: string;
          mutations?: ClientMutation[];
          error?: string;
        };

        if (!response.ok) {
          throw new Error(data.error || 'Serverfout bij verwerken van het bericht.');
        }

        setState((prev) => {
          let updated = prev;
          if (Array.isArray(data.mutations) && data.mutations.length > 0) {
            updated = applyClientMutations(updated, data.mutations).nextState;
          }
          if (data.reply) {
            updated = appendTranscriptTurn(updated, {
              role: 'agent',
              mode: 'text',
              timestamp: nowTimeLabel(),
              linkedRequirementId: updated.activeRequirementId,
              text: data.reply,
            });
          }
          return updated;
        });
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Kon geen antwoord ontvangen van de interview-agent.';
        setApiBannerError(msg);
      } finally {
        setIsSendingText(false);
      }
    },
    [state]
  );

  const handleExpandBottleCopy = useCallback(
    async (bottle: BottleProfile) => {
      setApiBannerError(null);
      try {
        const response = await fetch('/api/interview/expand-copy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bottleName: bottle.name,
            rawNotes: bottle.storyParagraphs.join('\n\n'),
            state,
          }),
        });
        const data = (await response.json()) as {
          paragraphs?: string[];
          error?: string;
        };
        if (!response.ok) {
          throw new Error(data.error || 'Kon concepttekst niet genereren.');
        }
        if (Array.isArray(data.paragraphs) && data.paragraphs.length > 0) {
          setState((prev) =>
            applyBottleUpdate(prev, bottle.id, { storyParagraphs: data.paragraphs })
          );
        }
      } catch (err) {
        setApiBannerError(
          err instanceof Error ? err.message : 'Fout bij genereren van flesverhaal.'
        );
      }
    },
    [state]
  );

  const handleUpdateBottle = useCallback(
    (bottleId: string, patch: Partial<BottleProfile>) => {
      setState((prev) => applyBottleUpdate(prev, bottleId, patch));
    },
    []
  );

  const handleResetDossier = useCallback(() => {
    const fresh = createInitialInterviewState();
    setState(fresh);
    window.localStorage.removeItem(STORAGE_KEY);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#181615]">
      <MinimalHeader
        userEmail={currentUser?.email ?? null}
        isAuthBusy={isAuthBusy}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onOpenDeveloperDossier={() => setIsDossierOpen(true)}
      />

      {apiBannerError && (
        <div
          role="alert"
          className="border-b border-red-200 bg-red-50 px-6 py-2.5 text-xs text-red-900 flex items-center justify-between gap-4"
        >
          <span>{apiBannerError}</span>
          <button
            type="button"
            onClick={() => setApiBannerError(null)}
            className="font-semibold underline cursor-pointer shrink-0"
          >
            Sluiten
          </button>
        </div>
      )}

      <CleanInterviewStage
        state={state}
        activeRequirement={activeRequirement}
        voiceSettings={voiceSettings}
        isSendingText={isSendingText}
        onUpdateVoiceSettings={handleUpdateVoiceSettings}
        onSendTextTurn={handleSendTextTurn}
        onApplyLiveMutations={handleApplyLiveMutations}
        onAddLiveTranscript={handleAddLiveTranscript}
        onUpdateTranscriptTurn={handleUpdateTranscriptTurn}
      />

      <DeveloperDossierModal
        isOpen={isDossierOpen}
        state={state}
        backups={backups}
        isBackupBusy={isBackupBusy}
        isCloudBackupEnabled={Boolean(currentUser)}
        onClose={() => setIsDossierOpen(false)}
        onFocusRequirement={handleSelectRequirement}
        onUpdateBottle={handleUpdateBottle}
        onExpandBottleCopy={handleExpandBottleCopy}
        onCreateBackupNow={() => performBackup('manual')}
        onRestoreBackup={handleRestoreBackup}
        onDeleteBackup={handleDeleteBackup}
        onResetDossier={handleResetDossier}
      />
    </div>
  );
}
