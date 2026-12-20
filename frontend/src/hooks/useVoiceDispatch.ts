import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildHelpSpeech,
  buildNextStopSpeech,
  buildRerouteAlertSpeech,
  buildStatusSpeech,
  parseVoiceCommand,
  type VoiceIntent,
  type VoiceTripContext,
} from '../lib/voiceDispatch';

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface BrowserSpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface VoiceActionHandlers {
  onClaim?: () => Promise<string | void> | string | void;
  onPickup?: () => Promise<string | void> | string | void;
  onDeliver?: () => Promise<string | void> | string | void;
  onRerouteOrAssign?: () => Promise<string | void> | string | void;
  onPlaySim?: () => string | void;
  onPauseSim?: () => string | void;
}

export interface UseVoiceDispatchOptions {
  context: VoiceTripContext;
  handlers: VoiceActionHandlers;
  isOwnerOrVolunteer?: boolean;
}

const TTS_STORAGE_KEY = 'kambal-voice-tts';

export function useVoiceDispatch({
  context,
  handlers,
  isOwnerOrVolunteer = true,
}: UseVoiceDispatchOptions) {
  const sttSupported = Boolean(getSpeechRecognitionCtor());
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const [ttsEnabled, setTtsEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(TTS_STORAGE_KEY) === 'on';
  });
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [lastHeard, setLastHeard] = useState<string>('');
  const [lastIntent, setLastIntent] = useState<VoiceIntent | null>(null);
  const [lastResponse, setLastResponse] = useState<string>('');
  const [micError, setMicError] = useState<string | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognitionInstance | null>(null);
  const wantListeningRef = useRef(false);
  const speakingRef = useRef(false);
  const contextRef = useRef(context);
  const handlersRef = useRef(handlers);
  const spokenAlertsRef = useRef<Set<string>>(new Set());

  contextRef.current = context;
  handlersRef.current = handlers;

  const speak = useCallback(
    (text: string, force = false) => {
      setLastResponse(text);
      if (!ttsSupported || (!ttsEnabled && !force)) {
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'en-IN';
        utterance.rate = 1.02;
        speakingRef.current = true;
        setSpeaking(true);
        const finish = () => {
          speakingRef.current = false;
          setSpeaking(false);
        };
        utterance.onend = finish;
        utterance.onerror = finish;
        window.speechSynthesis.speak(utterance);
      } catch {
        speakingRef.current = false;
        setSpeaking(false);
      }
    },
    [ttsEnabled, ttsSupported],
  );

  const toggleTts = useCallback(
    (next?: boolean) => {
      setTtsEnabled((prev) => {
        const resolved = next ?? !prev;
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(TTS_STORAGE_KEY, resolved ? 'on' : 'off');
          if (!resolved && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
          }
        }
        return resolved;
      });
    },
    [],
  );

  const stopListening = useCallback(() => {
    wantListeningRef.current = false;
    setListening(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore already-stopped errors
      }
      recognitionRef.current = null;
    }
  }, []);

  const executeTranscript = useCallback(
    async (rawTranscript: string, forceSpeak = false) => {
      const trimmed = rawTranscript.trim();
      if (!trimmed) return;
      setLastHeard(trimmed);
      const parsed = parseVoiceCommand(trimmed);
      setLastIntent(parsed.intent);

      const ctx = contextRef.current;
      const h = handlersRef.current;

      if (!parsed.intent) {
        speak(
          `Did not recognize "${trimmed}". Say next stop, status, mark picked up, reroute, or help.`,
          forceSpeak,
        );
        return;
      }

      switch (parsed.intent) {
        case 'STOP_LISTENING':
          stopListening();
          speak('Hands-free microphone turned off.', forceSpeak);
          return;
        case 'HELP':
          speak(buildHelpSpeech(), forceSpeak);
          return;
        case 'NEXT_STOP':
          speak(buildNextStopSpeech(ctx), forceSpeak);
          return;
        case 'STATUS':
          speak(buildStatusSpeech(ctx), forceSpeak);
          return;
        case 'READ_ALERTS': {
          const unread = ctx.unreadNotifications?.filter((n) => !n.readAt) ?? [];
          if (unread.length === 0) {
            speak('No unread dispatch alerts right now.', forceSpeak);
          } else {
            const summary = unread
              .slice(0, 2)
              .map((n) => n.message)
              .join(' Next alert: ');
            speak(
              `You have ${unread.length} unread ${unread.length === 1 ? 'alert' : 'alerts'}. ${summary}`,
              forceSpeak,
            );
          }
          return;
        }
        case 'CLAIM': {
          if (!h.onClaim) {
            speak('Claiming is available on an unclaimed pickup bundle.', forceSpeak);
            return;
          }
          const msg = await h.onClaim();
          speak(msg || 'Claiming bundle.', forceSpeak);
          return;
        }
        case 'PICKUP': {
          if (!h.onPickup) {
            speak('Pickup cannot be recorded right now. Check trip status and shelter assignment.', forceSpeak);
            return;
          }
          const msg = await h.onPickup();
          speak(msg || 'Recording bundle pickup.', forceSpeak);
          return;
        }
        case 'DELIVER': {
          if (!h.onDeliver) {
            speak('Delivery cannot be recorded yet. Mark bundle as picked up first.', forceSpeak);
            return;
          }
          const msg = await h.onDeliver();
          speak(msg || 'Recording bundle delivery.', forceSpeak);
          return;
        }
        case 'REROUTE': {
          if (!h.onRerouteOrAssign) {
            speak('No destination change is available for this trip.', forceSpeak);
            return;
          }
          const msg = await h.onRerouteOrAssign();
          speak(msg || 'Opening destination matches.', forceSpeak);
          return;
        }
        case 'PLAY_SIM': {
          if (!h.onPlaySim) {
            speak('Route simulation playback is available on the Live Delivery map after pickup.', forceSpeak);
            return;
          }
          const msg = h.onPlaySim();
          speak(msg || 'Resuming simulated route.', forceSpeak);
          return;
        }
        case 'PAUSE_SIM': {
          if (!h.onPauseSim) {
            speak('Route simulation is not currently running.', forceSpeak);
            return;
          }
          const msg = h.onPauseSim();
          speak(msg || 'Paused simulated route.', forceSpeak);
          return;
        }
      }
    },
    [speak, stopListening],
  );

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setMicError('Browser SpeechRecognition is unavailable here. Use the command buttons or text bar below.');
      return;
    }
    setMicError(null);
    // Turning on hands-free mic automatically enables spoken feedback so drivers hear responses.
    toggleTts(true);
    wantListeningRef.current = true;

    const createAndStart = () => {
      if (!wantListeningRef.current) return;
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = false;
      rec.lang = 'en-IN';

      rec.onresult = (event) => {
        // Prevent feedback loop while browser TTS is speaking out loud
        if (speakingRef.current) return;
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (result?.isFinal && result[0]?.transcript) {
            void executeTranscript(result[0].transcript, true);
          }
        }
      };

      rec.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          wantListeningRef.current = false;
          setListening(false);
          setMicError('Microphone permission denied. Allow mic access or use quick commands below.');
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setMicError(`Voice recognition notice: ${event.error}`);
        }
      };

      rec.onend = () => {
        if (wantListeningRef.current) {
          window.setTimeout(() => {
            try {
              createAndStart();
            } catch {
              setListening(false);
              wantListeningRef.current = false;
            }
          }, 250);
        } else {
          setListening(false);
        }
      };

      recognitionRef.current = rec;
      try {
        rec.start();
        setListening(true);
      } catch {
        setListening(false);
        wantListeningRef.current = false;
        setMicError('Could not start microphone session. Try clicking Start Mic again.');
      }
    };

    if (recognitionRef.current) {
      stopListening();
    }
    wantListeningRef.current = true;
    createAndStart();
  }, [executeTranscript, stopListening, toggleTts]);

  // Automatically read out live reroute alerts when spoken alerts are enabled
  useEffect(() => {
    const b = context.bundle;
    if (!ttsEnabled || !isOwnerOrVolunteer || !b || !b.rerouteNeeded) return;
    const key = `reroute:${b.bundleId}:${b.updatedAt}`;
    if (spokenAlertsRef.current.has(key)) return;
    spokenAlertsRef.current.add(key);
    speak(buildRerouteAlertSpeech(b, b.rerouteReason, context.topMatch));
  }, [
    ttsEnabled,
    isOwnerOrVolunteer,
    context.bundle,
    context.topMatch,
    speak,
  ]);

  // Automatically read newly arrived unread notifications when spoken alerts are enabled
  useEffect(() => {
    if (!ttsEnabled || !context.unreadNotifications?.length) return;
    const unread = context.unreadNotifications.filter((n) => !n.readAt);
    if (unread.length === 0) return;
    // Seed previously loaded alerts on first mount only if there are more than 1,
    // speaking the newest alert if it hasn't been announced in this session.
    const newest = unread[0];
    if (!newest) return;
    const key = `notif:${newest.notificationId}`;
    if (spokenAlertsRef.current.has(key)) return;
    for (const n of unread) {
      spokenAlertsRef.current.add(`notif:${n.notificationId}`);
    }
    // Avoid duplicating a reroute speech that already fired in the same tick
    if (newest.type === 'BUNDLE_REROUTE_NEEDED' && context.bundle?.rerouteNeeded) {
      return;
    }
    speak(`Dispatch alert: ${newest.message}`);
  }, [ttsEnabled, context.unreadNotifications, context.bundle?.rerouteNeeded, speak]);

  useEffect(() => {
    return () => {
      wantListeningRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return {
    sttSupported,
    ttsSupported,
    ttsEnabled,
    listening,
    speaking,
    lastHeard,
    lastIntent,
    lastResponse,
    micError,
    toggleTts,
    startListening,
    stopListening,
    executeTranscript,
    speak,
  };
}
