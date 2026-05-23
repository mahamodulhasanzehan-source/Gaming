import React, { useState, useEffect } from 'react';
import { Card } from '../ui/Card';
import { Settings } from 'lucide-react';

export function WeekCard({ onOpenHistory, isCompanion = false }: { onOpenHistory?: () => void, isCompanion?: boolean }) {
  const [seconds, setSeconds] = useState(0);
  const [weekData, setWeekData] = useState<(number | null)[]>(Array(7).fill(null));

  useEffect(() => {
    const fetchStats = async () => {
      if (window.electronAPI) {
        const stats = await window.electronAPI.getStats();
        setSeconds(stats.week);
        if (stats.weekData) setWeekData(stats.weekData);
      } else {
        // Mock for web preview
        setSeconds(78 * 3600 + 56 * 60);
        setWeekData([12000, 15000, 8000, null, null, null, null]);
      }
    };
    
    fetchStats();
    
    if (window.electronAPI) {
      return window.electronAPI.onUsageUpdate(fetchStats);
    }
  }, []);

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  
  // Calculate average based on days passed
  const daysPassed = weekData.filter(d => d !== null).length || 1;
  const avgHours = Math.floor((seconds / daysPassed) / 3600);
  const avgMinutes = Math.floor(((seconds / daysPassed) % 3600) / 60);

  // Calculate bar heights (max 100%)
  const maxDay = Math.max(...(weekData.filter(d => d !== null) as number[]), 1);
  const bars = weekData.map(d => d === null ? null : (d / maxDay) * 100);
  
  return (
    <Card className={`flex flex-col items-center w-full justify-center text-center relative overflow-hidden h-full @container ${isCompanion ? 'bg-transparent border-none shadow-none p-0' : ''}`}>
      {!isCompanion && <div className="absolute inset-0 bg-gradient-to-br from-[var(--theme-color-secondary)]/5 to-transparent pointer-events-none" />}
      {!isCompanion && <h3 className="text-lg tracking-wide font-bold text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] mb-4 z-10 uppercase drop-shadow-sm flex-shrink-0">Week</h3>}
      
      <div className={`flex items-end justify-between ${isCompanion ? 'flex-1 min-h-0 mb-1 w-full px-[5cqw] gap-[2cqw]' : 'h-16 mb-4 w-full justify-center px-4 gap-2'} mt-2 z-10 relative`}>
        <div className="absolute inset-0 bg-[var(--theme-color-secondary)]/5 blur-xl rounded-full animate-pulse" />
        {bars.map((height, i) => (
          <div 
            key={i} 
            className={`rounded-t-sm transition-all duration-500 ${isCompanion ? 'flex-1 max-w-[15%]' : 'w-[10cqw] max-w-[12px]'} ${height === null ? 'bg-white/5 h-1' : 'bg-gradient-to-t from-[var(--theme-color)] to-[var(--theme-color-secondary)] opacity-80 hover:opacity-100 drop-shadow-[0_0_5px_var(--theme-color-secondary)]'}`}
            style={{ height: height === null ? '4px' : `${Math.max(height, 5)}%` }}
          />
        ))}
      </div>
      
      {!isCompanion && (
        <div className="flex flex-col items-center justify-center z-10 w-full flex-shrink-0">
          <div className="flex items-baseline justify-center gap-1 w-full">
            <span className="text-3xl font-light text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] leading-none">{hours}h</span>
            <span className="text-2xl font-light text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] opacity-80 leading-none">{minutes}m</span>
          </div>
          <div className="text-lg font-mono text-white/60 mt-1 leading-none">
            {Math.floor(seconds % 60).toString().padStart(2, '0')}s
          </div>
          <span className="text-xs text-white/50 mt-1 leading-none">
            {(() => {
              const now = new Date();
              const dayOfWeek = now.getDay();
              const daysSinceMonday = (dayOfWeek + 6) % 7;
              const monday = new Date(now);
              monday.setDate(now.getDate() - daysSinceMonday);
              const sunday = new Date(monday);
              sunday.setDate(monday.getDate() + 6);
              return `${monday.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} - ${sunday.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
            })()}
          </span>
          <span className="text-xs text-white/50 mt-1 leading-none">
            {`Avg. ${avgHours}h ${avgMinutes}m/day`}
          </span>
        </div>
      )}
      
      {/* Settings Gear Icon */}
      {!isCompanion && (
        <button 
          onClick={onOpenHistory} 
          className="absolute bottom-3 right-3 p-1.5 text-white/30 hover:text-white/80 hover:bg-white/10 rounded-full transition-colors z-20"
        >
          <Settings className="w-4 h-4" />
        </button>
      )}
    </Card>
  );
}
