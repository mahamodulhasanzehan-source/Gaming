import React, { useState, useEffect } from 'react';
import { Card } from '../ui/Card';
import { Settings } from 'lucide-react';

export function TotalCard({ onOpenHistory, isCompanion = false }: { onOpenHistory?: () => void, isCompanion?: boolean }) {
  const [seconds, setSeconds] = useState(0);
  const [daysCount, setDaysCount] = useState(5);

  useEffect(() => {
    const fetchStats = async () => {
      if (window.electronAPI) {
        const stats = await window.electronAPI.getStats();
        setSeconds(stats.total);
        if (stats.daysCount) {
          setDaysCount(stats.daysCount);
        }
      } else {
        // Mock for web preview
        setSeconds(27 * 3600 + 6 * 60 + 45);
        setDaysCount(5);
      }
    };
    
    fetchStats();
    
    if (window.electronAPI) {
      return window.electronAPI.onUsageUpdate(fetchStats);
    }
  }, []);

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  const avgSeconds = seconds / (daysCount || 1);
  const avgHours = Math.floor(avgSeconds / 3600);
  const avgMinutes = Math.floor((avgSeconds % 3600) / 60);
  
  // Calculate progress for the inner solid arc (e.g., progress towards next 100 hours)
  const progress = (hours % 100) / 100;
  const strokeDasharray = 220; // Circumference of the inner circle (r=35 -> 2*PI*35 ≈ 220)
  const strokeDashoffset = strokeDasharray - (strokeDasharray * progress);

  return (
    <Card className={`items-center justify-center text-center relative overflow-hidden h-full @container ${isCompanion ? 'bg-transparent border-none shadow-none p-0' : ''}`}>
      {!isCompanion && <div className="absolute inset-0 bg-gradient-to-br from-[var(--theme-color)]/5 to-transparent pointer-events-none" />}
      {!isCompanion && <h3 className="text-lg tracking-wide font-bold text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] mb-4 z-10 uppercase drop-shadow-sm flex-shrink-0">Total</h3>}
      
      <div className={`relative flex items-center justify-center z-10 @container ${isCompanion ? 'w-full h-full min-w-[50px] min-h-[50px]' : 'flex-1 w-full min-h-0 max-h-[190px] aspect-square mt-1'}`}>
        {/* Glow behind circle */}
        <div className="absolute inset-0 bg-[var(--theme-color)]/10 rounded-full blur-xl pointer-events-none" />
        
        {/* SVG Rings */}
        <svg 
          className="absolute inset-0 w-full h-full" 
          viewBox="0 0 100 100" 
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <linearGradient id="totalGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--theme-color)" />
              <stop offset="100%" stopColor="var(--theme-color-secondary)" />
            </linearGradient>
          </defs>

          {/* Outer Dashed Ring */}
          <circle 
            cx="50" cy="50" r="46" 
            fill="none" 
            stroke="var(--theme-color)" 
            strokeWidth="1" 
            strokeDasharray="4 4"
            opacity="0.4"
          />

          {/* Middle Dotted Ring */}
          <circle 
            cx="50" cy="50" r="40" 
            fill="none" 
            stroke="var(--theme-color-secondary)" 
            strokeWidth="1" 
            strokeDasharray="1 3"
            opacity="0.5"
          />

          {/* Inner Solid Arc Background */}
          <circle 
            cx="50" cy="50" r="34" 
            fill="none" 
            stroke="rgba(255,255,255,0.05)" 
            strokeWidth="1.5" 
          />

          {/* Inner Solid Arc Progress */}
          <circle 
            cx="50" cy="50" r="34" 
            fill="none" 
            stroke="url(#totalGrad)" 
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeDasharray={strokeDasharray}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-1000 ease-out drop-shadow-[0_0_5px_var(--theme-color)]"
            transform="rotate(-90 50 50)"
          />
        </svg>

        {/* Content Inside Circle */}
        <div className="absolute inset-0 flex flex-col items-center justify-center z-10 w-full">
          <div className="flex flex-col items-center justify-center">
            <div className="flex items-baseline justify-center gap-1 w-full">
              <span className={`${isCompanion ? 'text-[15cqw]' : 'text-3xl'} font-light text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] leading-none`}>{hours}h</span>
              <span className={`${isCompanion ? 'text-[12cqw]' : 'text-2xl'} font-light text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] leading-none`}>{minutes}m</span>
            </div>
            <div className={`${isCompanion ? 'text-[10cqw]' : 'text-lg'} font-mono text-[var(--theme-color)]/80 mt-1 leading-none`}>
              {secs.toString().padStart(2, '0')}s
            </div>
            {!isCompanion && (
              <span className="text-xs text-white/50 mt-1.5 leading-none">
                Avg. {avgHours}h {avgMinutes}m/day
              </span>
            )}
          </div>
        </div>
      </div>
      
      {/* Settings Gear Icon */}
      {!isCompanion && onOpenHistory && (
        <button 
          onClick={onOpenHistory} 
          className="absolute bottom-3 right-3 p-1.5 text-white/30 hover:text-white/80 hover:bg-white/10 rounded-full transition-colors z-20"
          title="Open Total History"
        >
          <Settings className="w-4 h-4" />
        </button>
      )}
    </Card>
  );
}
