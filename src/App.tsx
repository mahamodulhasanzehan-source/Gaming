/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Settings, Minimize2, HelpCircle, X, Square, Minus, Maximize2, Gamepad2, Palette, Lock, Unlock, Pause, Play } from 'lucide-react';
import { DayCard } from './components/cards/DayCard';
import { WeekCard } from './components/cards/WeekCard';
import { MonthCard } from './components/cards/MonthCard';
import { TotalCard } from './components/cards/TotalCard';
import { Stopwatch } from './components/Stopwatch';
import { Dashboard } from './components/Dashboard';
import { SettingsModal } from './components/modals/SettingsModal';
import { motion, AnimatePresence } from 'motion/react';
import { SyncManager } from './components/SyncManager';

export default function AppWrapper() {
  return (
    <>
      <SyncManager />
      <App />
    </>
  );
}

function App() {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isCompanionMode, setIsCompanionMode] = useState(false);
  const [companionModule, setCompanionModule] = useState('day'); // Default module for companion mode
  const [companionOpacity, setCompanionOpacity] = useState(1.0);
  const [isLocked, setIsLocked] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [toast, setToast] = useState<{message: string, onUndo?: () => void} | null>(null);

  const showToast = (message: string, onUndo?: () => void) => {
    setToast({ message, onUndo });
    setTimeout(() => {
      setToast(current => current?.message === message ? null : current);
    }, 3000);
  };

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    
    const loadSettings = () => {
      if (window.electronAPI) {
        window.electronAPI.getSettings().then((settings: any) => {
          if (settings.theme) {
            const root = document.documentElement;
            applyTheme(settings.theme, root, settings.customThemeColors);
          }
          if (settings.companionModule) {
            setCompanionModule(settings.companionModule);
          }
          if (settings.companionOpacity !== undefined) {
            setCompanionOpacity(settings.companionOpacity);
          }
        });
      }
    };

    // Apply theme on load
    loadSettings();
    
    return () => {
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (window.electronAPI && window.electronAPI.onCompanionModeChanged) {
      return window.electronAPI.onCompanionModeChanged(setIsCompanionMode);
    }
  }, []);

  const applyTheme = (themeName: string, root: HTMLElement, customThemeColors?: any) => {
    if (themeName === 'blue') {
      root.style.setProperty('--theme-color', '#3b82f6');
      root.style.setProperty('--theme-color-secondary', '#60a5fa');
      root.style.setProperty('--bg-color', '#070b19');
      root.style.setProperty('--bg-color-secondary', '#0f1524');
    } else if (themeName === 'red') {
      root.style.setProperty('--theme-color', '#ff3366');
      root.style.setProperty('--theme-color-secondary', '#ff9933');
      root.style.setProperty('--bg-color', '#1a0505');
      root.style.setProperty('--bg-color-secondary', '#240f0f');
    } else if (themeName === 'green') {
      root.style.setProperty('--theme-color', '#00ff88');
      root.style.setProperty('--theme-color-secondary', '#00e5ff');
      root.style.setProperty('--bg-color', '#051a0f');
      root.style.setProperty('--bg-color-secondary', '#0f2415');
    } else if (themeName === 'custom' && customThemeColors) {
      root.style.setProperty('--theme-color', customThemeColors.primary);
      root.style.setProperty('--theme-color-secondary', customThemeColors.secondary);
      root.style.setProperty('--bg-color', customThemeColors.bg);
      root.style.setProperty('--bg-color-secondary', customThemeColors.bgSecondary);
    }
  };

  const handleMinimize = () => {
    if (window.electronAPI) {
      window.electronAPI.minimize();
    }
  };

  const handleMaximize = () => {
    if (window.electronAPI && window.electronAPI.maximize) {
      window.electronAPI.maximize();
    }
  };

  const handleClose = () => {
    if (window.electronAPI && window.electronAPI.close) {
      window.electronAPI.close();
    }
  };

  const handleToggleCompanion = () => {
    if (window.electronAPI && window.electronAPI.toggleCompanionMode) {
      window.electronAPI.toggleCompanionMode();
    } else {
      setIsCompanionMode(!isCompanionMode);
    }
  };

  const handleToggleLock = () => {
    const newLockedState = !isLocked;
    setIsLocked(newLockedState);
    if (window.electronAPI && window.electronAPI.setIgnoreMouseEvents) {
      window.electronAPI.setIgnoreMouseEvents(newLockedState, { forward: true });
    }
  };

  const handleTogglePause = async () => {
    const newPaused = !isPaused;
    setIsPaused(newPaused);
    if (window.electronAPI && window.electronAPI.togglePause) {
      await window.electronAPI.togglePause(newPaused);
    }
  };

  const handleLockMouseEnter = () => {
    if (isLocked && window.electronAPI && window.electronAPI.setIgnoreMouseEvents) {
      window.electronAPI.setIgnoreMouseEvents(false);
    }
  };

  const handleLockMouseLeave = () => {
    if (isLocked && window.electronAPI && window.electronAPI.setIgnoreMouseEvents) {
      window.electronAPI.setIgnoreMouseEvents(true, { forward: true });
    }
  };

  const renderCompanionModule = () => {
    switch (companionModule) {
      case 'day':
        return <DayCard isCompanion={true} />; 
      case 'week':
        return <WeekCard isCompanion={true} />;
      case 'month':
        return <MonthCard isCompanion={true} />;
      case 'total':
        return <TotalCard isCompanion={true} />;
      case 'stopwatch':
        return <Stopwatch isCompanion={true} />;
      default: 
        return <DayCard isCompanion={true} />;
    }
  };

  return (
    <div className="absolute inset-0 text-white font-sans overflow-hidden flex flex-col items-center justify-center p-0" style={{ backgroundColor: 'var(--bg-color, #070b19)' }}>
      {/* Background Effects */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {/* Vibrant glowing orbs */}
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-[var(--theme-color)]/20 blur-[120px] rounded-full mix-blend-screen" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-[var(--theme-color-secondary)]/20 blur-[120px] rounded-full mix-blend-screen" />
        <div className="absolute top-[30%] left-[40%] w-[30%] h-[30%] bg-[var(--theme-color)]/10 blur-[100px] rounded-full mix-blend-screen" />
        
        {/* Doodles / Floating Shapes */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.03]" xmlns="http://www.w3.org/2000/svg">
          <pattern id="doodles" x="0" y="0" width="200" height="200" patternUnits="userSpaceOnUse">
            <path d="M 20 20 Q 40 10 60 20 T 100 20" fill="none" stroke="white" strokeWidth="2" />
            <circle cx="150" cy="40" r="10" fill="none" stroke="white" strokeWidth="2" />
            <rect x="30" y="120" width="20" height="20" fill="none" stroke="white" strokeWidth="2" transform="rotate(15 40 130)" />
            <path d="M 120 150 L 140 120 L 160 150 Z" fill="none" stroke="white" strokeWidth="2" />
            <path d="M 180 80 C 190 60 170 40 180 20" fill="none" stroke="white" strokeWidth="2" />
            <circle cx="80" cy="90" r="2" fill="white" />
            <circle cx="110" cy="180" r="3" fill="white" />
            <circle cx="10" cy="160" r="1.5" fill="white" />
          </pattern>
          <rect x="0" y="0" width="100%" height="100%" fill="url(#doodles)" />
        </svg>

        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] opacity-30 mix-blend-screen" />
        
        {/* Subtle grid lines */}
        <div className="absolute inset-0" style={{
          backgroundImage: `linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)`,
          backgroundSize: '100px 100px'
        }} />
      </div>

      <AnimatePresence mode="wait">
        {isCompanionMode ? (
          <motion.div 
            key="companion"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ type: "spring", damping: 20, stiffness: 200 }}
            className={`absolute inset-0 text-white font-sans overflow-hidden flex flex-col items-center justify-center p-0 border border-white/10 rounded-lg @container ${isPaused ? 'pointer-events-none' : ''}`}
            style={{ opacity: companionOpacity, backgroundColor: 'var(--bg-color, #070b19)' }}
          >
            {isPaused && (
              <div 
                className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 hover:bg-black/50 backdrop-blur-md transition-colors cursor-pointer pointer-events-auto"
                onClick={handleTogglePause}
                onMouseEnter={handleLockMouseEnter}
                onMouseLeave={handleLockMouseLeave}
                title="Click anywhere to unpause"
              >
                <div className="bg-[var(--theme-color)]/10 p-[max(12px,4cqw)] rounded-full shadow-2xl backdrop-blur-lg border border-[var(--theme-color)]/30 hover:scale-110 transition-transform">
                  <Play className="w-[max(32px,10cqw)] h-[max(32px,10cqw)] text-[var(--theme-color)] translate-x-[5%]" />
                </div>
              </div>
            )}
            <div className={`w-full h-full flex flex-col transition-all duration-300 ${isPaused ? 'opacity-20 grayscale blur-[2px] pointer-events-none' : ''}`}>
              <header className="flex-shrink-0 flex items-center justify-between w-full p-[max(4px,2cqw)] bg-white/5" style={{ WebkitAppRegion: isLocked ? 'no-drag' : 'drag' } as any}>
                <div className="flex items-center gap-[1cqw] min-w-0 flex-shrink pr-2">
                  <Gamepad2 className="w-[max(12px,4cqw)] h-[max(12px,4cqw)] flex-shrink-0 text-[var(--theme-color)]" />
                  <div className="text-[max(10px,3.5cqw)] font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] truncate">Gaming?</div>
                </div>
                <div className="flex items-center gap-[0.5cqw] flex-shrink-0" style={{ WebkitAppRegion: 'no-drag' } as any}>
                  {isLocked && (
                    <button
                      onClick={handleTogglePause}
                      onMouseEnter={handleLockMouseEnter}
                      onMouseLeave={handleLockMouseLeave}
                      className={`p-[max(4px,1cqw)] hover:bg-white/10 rounded-md transition-colors pointer-events-auto flex-shrink-0 ${isPaused ? 'text-[var(--theme-color)] bg-[var(--theme-color)]/10' : 'text-[var(--theme-color)]/70 hover:text-[var(--theme-color)]'}`}
                      title={isPaused ? "Unpause" : "Pause Tracking & Lock Screen"}
                    >
                      {isPaused ? <Play className="w-[max(10px,3cqw)] h-[max(10px,3cqw)]" /> : <Pause className="w-[max(10px,3cqw)] h-[max(10px,3cqw)]" />}
                    </button>
                  )}
                  <button 
                    onClick={handleToggleLock} 
                    onMouseEnter={handleLockMouseEnter}
                    onMouseLeave={handleLockMouseLeave}
                    className={`p-[max(4px,1cqw)] hover:bg-white/10 flex-shrink-0 rounded-md transition-colors ${isLocked ? 'text-[var(--theme-color)] bg-[var(--theme-color)]/10' : 'text-[var(--theme-color)]/70 hover:text-[var(--theme-color)]'}`} 
                    title={isLocked ? "Unlock Position" : "Lock Position"}
                  >
                    {isLocked ? <Lock className="w-[max(10px,3cqw)] h-[max(10px,3cqw)]" /> : <Unlock className="w-[max(10px,3cqw)] h-[max(10px,3cqw)]" />}
                  </button>
                  {!isLocked && (
                    <>
                      <button onClick={handleToggleCompanion} className="p-[max(4px,1cqw)] flex-shrink-0 hover:bg-white/10 rounded-md transition-colors" title="Expand">
                        <Maximize2 className="w-[max(10px,3cqw)] h-[max(10px,3cqw)] text-[var(--theme-color)]/70 hover:text-[var(--theme-color)]" />
                      </button>
                      <button onClick={handleClose} className="p-[max(4px,1cqw)] flex-shrink-0 hover:bg-red-500/20 rounded-md transition-colors" title="Close">
                        <X className="w-[max(10px,3cqw)] h-[max(10px,3cqw)] text-[var(--theme-color)]/70 hover:text-red-400" />
                      </button>
                    </>
                  )}
                </div>
              </header>
              <div className="flex-1 min-h-0 flex flex-col items-stretch justify-center w-full p-[max(4px,2cqw)]">
                {renderCompanionModule()}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="normal"
            initial={{ opacity: 0, scale: 1.1 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.1 }}
            transition={{ type: "spring", damping: 25, stiffness: 150 }}
            className="absolute inset-0 text-white font-sans overflow-hidden flex flex-col items-center justify-center p-0"
          >
            {/* Main App Window (Simulating Desktop App) */}
            <div className="relative w-full h-full backdrop-blur-2xl border-white/5 shadow-2xl flex flex-col overflow-hidden" style={{ backgroundColor: 'color-mix(in srgb, var(--bg-color-secondary, #0f1524) 70%, transparent)' }}>
              
              {/* Header */}
              <header className="flex items-center justify-between pt-4 pb-2 px-6 relative z-10" style={{ WebkitAppRegion: 'drag' } as any}>
                <div className="flex-1 flex items-center gap-4">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[var(--theme-color)] to-[var(--theme-color-secondary)] flex items-center justify-center shadow-[0_0_15px_var(--theme-color)]">
                    <Gamepad2 className="w-5 h-5 text-[#050505]" />
                  </div>
                </div>
                <div className="flex flex-col items-center justify-center flex-1">
                  <h1 className="text-4xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] drop-shadow-[0_2px_10px_rgba(0,0,0,0.5)] flex items-start gap-1">
                    Gaming?
                    <HelpCircle className="w-4 h-4 text-[var(--theme-color)]/50 mt-1 cursor-help" style={{ WebkitAppRegion: 'no-drag' } as any} />
                  </h1>
                  <div className="text-sm font-mono text-white/60 mt-1">
                    {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 flex-1" style={{ WebkitAppRegion: 'no-drag' } as any}>
                  <button onClick={handleToggleCompanion} className="p-2 hover:bg-white/10 rounded-full transition-colors" title="Companion Mode">
                    <Minimize2 className="w-4 h-4 text-white/70" />
                  </button>
                  <button onClick={handleMinimize} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                    <Minus className="w-4 h-4 text-white/70" />
                  </button>
                  <button onClick={handleMaximize} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                    <Square className="w-4 h-4 text-white/70" />
                  </button>
                  <button onClick={handleClose} className="p-2 hover:bg-red-500/80 rounded-full transition-colors">
                    <X className="w-4 h-4 text-white/70" />
                  </button>
                </div>
              </header>

              {/* Main Content */}
              <main id="dashboard-capture" className="flex-1 px-8 pb-4 overflow-hidden z-10 flex flex-col">
                <Dashboard />
              </main>

              {/* Footer Navigation */}
              <footer className="h-14 border-t border-white/5 bg-white/[0.02] flex items-center justify-center gap-12 z-10">
                <button 
                  onClick={() => setIsSettingsOpen(true)}
                  className="flex flex-col items-center gap-1 text-white/50 hover:text-white transition-colors group"
                >
                  <Settings className="w-4 h-4 group-hover:rotate-45 transition-transform duration-300" />
                  <span className="text-[10px] uppercase tracking-wider font-medium">Settings</span>
                </button>
              </footer>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      <SettingsModal 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)} 
        setCompanionModule={setCompanionModule} 
        setCompanionOpacity={setCompanionOpacity} 
        currentCompanionModule={companionModule} 
        currentCompanionOpacity={companionOpacity}
        onShowToast={showToast}
      />

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div 
            initial={{ opacity: 0, y: 50, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: 50, x: "-50%" }}
            className="fixed bottom-20 left-1/2 bg-[#151b2b] border border-white/10 rounded-full px-5 py-3 shadow-2xl z-[200] flex items-center gap-4 backdrop-blur-xl"
          >
            <span className="text-sm text-white font-medium">{toast.message}</span>
            {toast.onUndo && (
              <button 
                onClick={() => { toast.onUndo?.(); setToast(null); }} 
                className="text-sm text-[var(--theme-color)] font-bold hover:underline"
              >
                Undo
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
