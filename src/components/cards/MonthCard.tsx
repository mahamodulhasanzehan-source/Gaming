import React, { useState, useEffect } from 'react';
import { Card } from '../ui/Card';
import { Settings } from 'lucide-react';

export function MonthCard({ onOpenHistory, isCompanion = false }: { onOpenHistory?: () => void, isCompanion?: boolean }) {
  const [seconds, setSeconds] = useState(0);
  const [monthData, setMonthData] = useState<{name: string, value: number}[]>([]);

  useEffect(() => {
    const fetchStats = async () => {
      if (window.electronAPI) {
        const stats = await window.electronAPI.getStats();
        setSeconds(stats.month);
        if (stats.monthData) setMonthData(stats.monthData);
      } else {
        // Mock for web preview
        setSeconds(310 * 3600 + 45 * 60);
        const mockData = [];
        for (let i = 1; i <= 31; i++) {
          mockData.push({ name: i.toString(), value: i <= 15 ? Math.random() * 10 * 3600 + 5 * 3600 : 0 });
        }
        setMonthData(mockData);
      }
    };
    
    fetchStats();
    
    if (window.electronAPI) {
      return window.electronAPI.onUsageUpdate(fetchStats);
    }
  }, []);

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  
  const daysPassed = monthData.filter(d => d.value > 0).length || 1;
  const avgHours = Math.floor((seconds / daysPassed) / 3600);
  const avgMinutes = Math.floor(((seconds / daysPassed) % 3600) / 60);

  // Calculate SVG path for the line chart
  const maxVal = Math.max(...monthData.map(d => d.value), 1);
  const points = monthData.map((d, i) => {
    const x = (i / (monthData.length - 1 || 1)) * 100;
    const y = 100 - (d.value / maxVal) * 100;
    return { x, y, value: d.value };
  });

  let pathData = '';
  if (points.length > 0) {
    pathData = `M ${points[0].x},${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = i > 0 ? points[i - 1] : points[0];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = i !== points.length - 2 ? points[i + 2] : p2;
      
      // Catmull-Rom to Cubic Bezier conversion for smooth curves through points
      const tension = 0.2;
      let cp1x = p1.x + (p2.x - p0.x) * tension;
      let cp1y = p1.y + (p2.y - p0.y) * tension;
      
      let cp2x = p2.x - (p3.x - p1.x) * tension;
      let cp2y = p2.y - (p3.y - p1.y) * tension;
      
      // Clamp control points to prevent dipping below the horizon or above the top
      cp1y = Math.max(0, Math.min(100, cp1y));
      cp2y = Math.max(0, Math.min(100, cp2y));
      
      pathData += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${p2.x},${p2.y}`;
    }
  }

  return (
    <Card className={`flex flex-col items-center w-full justify-center text-center relative overflow-hidden h-full @container ${isCompanion ? 'bg-transparent border-none shadow-none p-0' : ''}`}>
      {!isCompanion && <div className="absolute inset-0 bg-gradient-to-br from-[var(--theme-color)]/5 to-transparent pointer-events-none" />}
      {!isCompanion && <h3 className="text-lg tracking-wide font-bold text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] mb-4 z-10 uppercase drop-shadow-sm flex-shrink-0">Month</h3>}
      
      <div className={`w-full ${isCompanion ? 'flex-1 min-h-0 mb-1' : 'h-16 mb-4'} mt-2 z-10 relative`}>
        <div className="absolute inset-0 bg-[var(--theme-color)]/5 blur-xl rounded-full animate-pulse" />
        
        {/* Custom SVG Line Chart */}
        <svg className="absolute inset-0 w-full h-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="lineGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--theme-color)" />
              <stop offset="100%" stopColor="var(--theme-color-secondary)" />
            </linearGradient>
            <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>
          {pathData && (
            <path
              d={pathData}
              fill="none"
              stroke="url(#lineGradient)"
              strokeWidth="3"
              strokeLinejoin="round"
              strokeLinecap="round"
              filter="url(#glow)"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>

        {/* HTML Dots to prevent stretching */}
        {!isCompanion && points.map((p, i) => {
          if (p.value === 0) return null;
          return (
            <div
              key={i}
              className="absolute w-1.5 h-1.5 bg-[var(--bg-color)] border-[1.5px] border-[var(--theme-color-secondary)] rounded-full z-10"
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                transform: 'translate(-50%, -50%)',
                boxShadow: '0 0 4px var(--theme-color-secondary)'
              }}
            />
          );
        })}
      </div>
      
      <div className="flex flex-col items-center z-10 w-full flex-shrink-0">
        <div className="flex items-baseline justify-center gap-1 w-full">
          <span className={`${isCompanion ? 'text-[15cqw]' : 'text-3xl'} font-light text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] leading-none`}>{hours}h</span>
          <span className={`${isCompanion ? 'text-[12cqw]' : 'text-2xl'} font-light text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] opacity-80 leading-none`}>{minutes}m</span>
        </div>
        <div className={`${isCompanion ? 'text-[10cqw]' : 'text-lg'} font-mono text-white/60 mt-1 leading-none`}>
          {Math.floor(seconds % 60).toString().padStart(2, '0')}s
        </div>
        <span className={`${isCompanion ? 'text-[8cqw]' : 'text-xs'} text-white/50 mt-1 leading-none`}>
          {new Date().toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
        </span>
        <span className={`${isCompanion ? 'text-[8cqw]' : 'text-xs'} text-white/50 mt-1 leading-none`}>
          {isCompanion ? '' : `Avg. ${avgHours}h ${avgMinutes}m/day`}
        </span>
      </div>
      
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
