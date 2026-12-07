import { useCallback, useEffect, useRef, useState } from 'react';
import { API_CONFIG, fetchDashboardStatus, fetchExplainTemperature } from '../services/api';
import { generateDemoSnapshot } from '../services/demoData';
import type { DashboardSnapshot, HistoryPoint, ThemeMode, ViewId } from '../types/sentinel';
import { hdmiAudio } from '../utils/audioAlert';

const ROTATION_INTERVAL_SEC = 15;
const MAX_HISTORY_POINTS = 24;

function buildInitialHistory(seed: DashboardSnapshot): HistoryPoint[] {
  const now = Date.now();
  const points: HistoryPoint[] = [];
  for (let i = 13; i >= 0; i--) {
    const t = new Date(now - i * 3000).toTimeString().slice(0, 8);
    const wave = Math.sin(i * 0.6) * 0.9;
    points.push({
      time: t,
      serverTemp: Number((seed.server_temp_c - 0.6 + wave).toFixed(1)),
      cpuTemp: Number((seed.host_telemetry.cpu_temp_c - 0.8 + wave * 1.2).toFixed(1)),
      cpuPercent: Math.max(5, Math.min(100, Number((seed.host_telemetry.cpu_percent + wave * 4).toFixed(1)))),
      memPercent: Math.max(10, Math.min(100, Number((seed.host_telemetry.mem_percent + wave * 1.1).toFixed(1)))),
      vibrationG: Number(Math.max(0.01, seed.vibration_g + Math.abs(wave) * 0.015).toFixed(2)),
    });
  }
  return points;
}

export interface SentinelMonitorState {
  snapshot: DashboardSnapshot;
  history: HistoryPoint[];
  isOnline: boolean;
  isDemoMode: boolean;
  isManualDemo: boolean;
  isAiLoading: boolean;
  activeView: ViewId;
  autoRotate: boolean;
  rotationPausedByCritical: boolean;
  rotationSecondsLeft: number;
  isMuted: boolean;
  showTechDetails: boolean;
  theme: ThemeMode;
  hasCriticalAlert: boolean;
  showCriticalPopup: boolean;
  clockText: string;
  forceDemoSpike: boolean;
  setActiveView: (v: ViewId) => void;
  toggleAutoRotate: () => void;
  toggleMute: () => void;
  toggleTechDetails: () => void;
  toggleTheme: () => void;
  toggleDemoMode: () => void;
  toggleDemoSpike: () => void;
  dismissCriticalPopup: () => void;
}

export function useSentinelMonitor(): SentinelMonitorState {
  const [initialSeed] = useState<DashboardSnapshot>(() => generateDemoSnapshot(0, false));
  const [snapshot, setSnapshot] = useState<DashboardSnapshot>(initialSeed);
  const [history, setHistory] = useState<HistoryPoint[]>(() => buildInitialHistory(initialSeed));
  const [isOnline, setIsOnline] = useState(false);
  const [isManualDemo, setIsManualDemo] = useState(false);
  const [isDemoFallback, setIsDemoFallback] = useState(false);
  const [forceDemoSpike, setForceDemoSpike] = useState(false);
  const [isAiLoading, setIsAiLoading] = useState(false);

  const [activeView, setActiveViewState] = useState<ViewId>(1);
  const [autoRotate, setAutoRotate] = useState(false);
  const [rotationSecondsLeft, setRotationSecondsLeft] = useState(ROTATION_INTERVAL_SEC);
  const [isMuted, setIsMuted] = useState(false);
  const [showTechDetails, setShowTechDetails] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [dismissedIncidentKey, setDismissedIncidentKey] = useState<string | null>(null);
  const [clockText, setClockText] = useState(() => new Date().toTimeString().slice(0, 8));

  const demoTickRef = useRef(0);
  const prevTempRef = useRef<number | undefined>(undefined);
  const seenCriticalIdsRef = useRef<Set<string>>(new Set());
  const isMutedRef = useRef(isMuted);
  const isManualDemoRef = useRef(isManualDemo);
  const forceDemoSpikeRef = useRef(forceDemoSpike);
  const lastAiKeyRef = useRef<string>('');

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    isManualDemoRef.current = isManualDemo;
  }, [isManualDemo]);

  useEffect(() => {
    forceDemoSpikeRef.current = forceDemoSpike;
  }, [forceDemoSpike]);

  const isDemoMode = isManualDemo || isDemoFallback;

  const hasCriticalAlert =
    snapshot.global_risk_level === 'critical' ||
    snapshot.server_temp_c >= API_CONFIG.aiTriggerTempC ||
    snapshot.door_front_open ||
    snapshot.door_rear_open ||
    snapshot.vibration_status === 'critical' ||
    snapshot.recent_events.some((e) => e.severity === 'critical');

  const latestCriticalEvtId =
    snapshot.recent_events.find((e) => e.severity === 'critical')?.id ?? 'none';

  const criticalIncidentKey = hasCriticalAlert
    ? [
        snapshot.server_temp_c >= API_CONFIG.aiTriggerTempC ? 'TEMP_CRIT' : '',
        snapshot.door_front_open ? 'DOOR1' : '',
        snapshot.door_rear_open ? 'DOOR2' : '',
        snapshot.vibration_status === 'critical' ? 'IMPACT' : '',
        latestCriticalEvtId,
      ]
        .filter(Boolean)
        .join('|')
    : null;

  const showCriticalPopup =
    criticalIncidentKey !== null && criticalIncidentKey !== dismissedIncidentKey;

  const rotationPausedByCritical = autoRotate && hasCriticalAlert;

  // Si la emergencia desaparece, limpia el cierre manual para volver a saltar en la próxima
  useEffect(() => {
    if (!hasCriticalAlert && dismissedIncidentKey !== null) {
      setDismissedIncidentKey(null);
    }
  }, [hasCriticalAlert, dismissedIncidentKey]);

  // Suena de inmediato cuando salta la alerta grave y repite cada 12 s mientras no se cierre
  useEffect(() => {
    if (!showCriticalPopup || isMuted) return;
    hdmiAudio.playCriticalChime(false, true);
    const repeatId = window.setInterval(() => {
      if (!isMutedRef.current) {
        hdmiAudio.playCriticalChime(false, true);
      }
    }, 12000);
    return () => window.clearInterval(repeatId);
  }, [showCriticalPopup, criticalIncidentKey, isMuted]);

  const dismissCriticalPopup = useCallback(() => {
    hdmiAudio.unlock();
    if (criticalIncidentKey) {
      setDismissedIncidentKey(criticalIncidentKey);
    }
  }, [criticalIncidentKey]);

  // Emite alerta sonora HDMI únicamente ante eventos critical nuevos y registra historial
  const pushSnapshot = useCallback((next: DashboardSnapshot) => {
    setSnapshot(next);
    setHistory((prev) => {
      const point: HistoryPoint = {
        time: (next.rtc_time || new Date().toTimeString()).slice(0, 8),
        serverTemp: next.server_temp_c,
        cpuTemp: next.host_telemetry.cpu_temp_c,
        cpuPercent: next.host_telemetry.cpu_percent,
        memPercent: next.host_telemetry.mem_percent,
        vibrationG: next.vibration_g,
      };
      const updated = [...prev, point];
      return updated.length > MAX_HISTORY_POINTS
        ? updated.slice(updated.length - MAX_HISTORY_POINTS)
        : updated;
    });

    const newCriticalEvents = next.recent_events.filter(
      (evt) => evt.severity === 'critical' && !seenCriticalIdsRef.current.has(evt.id)
    );

    if (newCriticalEvents.length > 0) {
      for (const evt of newCriticalEvents) {
        seenCriticalIdsRef.current.add(evt.id);
      }
      hdmiAudio.playCriticalChime(isMutedRef.current);
    }

    if (seenCriticalIdsRef.current.size > 120) {
      const keep = Array.from(seenCriticalIdsRef.current).slice(-60);
      seenCriticalIdsRef.current = new Set(keep);
    }
  }, []);

  // Ciclo de polling cada 3 segundos
  useEffect(() => {
    let active = true;

    const runPoll = async () => {
      if (!active) return;

      if (isManualDemoRef.current) {
        demoTickRef.current += 1;
        const demo = generateDemoSnapshot(
          demoTickRef.current,
          forceDemoSpikeRef.current,
          prevTempRef.current
        );
        prevTempRef.current = demo.server_temp_c;
        if (!active) return;
        setIsOnline(false);
        pushSnapshot(demo);
        return;
      }

      try {
        const live = await fetchDashboardStatus(prevTempRef.current);
        if (!active) return;

        prevTempRef.current = live.server_temp_c;
        setIsOnline(true);
        setIsDemoFallback(false);

        const shouldExplainAi =
          live.server_temp_c >= API_CONFIG.aiTriggerTempC ||
          (live.thermal_diagnosis.cause_type !== '' &&
            live.thermal_diagnosis.cause_type !== 'OPERACION_NORMAL');

        if (shouldExplainAi) {
          const aiKey = `${live.server_temp_c.toFixed(1)}|${live.thermal_diagnosis.cause_type}|${live.source_host}`;
          if (aiKey !== lastAiKeyRef.current) {
            lastAiKeyRef.current = aiKey;
            setIsAiLoading(true);
            try {
              const explained = await fetchExplainTemperature(
                live.server_temp_c,
                live.thermal_diagnosis,
                live.source_host
              );
              if (active) {
                live.thermal_diagnosis = explained;
              }
            } catch {
              // Mantiene thermal_diagnosis base si el endpoint IA demora o falla
            } finally {
              if (active) setIsAiLoading(false);
            }
          }
        } else {
          lastAiKeyRef.current = '';
        }

        if (!active) return;
        pushSnapshot(live);
      } catch {
        if (!active) return;
        demoTickRef.current += 1;
        const fallback = generateDemoSnapshot(
          demoTickRef.current,
          forceDemoSpikeRef.current,
          prevTempRef.current
        );
        prevTempRef.current = fallback.server_temp_c;
        setIsOnline(false);
        setIsDemoFallback(true);
        setIsAiLoading(false);
        pushSnapshot(fallback);
      }
    };

    void runPoll();
    const timer = window.setInterval(() => {
      void runPoll();
    }, API_CONFIG.pollIntervalMs);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [pushSnapshot, isManualDemo]);

  // Reloj RTC en vivo cada 1 segundo
  useEffect(() => {
    const updateClock = () => {
      if (isOnline && snapshot.rtc_time && /^\d{2}:\d{2}:\d{2}/.test(snapshot.rtc_time)) {
        setClockText(snapshot.rtc_time.slice(0, 8));
      } else {
        setClockText(new Date().toTimeString().slice(0, 8));
      }
    };
    updateClock();
    const id = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(id);
  }, [isOnline, snapshot.rtc_time]);

  // Si aparece una alerta critical con rotación activa, fija inmediatamente Vista 1 (Resumen NOC)
  useEffect(() => {
    if (autoRotate && hasCriticalAlert && activeView !== 1) {
      setActiveViewState(1);
      setRotationSecondsLeft(ROTATION_INTERVAL_SEC);
    }
  }, [autoRotate, hasCriticalAlert, activeView]);

  // Temporizador de rotación automática cada 15 segundos
  useEffect(() => {
    if (!autoRotate || hasCriticalAlert) {
      setRotationSecondsLeft(ROTATION_INTERVAL_SEC);
      return;
    }

    const id = window.setInterval(() => {
      setRotationSecondsLeft((prev) => {
        if (prev <= 1) {
          setActiveViewState((curr) => (curr === 1 ? 2 : curr === 2 ? 3 : 1));
          return ROTATION_INTERVAL_SEC;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [autoRotate, hasCriticalAlert]);

  const setActiveView = useCallback((v: ViewId) => {
    hdmiAudio.unlock();
    setActiveViewState(v);
    setRotationSecondsLeft(ROTATION_INTERVAL_SEC);
  }, []);

  const toggleAutoRotate = useCallback(() => {
    hdmiAudio.unlock();
    setAutoRotate((prev) => !prev);
    setRotationSecondsLeft(ROTATION_INTERVAL_SEC);
  }, []);

  const toggleMute = useCallback(() => {
    hdmiAudio.unlock();
    setIsMuted((prev) => !prev);
  }, []);

  const toggleTechDetails = useCallback(() => {
    hdmiAudio.unlock();
    setShowTechDetails((prev) => !prev);
  }, []);

  const toggleTheme = useCallback(() => {
    hdmiAudio.unlock();
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const toggleDemoMode = useCallback(() => {
    hdmiAudio.unlock();
    setIsManualDemo((prev) => {
      const next = !prev;
      if (!next) {
        setForceDemoSpike(false);
        forceDemoSpikeRef.current = false;
      }
      return next;
    });
  }, []);

  const toggleDemoSpike = useCallback(() => {
    hdmiAudio.unlock();
    const nextSpike = !forceDemoSpikeRef.current;
    forceDemoSpikeRef.current = nextSpike;
    setForceDemoSpike(nextSpike);
    if (nextSpike) {
      setDismissedIncidentKey(null);
    }
    demoTickRef.current += 1;
    const next = generateDemoSnapshot(demoTickRef.current, nextSpike, prevTempRef.current);
    prevTempRef.current = next.server_temp_c;
    pushSnapshot(next);
    if (nextSpike && !isMutedRef.current) {
      hdmiAudio.playCriticalChime(false, true);
    }
  }, [pushSnapshot]);

  // Atajos de teclado globales (1, 2, 3, ←/→, R, M, I, L, D, T y Escape para cerrar alerta)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      hdmiAudio.unlock();

      switch (e.key) {
        case 'Escape':
          if (showCriticalPopup) {
            e.preventDefault();
            dismissCriticalPopup();
          }
          break;
        case '1':
          e.preventDefault();
          setActiveView(1);
          break;
        case '2':
          e.preventDefault();
          setActiveView(2);
          break;
        case '3':
          e.preventDefault();
          setActiveView(3);
          break;
        case 'ArrowRight':
          e.preventDefault();
          setActiveViewState((curr) => (curr === 1 ? 2 : curr === 2 ? 3 : 1));
          setRotationSecondsLeft(ROTATION_INTERVAL_SEC);
          break;
        case 'ArrowLeft':
          e.preventDefault();
          setActiveViewState((curr) => (curr === 1 ? 3 : curr === 3 ? 2 : 1));
          setRotationSecondsLeft(ROTATION_INTERVAL_SEC);
          break;
        case 'r':
        case 'R':
          e.preventDefault();
          toggleAutoRotate();
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          toggleMute();
          break;
        case 'i':
        case 'I':
          e.preventDefault();
          toggleTechDetails();
          break;
        case 'l':
        case 'L':
          e.preventDefault();
          toggleTheme();
          break;
        case 'd':
        case 'D':
          e.preventDefault();
          toggleDemoMode();
          break;
        case 't':
        case 'T':
          if (isManualDemoRef.current || isDemoFallback) {
            e.preventDefault();
            toggleDemoSpike();
          }
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    setActiveView,
    toggleAutoRotate,
    toggleMute,
    toggleTechDetails,
    toggleTheme,
    toggleDemoMode,
    toggleDemoSpike,
    isDemoFallback,
    showCriticalPopup,
    dismissCriticalPopup,
  ]);

  return {
    snapshot,
    history,
    isOnline,
    isDemoMode,
    isManualDemo,
    isAiLoading,
    activeView,
    autoRotate,
    rotationPausedByCritical,
    rotationSecondsLeft,
    isMuted,
    showTechDetails,
    theme,
    hasCriticalAlert,
    showCriticalPopup,
    clockText,
    forceDemoSpike,
    setActiveView,
    toggleAutoRotate,
    toggleMute,
    toggleTechDetails,
    toggleTheme,
    toggleDemoMode,
    toggleDemoSpike,
    dismissCriticalPopup,
  };
}
