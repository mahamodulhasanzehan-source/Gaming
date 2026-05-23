import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Palette, Clock, Settings, Download, Cloud, Activity, BarChart2 } from 'lucide-react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, ResponsiveContainer } from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { TimingDeductModal } from './TimingDeductModal';
import { MoreColorsModal } from './MoreColorsModal';
import { auth } from '../../lib/firebase';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  setCompanionModule?: (module: string) => void;
  setCompanionOpacity?: (opacity: number) => void;
  currentCompanionModule?: string;
  currentCompanionOpacity?: number;
  onShowToast?: (message: string, onUndo?: () => void) => void;
}

export function SettingsModal({ 
  isOpen, 
  onClose, 
  setCompanionModule, 
  setCompanionOpacity,
  currentCompanionModule = 'day',
  currentCompanionOpacity = 1.0,
  onShowToast
}: SettingsModalProps) {
  const [openAtLogin, setOpenAtLogin] = useState(true); // Always true
  const [runInBackground, setRunInBackground] = useState(true);
  const [theme, setTheme] = useState('blue');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [hideCompletedTasks, setHideCompletedTasks] = useState(false);
  const [isTimingDeductOpen, setIsTimingDeductOpen] = useState(false);
  const [timingDeductMode, setTimingDeductMode] = useState<'deduct' | 'add'>('deduct');
  const [localOpacity, setLocalOpacity] = useState(Math.round(currentCompanionOpacity * 100).toString());
  const [user, setUser] = useState(auth.currentUser);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(setUser);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    setLocalOpacity(Math.round(currentCompanionOpacity * 100).toString());
  }, [currentCompanionOpacity]);

  const [customColors, setCustomColors] = useState({
    primary: '#3b82f6',
    secondary: '#60a5fa',
    bg: '#070b19',
    bgSecondary: '#0f1524',
    hue: 217,
    saturation: 91,
    lightness: 60
  });
  const [isMoreColorsOpen, setIsMoreColorsOpen] = useState(false);

  useEffect(() => {
    const savedHideCompleted = localStorage.getItem('hideCompletedTasks') === 'true';
    setHideCompletedTasks(savedHideCompleted);
    
    if (window.electronAPI && isOpen) {
      window.electronAPI.getSettings().then((settings: any) => {
        setOpenAtLogin(settings.openAtLogin);
        setRunInBackground(settings.runInBackground);
        if (settings.customThemeColors) {
          setCustomColors({
            ...settings.customThemeColors,
            hue: settings.customThemeColors.hue ?? 280,
            saturation: settings.customThemeColors.saturation ?? 100,
            lightness: settings.customThemeColors.lightness ?? 60
          });
        }
        if (settings.theme) {
          setTheme(settings.theme);
          applyTheme(settings.theme, settings.customThemeColors);
        }
      });
    }
  }, [isOpen]);

  const applyTheme = (themeName: string, customThemeColors?: any) => {
    const root = document.documentElement;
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
    } else if (themeName === 'custom') {
      const colors = customThemeColors || customColors;
      root.style.setProperty('--theme-color', colors.primary);
      root.style.setProperty('--theme-color-secondary', colors.secondary);
      root.style.setProperty('--bg-color', colors.bg);
      root.style.setProperty('--bg-color-secondary', colors.bgSecondary);
    }
  };

  const handleThemeChange = async (newTheme: string) => {
    setTheme(newTheme);
    applyTheme(newTheme);
    if (window.electronAPI) {
      await window.electronAPI.setSetting('theme', newTheme);
    }
  };

  const handleCustomThemeSave = async (primary: string, secondary: string, bg: string, bgSecondary: string, hue: number, saturation: number, lightness: number) => {
    const newColors = { primary, secondary, bg, bgSecondary, hue, saturation, lightness };
    setCustomColors(newColors);
    setTheme('custom');
    applyTheme('custom', newColors);
    if (window.electronAPI) {
      await window.electronAPI.setSetting('customThemeColors', newColors);
      await window.electronAPI.setSetting('theme', 'custom');
    }
  };

  const handleToggleLogin = async () => {
    const newValue = !openAtLogin;
    setOpenAtLogin(newValue);
    if (window.electronAPI) {
      await window.electronAPI.setSetting('openAtLogin', newValue);
    }
  };

  const handleToggleBackground = async () => {
    const newValue = !runInBackground;
    setRunInBackground(newValue);
    if (window.electronAPI) {
      await window.electronAPI.setSetting('runInBackground', newValue);
    }
  };

  const handleToggleHideCompleted = () => {
    const newValue = !hideCompletedTasks;
    setHideCompletedTasks(newValue);
    localStorage.setItem('hideCompletedTasks', String(newValue));
    window.dispatchEvent(new Event('hideCompletedTasksChanged'));
  };

  const [totalData, setTotalData] = useState<any[]>([]);
  const [showTotalPrompt, setShowTotalPrompt] = useState(false);
  const [tempChartType, setTempChartType] = useState<'line' | 'bar' | null>(null);

  useEffect(() => {
    const fetchTotalData = async () => {
      try {
        if (window.electronAPI && window.electronAPI.getRawUsage) {
          const usage = await window.electronAPI.getRawUsage();
          const dates = Object.keys(usage || {}).sort();
          if (dates.length > 0) {
            const points = dates.map((dateStr) => {
              const dayApps = usage[dateStr] || {};
              const totalSeconds = Object.values(dayApps).reduce(
                (acc: number, curr: any) => acc + (typeof curr === 'number' ? curr : 0),
                0
              );
              const dateObj = new Date(dateStr + 'T00:00:00');
              const label = dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
              return {
                name: label,
                value: Math.round((totalSeconds / 3600) * 10) / 10
              };
            });
            setTotalData(points);
          } else {
            generateMockTotalData();
          }
        } else {
          generateMockTotalData();
        }
      } catch (e) {
        generateMockTotalData();
      }
    };

    const generateMockTotalData = () => {
      const mockPoints = [];
      const now = new Date();
      for (let i = 29; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        mockPoints.push({
          name: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
          value: Math.round((2 + Math.random() * 8) * 10) / 10
        });
      }
      setTotalData(mockPoints);
    };

    if (isOpen) {
      fetchTotalData();
    }
  }, [isOpen]);

  const handleCaptureElement = async (elementId: string, filename: string) => {
    const element = document.getElementById(elementId);
    if (!element) {
      if (onShowToast) onShowToast("Failed to find module to download.");
      return;
    }

    try {
      const { toPng } = await import('html-to-image');
      
      const rootStyle = getComputedStyle(document.documentElement);
      const themeColor = rootStyle.getPropertyValue('--theme-color').trim();
      const themeColorSecondary = rootStyle.getPropertyValue('--theme-color-secondary').trim();
      const bgColor = rootStyle.getPropertyValue('--bg-color').trim() || '#070b19';

      const dataUrl = await toPng(element, {
        cacheBust: true,
        skipFonts: true,
        styleSheetFilter: (styleSheet: any) => {
          try {
            if (!styleSheet.href) return true;
            return styleSheet.href.startsWith(window.location.origin);
          } catch (e) {
            return false;
          }
        },
        backgroundColor: bgColor,
        style: {
          padding: '24px',
          borderRadius: '16px',
        },
        pixelRatio: 3,
        onClone: (clonedDoc: any) => {
          const style = clonedDoc.createElement('style');
          style.innerHTML = `
            *::-webkit-scrollbar { display: none !important; }
            * { scrollbar-width: none !important; -ms-overflow-style: none !important; }
            .markdown-body { color: white !important; }
            stop[stop-color^="var(--theme-color)"] { stop-color: ${themeColor} !important; }
            stop[stop-color^="var(--theme-color-secondary)"] { stop-color: ${themeColorSecondary} !important; }
          `;
          clonedDoc.head.appendChild(style);
          
          const clonedElement = clonedDoc.getElementById(elementId);
          if (clonedElement) {
            clonedElement.style.backgroundColor = bgColor;
            clonedElement.style.color = 'white';
            clonedElement.style.borderRadius = '16px';
            clonedElement.style.border = '1px solid rgba(255,255,255,0.1)';
            clonedElement.style.boxShadow = '0 25px 50px -12px rgba(0,0,0,0.5)';
            
            const buttonsToHide = clonedElement.querySelectorAll('button');
            buttonsToHide.forEach((btn: any) => {
              btn.style.display = 'none';
            });
          }
        }
      } as any);
      
      const link = document.createElement('a');
      link.download = `${filename}.png`;
      link.href = dataUrl;
      link.click();
      
      if (onShowToast) onShowToast(`${filename} download complete!`);
    } catch (err) {
      console.error('oops, something went wrong!', err);
      if (onShowToast) onShowToast("Failed to generate PNG");
    }
  };

  const handleSelectTotalType = (type: 'bar' | 'line') => {
    setTempChartType(type);
    setShowTotalPrompt(false);
    
    setTimeout(async () => {
      await handleCaptureElement('hidden-total-chart', `gaming-stats-total-${type}`);
      setTempChartType(null);
    }, 250);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Settings">
      <div className="flex flex-col gap-8">
        
        {/* General Settings */}
        <div className="flex flex-col gap-6">
          <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider">General</h3>
          
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col">
              <span className="text-sm font-medium text-white">Timing Deduct</span>
              <span className="text-xs text-white/50 mt-0.5">Remove inaccurate screen time</span>
            </div>
            <button
              onClick={() => {
                setTimingDeductMode('deduct');
                setIsTimingDeductOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-sm text-white transition-all hover:scale-105 active:scale-95 shrink-0"
            >
              <Clock className="w-4 h-4 text-red-500" />
              Deduct Time
            </button>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col">
              <span className="text-sm font-medium text-white">Timing Add</span>
              <span className="text-xs text-white/50 mt-0.5">Manually log screensaver/gaming hours</span>
            </div>
            <button
              onClick={() => {
                setTimingDeductMode('add');
                setIsTimingDeductOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-sm text-white transition-all hover:scale-105 active:scale-95 shrink-0"
            >
              <Clock className="w-4 h-4 text-green-500" />
              Add Time
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 opacity-50 cursor-not-allowed">
            <div className="flex flex-col">
              <span className="text-sm font-medium text-white">Launch on Startup</span>
              <span className="text-xs text-white/50 mt-0.5">Automatically start tracking when PC turns on</span>
            </div>
            <button 
              disabled
              className={`w-12 h-6 rounded-full transition-colors relative bg-[var(--theme-color)] shrink-0`}
            >
              <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all left-7`} />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col">
              <span className="text-sm font-medium text-white">Run in Background</span>
              <span className="text-xs text-white/50 mt-0.5">Keep tracking when window is closed</span>
            </div>
            <button 
              onClick={handleToggleBackground}
              className={`w-12 h-6 rounded-full transition-colors relative shrink-0 ${runInBackground ? 'bg-[var(--theme-color)]' : 'bg-white/10'}`}
            >
              <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${runInBackground ? 'left-7' : 'left-1'}`} />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col">
              <span className="text-sm font-medium text-white">Hide Completed Notes</span>
              <span className="text-xs text-white/50 mt-0.5">Automatically hide completed tasks in the notes module</span>
            </div>
            <button 
              onClick={handleToggleHideCompleted}
              className={`w-12 h-6 rounded-full transition-colors relative shrink-0 ${hideCompletedTasks ? 'bg-[var(--theme-color)]' : 'bg-white/10'}`}
            >
              <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${hideCompletedTasks ? 'left-7' : 'left-1'}`} />
            </button>
          </div>
        </div>

        {/* Companion Mode */}
        <div className="flex flex-col gap-6 pt-6 border-t border-white/5">
          <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider">Companion Mode</h3>
          
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 relative">
              <span className="text-sm font-medium text-white">Module to Display</span>
              <div className="relative">
                <button 
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className="w-full flex items-center justify-between bg-white/5 border border-white/10 rounded-xl text-sm text-white px-4 py-3 outline-none focus:border-[var(--theme-color)] cursor-pointer hover:bg-white/10 transition-colors"
                >
                  <span className="capitalize font-medium">{currentCompanionModule === 'total' ? 'Overall' : currentCompanionModule}</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`text-white/50 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`}><path d="m6 9 6 6 6-6"/></svg>
                </button>
                
                {isDropdownOpen && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-[#151b2b]/95 border border-white/10 rounded-xl shadow-2xl z-50 overflow-hidden backdrop-blur-xl">
                    {[
                      { value: 'day', label: 'Day' },
                      { value: 'week', label: 'Week' },
                      { value: 'month', label: 'Month' },
                      { value: 'total', label: 'Overall' },
                      { value: 'stopwatch', label: 'Stopwatch' }
                    ].map(opt => (
                      <button
                        key={opt.value}
                        onClick={() => {
                          if (setCompanionModule) setCompanionModule(opt.value);
                          if (window.electronAPI) window.electronAPI.setSetting('companionModule', opt.value);
                          setIsDropdownOpen(false);
                        }}
                        className={`w-full text-left px-4 py-3 text-sm transition-colors ${currentCompanionModule === opt.value ? 'bg-[var(--theme-color)]/20 text-[var(--theme-color)] font-medium' : 'text-white/80 hover:bg-white/10 hover:text-white'}`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-white">Window Opacity (%)</span>
              <input 
                type="number" 
                value={localOpacity}
                onChange={(e) => setLocalOpacity(e.target.value)}
                onBlur={() => {
                  let val = parseInt(localOpacity);
                  if (isNaN(val)) val = 30;
                  if (val < 30) val = 30;
                  if (val > 100) val = 100;
                  setLocalOpacity(val.toString());
                  const opacity = val / 100;
                  if (setCompanionOpacity) setCompanionOpacity(opacity);
                  if (window.electronAPI) window.electronAPI.setSetting('companionOpacity', opacity);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-[var(--theme-color)] transition-colors"
              />
            </div>
          </div>
        </div>

        {/* Theme Settings */}
        <div className="flex flex-col gap-6 pt-6 border-t border-white/5">
          <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider">Theme</h3>
          
          <div className="grid grid-cols-2 gap-3">
            <button 
              onClick={() => handleThemeChange('blue')} 
              className={`relative flex flex-col items-center justify-center p-4 rounded-xl border transition-all ${theme === 'blue' ? 'border-blue-500 bg-blue-500/10' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
            >
              <div className="w-8 h-8 rounded-full bg-blue-500 mb-2 shadow-[0_0_15px_rgba(59,130,246,0.5)]" />
              <span className="text-sm font-medium text-white">Blue</span>
            </button>
            
            <button 
              onClick={() => handleThemeChange('red')} 
              className={`relative flex flex-col items-center justify-center p-4 rounded-xl border transition-all ${theme === 'red' ? 'border-red-500 bg-red-500/10' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
            >
              <div className="w-8 h-8 rounded-full bg-red-500 mb-2 shadow-[0_0_15px_rgba(239,68,68,0.5)]" />
              <span className="text-sm font-medium text-white">Red</span>
            </button>
            
            <button 
              onClick={() => handleThemeChange('green')} 
              className={`relative flex flex-col items-center justify-center p-4 rounded-xl border transition-all ${theme === 'green' ? 'border-green-500 bg-green-500/10' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
            >
              <div className="w-8 h-8 rounded-full bg-green-500 mb-2 shadow-[0_0_15px_rgba(34,197,94,0.5)]" />
              <span className="text-sm font-medium text-white">Green</span>
            </button>
            
            <button 
              onClick={() => setIsMoreColorsOpen(true)} 
              className={`relative flex flex-col items-center justify-center p-4 rounded-xl border transition-all ${theme === 'custom' ? 'border-[var(--theme-color)] bg-[var(--theme-color)]/10' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
            >
              <div className="w-8 h-8 rounded-full mb-2 shadow-[0_0_15px_var(--theme-color)]" style={{ background: 'linear-gradient(to bottom right, var(--theme-color), var(--theme-color-secondary))' }} />
              <span className="text-sm font-medium text-white">More</span>
            </button>
          </div>
        </div>

        {/* Appearance & Data */}
        <div className="flex flex-col gap-6 pt-6 border-t border-white/5">
          <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider">Cloud Sync</h3>
          <div className="flex items-center justify-between bg-white/5 border border-white/10 rounded-xl p-4">
            <div className="flex flex-col">
              <span className="text-sm font-medium text-white flex items-center gap-2">
                <Cloud className="w-4 h-4 text-[var(--theme-color)]" />
                Firebase Backup
              </span>
              <span className="text-xs text-white/50 mt-1">
                {user ? `Syncing automatically in background` : 'Connecting to sync service...'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-6 pt-6 border-t border-white/5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider">Download Screen Time Pictures</h3>
            <button 
              className="px-3 py-1 text-xs font-semibold bg-white/5 hover:bg-white/10 text-white/70 hover:text-white rounded-lg border border-white/10 transition-colors active:scale-[0.98]"
              onClick={() => {
                if (window.electronAPI) window.electronAPI.exportData();
                else alert("Data export is available in the desktop app.");
              }}
            >
              Export CSV
            </button>
          </div>
          
          <div className="grid grid-cols-4 gap-2.5">
            <button 
              className="flex flex-col items-center justify-center gap-2 py-3.5 bg-white/5 hover:bg-white/10 text-white text-sm font-medium rounded-xl transition-all border border-white/10 hover:border-white/20 active:scale-[0.98]"
              onClick={() => handleCaptureElement('card-day', 'gaming-stats-day')}
            >
              <Download className="w-4 h-4 text-[var(--theme-color)] mb-0.5" />
              <span className="text-xs">Day</span>
            </button>
            
            <button 
              className="flex flex-col items-center justify-center gap-2 py-3.5 bg-white/5 hover:bg-white/10 text-white text-sm font-medium rounded-xl transition-all border border-white/10 hover:border-white/20 active:scale-[0.98]"
              onClick={() => handleCaptureElement('card-week', 'gaming-stats-week')}
            >
              <Download className="w-4 h-4 text-[var(--theme-color-secondary)] mb-0.5" />
              <span className="text-xs">Week</span>
            </button>
            
            <button 
              className="flex flex-col items-center justify-center gap-2 py-3.5 bg-white/5 hover:bg-white/10 text-white text-sm font-medium rounded-xl transition-all border border-white/10 hover:border-white/20 active:scale-[0.98]"
              onClick={() => handleCaptureElement('card-month', 'gaming-stats-month')}
            >
              <Download className="w-4 h-4 text-[var(--theme-color)] mb-0.5" />
              <span className="text-xs">Month</span>
            </button>

            <button 
              className="flex flex-col items-center justify-center gap-2 py-3.5 bg-[var(--theme-color)]/10 hover:bg-[var(--theme-color)]/20 text-[var(--theme-color)] text-sm font-medium rounded-xl transition-all border border-[var(--theme-color)]/20 hover:border-[var(--theme-color)]/30 active:scale-[0.98]"
              onClick={() => setShowTotalPrompt(true)}
            >
              <Download className="w-4 h-4 text-[var(--theme-color-secondary)] mb-0.5" />
              <span className="text-xs">Total</span>
            </button>
          </div>
        </div>

      </div>
      
      {/* Hidden container for Total high-resolution captures */}
      {tempChartType && (
        <div 
          id="hidden-total-chart"
          className="fixed p-8 bg-[#0f1524] border border-white/10 rounded-2xl flex flex-col justify-between"
          style={{
            left: '-9999px',
            top: '-9999px',
            width: '800px',
            height: '450px',
            zIndex: -100,
          }}
        >
          <div className="flex flex-col gap-1 mb-6">
            <h3 className="text-xl font-bold text-white tracking-tight">Total Usage Trend</h3>
            <p className="text-xs text-white/50">Historical daily screen time in hours</p>
          </div>
          
          <div className="flex-1 w-full min-h-0 bg-white/[0.02] rounded-xl p-4 border border-white/5">
            <ResponsiveContainer width="100%" height="100%">
              {tempChartType === 'bar' ? (
                <BarChart data={totalData} margin={{ left: -10, right: 10, top: 10, bottom: 5 }}>
                  <XAxis dataKey="name" stroke="rgba(255,255,255,0.3)" fontSize={11} tickMargin={8} axisLine={false} tickLine={false} />
                  <YAxis stroke="rgba(255,255,255,0.3)" fontSize={11} tickFormatter={(val) => `${val}h`} axisLine={false} tickLine={false} />
                  <Bar dataKey="value" fill="var(--theme-color)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              ) : (
                <LineChart data={totalData} margin={{ left: -10, right: 10, top: 10, bottom: 5 }}>
                  <XAxis dataKey="name" stroke="rgba(255,255,255,0.3)" fontSize={11} tickMargin={8} axisLine={false} tickLine={false} />
                  <YAxis stroke="rgba(255,255,255,0.3)" fontSize={11} tickFormatter={(val) => `${val}h`} axisLine={false} tickLine={false} />
                  <Line 
                    type="monotone" 
                    dataKey="value" 
                    stroke="var(--theme-color)" 
                    strokeWidth={4} 
                    dot={{ r: 4, fill: '#0f1524', stroke: 'var(--theme-color)', strokeWidth: 2 }} 
                    isAnimationActive={false}
                  />
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Prompter overlay for selecting style */}
      <AnimatePresence>
        {showTotalPrompt && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-md" 
              onClick={() => setShowTotalPrompt(false)} 
            />
            
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ type: "spring", damping: 20 }}
              className="relative bg-[#0f1524]/95 border border-white/10 rounded-2xl w-full max-w-sm p-6 shadow-2xl z-[130]"
            >
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] rounded-t-2xl" />
              
              <h4 className="text-base font-semibold text-white tracking-tight mb-2">Total Graph Download Style</h4>
              <p className="text-xs text-white/50 mb-6 leading-relaxed">Select which high-resolution visualization type you want to download for the Total module history.</p>
              
              <div className="flex gap-4 mb-5">
                <button
                  type="button"
                  onClick={() => handleSelectTotalType('bar')}
                  className="flex-1 flex flex-col items-center justify-center p-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-all hover:scale-105 active:scale-95 group"
                >
                  <BarChart2 className="w-8 h-8 text-[var(--theme-color)] mb-2 group-hover:scale-110 transition-transform" />
                  <span className="text-xs font-semibold text-white">Bar Graph</span>
                </button>
                
                <button
                  type="button"
                  onClick={() => handleSelectTotalType('line')}
                  className="flex-1 flex flex-col items-center justify-center p-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-all hover:scale-105 active:scale-95 group"
                >
                  <Activity className="w-8 h-8 text-[var(--theme-color-secondary)] mb-2 group-hover:scale-110 transition-transform" />
                  <span className="text-xs font-semibold text-white">Line Graph</span>
                </button>
              </div>
              
              <div className="flex justify-end">
                <button 
                  type="button"
                  onClick={() => setShowTotalPrompt(false)}
                  className="px-4 py-2 text-xs font-medium text-white/60 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <TimingDeductModal 
        isOpen={isTimingDeductOpen} 
        onClose={() => setIsTimingDeductOpen(false)} 
        onShowToast={onShowToast}
        initialMode={timingDeductMode}
      />
      
      <MoreColorsModal
        isOpen={isMoreColorsOpen}
        onClose={() => setIsMoreColorsOpen(false)}
        onSelectColor={(hue, saturation, lightness) => {
          const primary = `hsl(${hue}, ${saturation}%, ${lightness}%)`;
          const secondary = `hsl(${hue}, ${saturation}%, ${Math.min(100, lightness + 15)}%)`;
          const bg = `hsl(${hue}, 50%, 6%)`;
          const bgSecondary = `hsl(${hue}, 40%, 10%)`;
          handleCustomThemeSave(primary, secondary, bg, bgSecondary, hue, saturation, lightness);
        }}
      />
    </Modal>
  );
}
