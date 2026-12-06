import { useCallback, useEffect, useRef, useState } from 'react';
import { API_CONFIG, fetchDashboardStatus, fetchExplainTemperature } from '../services/api';
import { generateDemoSnapshot } from '../services/demoData';
import type { DashboardSnapshot, ViewId } from '../types/sentinel';
import { hdmiAudio } from '../utils/audioAlert';

const ROTATION_INTERVAL_SEC = 15;

export interface SentinelMonitorState {
  snapshot: DashboardSnapshot;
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
  hasCriticalAlert: boolean;
  clockText: string;
  forceDemoSpike: boolean;
  setActiveView: (v: ViewId) => void;
  toggleAutoRotate: () => void;
  toggleMute: () => void;
  toggleTechDetails: () => void;
  toggleDemoMode: () => void;
  toggleDemoSpike: () => void;
}

export function useSentinelMonitor(): SentinelMonitorState {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot>(() =>
    generateDemoSnapshot(0, false)
  );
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
    snapshot.recent_events.some((e) => e.severity === 'critical');

  const rotationPausedByCritical = autoRotate && hasCriticalAlert;

  // Emite alerta sonora HDMI únicamente ante eventos critical nuevos
  const processCriticalAudio = useCallback((next: DashboardSnapshot) => {
    const newCriticalEvents = next.recent_events.filter(
      (evt) => evt.severity === 'critical' && !seenCriticalIdsRef.current.has(evt.id)
    );

    if (newCriticalEvents.length > 0) {
      for (const evt of newCriticalEvents) {
        seenCriticalIdsRef.current.add(evt.id);
      }
      hdmiAudio.playCriticalChime(isMutedRef.current);
    }

    // Mantiene el Set acotado para consumo mínimo de memoria en RPi 4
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
        setSnapshot(demo);
        processCriticalAudio(demo);
        return;
      }

      try {
        const live = await fetchDashboardStatus(prevTempRef.current);
        if (!active) return;

        prevTempRef.current = live.server_temp_c;
        setIsOnline(true);
        setIsDemoFallback(false);

        // Disparo automático de IA Explicable sin esperar interacción del usuario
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
        setSnapshot(live);
        processCriticalAudio(live);
      } catch {
        // Fallback automático a Modo Demo si el backend no responde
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
        setSnapshot(fallback);
        processCriticalAudio(fallback);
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
  }, [processCriticalAudio, isManualDemo]);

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

  const toggleDemoMode = useCallback(() => {
    hdmiAudio.unlock();
    setIsManualDemo((prev) => {
      const next = !prev;
      if (!next) {
        setForceDemoSpike(false);
      }
      return next;
    });
  }, []);

  const toggleDemoSpike = useCallback(() => {
    hdmiAudio.unlock();
    const nextSpike = !forceDemoSpikeRef.current;
    forceDemoSpikeRef.current = nextSpike;
    setForceDemoSpike(nextSpike);
    demoTickRef.current += 1;
    setSnapshot((curr) => {
      const next = generateDemoSnapshot(demoTickRef.current, nextSpike, curr.server_temp_c);
      prevTempRef.current = next.server_temp_c;
      processCriticalAudio(next);
      return next;
    });
  }, [processCriticalAudio]);

  // Atajos de teclado globales (1, 2, 3, ←/→, R, M, D y T para simular pico en Demo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      hdmiAudio.unlock();

      switch (e.key) {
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
    toggleDemoMode,
    toggleDemoSpike,
    isDemoFallback,
  ]);

  return {
    snapshot,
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
    hasCriticalAlert,
    clockText,
    forceDemoSpike,
    setActiveView,
    toggleAutoRotate,
    toggleMute,
    toggleTechDetails,
    toggleDemoMode,
    toggleDemoSpike,
  };
}
