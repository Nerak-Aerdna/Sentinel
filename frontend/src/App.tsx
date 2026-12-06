import React from 'react';
import { AuditView } from './components/AuditView';
import { EventsDevicesView } from './components/EventsDevicesView';
import { NocOverview } from './components/NocOverview';
import { TopBar } from './components/TopBar';
import { useSentinelMonitor } from './hooks/useSentinelMonitor';

export const App: React.FC = () => {
  const {
    snapshot,
    isOnline,
    isDemoMode,
    isAiLoading,
    activeView,
    autoRotate,
    rotationPausedByCritical,
    rotationSecondsLeft,
    isMuted,
    showTechDetails,
    clockText,
    setActiveView,
    toggleAutoRotate,
    toggleMute,
    toggleTechDetails,
    toggleDemoMode,
  } = useSentinelMonitor();

  return (
    <div className="w-screen h-screen bg-[#05080F] flex items-center justify-center overflow-hidden">
      {/* Viewport fijo exacto 1024x600 px sin scroll para pantalla HDMI 7" sin táctil */}
      <div className="sentinel-stage flex flex-col min-[1025px]:outline min-[1025px]:outline-1 min-[1025px]:outline-[#1F2A44] min-[1025px]:shadow-2xl">
        <TopBar
          isOnline={isOnline}
          isDemoMode={isDemoMode}
          clockText={clockText}
          coolingMode={snapshot.cooling_mode}
          globalRiskLevel={snapshot.global_risk_level}
          globalRiskScore={snapshot.global_risk_score}
          activeView={activeView}
          autoRotate={autoRotate}
          rotationPausedByCritical={rotationPausedByCritical}
          rotationSecondsLeft={rotationSecondsLeft}
          isMuted={isMuted}
          showTechDetails={showTechDetails}
          onSelectView={setActiveView}
          onToggleRotate={toggleAutoRotate}
          onToggleMute={toggleMute}
          onToggleTechDetails={toggleTechDetails}
          onToggleDemo={toggleDemoMode}
        />

        {activeView === 1 && (
          <NocOverview
            snapshot={snapshot}
            isAiLoading={isAiLoading}
            showTechDetails={showTechDetails}
          />
        )}
        {activeView === 2 && (
          <AuditView snapshot={snapshot} showTechDetails={showTechDetails} />
        )}
        {activeView === 3 && (
          <EventsDevicesView snapshot={snapshot} showTechDetails={showTechDetails} />
        )}
      </div>
    </div>
  );
};

export default App;
