import React, { useEffect, useRef } from 'react';
import { AuditView } from './components/AuditView';
import { CriticalAlertModal } from './components/CriticalAlertModal';
import { EventsDevicesView } from './components/EventsDevicesView';
import { NocOverview } from './components/NocOverview';
import { Sidebar } from './components/Sidebar';
import { useSentinelMonitor } from './hooks/useSentinelMonitor';

export const App: React.FC = () => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const {
    snapshot,
    history,
    isOnline,
    isDemoMode,
    isAiLoading,
    activeView,
    autoRotate,
    rotationPausedByCritical,
    rotationSecondsLeft,
    isMuted,
    showTechDetails,
    theme,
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
  } = useSentinelMonitor();

  const isDark = theme === 'dark';
  const alertCount = snapshot.recent_events.filter(
    (e) => e.severity === 'critical' || e.severity === 'warning'
  ).length;

  // Al cambiar de vista, regresa suavemente arriba
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeView]);

  return (
    <div
      className={`w-screen h-screen flex items-center justify-center overflow-hidden transition-colors ${
        isDark ? 'bg-[#090B17]' : 'bg-[#E6ECF7]'
      }`}
    >
      {/* Marco 1024x600 con barra lateral fija y contenido con scroll vertical para ratón */}
      <div
        className={`relative sentinel-stage flex min-[1025px]:rounded-2xl min-[1025px]:shadow-[0_20px_50px_rgba(79,70,229,0.18)] min-[1025px]:outline min-[1025px]:outline-1 ${
          isDark
            ? 'bg-[#0D1021] min-[1025px]:outline-[#252C52]'
            : 'bg-[#F3F6FC] min-[1025px]:outline-[#CBD5E1]'
        }`}
      >
        <Sidebar
          activeView={activeView}
          theme={theme}
          isOnline={isOnline}
          isDemoMode={isDemoMode}
          forceDemoSpike={forceDemoSpike}
          coolingMode={snapshot.cooling_mode}
          globalRiskLevel={snapshot.global_risk_level}
          alertCount={alertCount}
          autoRotate={autoRotate}
          rotationPausedByCritical={rotationPausedByCritical}
          rotationSecondsLeft={rotationSecondsLeft}
          isMuted={isMuted}
          showTechDetails={showTechDetails}
          clockText={clockText}
          onSelectView={setActiveView}
          onToggleTheme={toggleTheme}
          onToggleTechDetails={toggleTechDetails}
          onToggleRotate={toggleAutoRotate}
          onToggleMute={toggleMute}
          onToggleDemo={toggleDemoMode}
          onToggleDemoSpike={toggleDemoSpike}
        />

        {/* Área principal desplazable verticalmente con la ruedita del ratón */}
        <main
          ref={scrollRef}
          className="flex-1 min-w-0 h-[600px] sentinel-scroll"
        >
          {activeView === 1 && (
            <NocOverview
              snapshot={snapshot}
              history={history}
              isAiLoading={isAiLoading}
              showTechDetails={showTechDetails}
              theme={theme}
              onSelectView={setActiveView}
            />
          )}
          {activeView === 2 && (
            <AuditView
              snapshot={snapshot}
              history={history}
              showTechDetails={showTechDetails}
              theme={theme}
            />
          )}
          {activeView === 3 && (
            <EventsDevicesView
              snapshot={snapshot}
              showTechDetails={showTechDetails}
              theme={theme}
            />
          )}
        </main>

        {showCriticalPopup && (
          <CriticalAlertModal
            snapshot={snapshot}
            theme={theme}
            isMuted={isMuted}
            onDismiss={dismissCriticalPopup}
            onToggleMute={toggleMute}
          />
        )}
      </div>
    </div>
  );
};

export default App;
