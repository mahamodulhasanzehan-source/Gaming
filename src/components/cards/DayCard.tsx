import React, { useState, useEffect } from 'react';
import { Card } from '../ui/Card';
import { Play, Settings, Activity, Disc } from 'lucide-react';
import { AreaChart, Area, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts';

export function DayCard({ onOpenHistory, isCompanion }: { onOpenHistory?: () => void, isCompanion?: boolean }) {
  const [seconds, setSeconds] = useState(0);
  const [dayHourlyData, setDayHourlyData] = useState<{name: string, value: number}[]>([]);
  const [viewMode, setViewMode] = useState<'circle' | 'graph'>(() => {
    return (localStorage.getItem('dayViewMode') as 'circle' | 'graph') || 'circle';
  });

  useEffect(() => {
    const fetchStats = async () => {
      if (window.electronAPI) {
        const stats = await window.electronAPI.getStats();
        setSeconds(stats.current);
        if (stats.dayHourlyData) {
          setDayHourlyData(stats.dayHourlyData);
        }
      } else {
        // Mock for web preview
        setSeconds(12 * 3600 + 34 * 60);
        const mockHourly = Array(24).fill(0).map((_, i) => {
          let value = 0;
          if (i >= 9 && i <= 17) {
            value = (Math.sin((i - 9) / 8 * Math.PI) * 0.8 + 0.2) * 3600;
          } else if (i >= 19 && i <= 22) {
            value = Math.random() * 1800;
          }
          return { name: `${i}:00`, value: Math.round(value) };
        });
        setDayHourlyData(mockHourly);
      }
    };
    
    fetchStats();
    
    if (window.electronAPI) {
      return window.electronAPI.onUsageUpdate(fetchStats);
    }
  }, []);

  useEffect(() => {
    const handleModeChanged = () => {
      const mode = (localStorage.getItem('dayViewMode') as 'circle' | 'graph') || 'circle';
      setViewMode(mode);
    };
    window.addEventListener('dayViewModeChanged', handleModeChanged);
    return () => window.removeEventListener('dayViewModeChanged', handleModeChanged);
  }, []);

  const toggleViewMode = () => {
    const nextMode = viewMode === 'circle' ? 'graph' : 'circle';
    setViewMode(nextMode);
    localStorage.setItem('dayViewMode', nextMode);
    window.dispatchEvent(new Event('dayViewModeChanged'));
  };

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  
  // Calculate stroke dashoffset for the circle (283 is full circumference)
  const maxSeconds = 24 * 3600;
  const percentage = Math.min(seconds / maxSeconds, 1);
  const offset = 283 - (283 * percentage);

  const formatTooltipValue = (secs: number) => {
    if (secs < 60) return `${secs}s`;
    const mins = Math.floor(secs / 60);
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs}h ${remMins}m`;
  };

  return (
    <Card className={`items-center justify-center text-center relative overflow-hidden h-full ${isCompanion ? 'w-full h-full p-0 border-none bg-transparent shadow-none backdrop-blur-none' : ''}`}>
      {!isCompanion && <div className="absolute inset-0 bg-gradient-to-br from-[var(--theme-color)]/5 to-transparent pointer-events-none" />}
      {!isCompanion && <h3 className="text-lg tracking-wide font-bold text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] mb-4 z-10 uppercase drop-shadow-sm">Day</h3>}
      
      {viewMode === 'circle' ? (
        <div className={`relative flex items-center justify-center z-10 @container ${isCompanion ? 'w-full h-full min-w-[50px] min-h-[50px]' : 'flex-1 w-full min-h-0 max-h-[190px] aspect-square mt-1'}`}>
          {/* Glow behind circle */}
          <div className="absolute inset-0 bg-[var(--theme-color)]/10 rounded-full blur-xl animate-pulse" />
          
          {/* SVG Circle */}
          <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 100 100">
            <circle 
              cx="50" cy="50" r="45" 
              fill="none" 
              stroke="rgba(255,255,255,0.05)" 
              strokeWidth="4" 
            />
            <circle 
              cx="50" cy="50" r="45" 
              fill="none" 
              stroke="url(#gradient)" 
              strokeWidth="4" 
              strokeDasharray="283" 
              strokeDashoffset={offset} 
              strokeLinecap="round" 
              className="drop-shadow-[0_0_10px_var(--theme-color)] transition-all duration-1000"
            />
            <defs>
              <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--theme-color)" />
                <stop offset="100%" stopColor="var(--theme-color-secondary)" />
              </linearGradient>
            </defs>
          </svg>
          
          <div className="absolute inset-0 flex flex-col items-center justify-center z-10 w-full">
            <div className="flex items-baseline justify-center gap-1 w-full">
              <span className={`${isCompanion ? 'text-[15cqw]' : 'text-3xl'} font-light text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] leading-none`}>{hours}h</span>
              <span className={`${isCompanion ? 'text-[12cqw]' : 'text-2xl'} font-light text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] leading-none`}>{minutes}m</span>
            </div>
            <div className={`${isCompanion ? 'text-[10cqw]' : 'text-lg'} font-mono text-[var(--theme-color)]/80 mt-1 leading-none`}>
              {Math.floor(seconds % 60).toString().padStart(2, '0')}s
            </div>
            <span className={`${isCompanion ? 'text-[8cqw]' : 'text-xs'} text-white/50 mt-1 leading-none`}>
              {new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
            </span>
          </div>
        </div>
      ) : (
        <div className={`relative flex items-center justify-center z-10 @container ${isCompanion ? 'w-full h-full min-w-[50px] min-h-[50px]' : 'flex-1 w-full min-h-0 max-h-[190px] aspect-square mt-1'}`}>
          <div className="absolute inset-0 bg-[var(--theme-color)]/5 rounded-full blur-xl pointer-events-none" />
          <div className="w-full h-full p-2 flex flex-col items-center justify-center">
            <ResponsiveContainer width="100%" height="75%">
              <AreaChart data={dayHourlyData} margin={{ top: 10, right: 10, left: 10, bottom: 5 }}>
                <defs>
                  <linearGradient id="dayGraphGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="var(--theme-color)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="var(--theme-color-secondary)" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <XAxis 
                  dataKey="name" 
                  tickFormatter={(tick) => {
                    const hour = parseInt(tick.split(':')[0]);
                    if (hour === 0) return '12a';
                    if (hour === 12) return '12p';
                    if (hour === 6) return '6a';
                    if (hour === 18) return '6p';
                    return '';
                  }}
                  stroke="rgba(255,255,255,0.3)"
                  fontSize={8}
                  tickLine={false}
                  axisLine={false}
                  interval={0}
                />
                <YAxis hide={true} domain={[0, 'auto']} />
                <Tooltip 
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const val = payload[0].value as number;
                      return (
                        <div className="bg-[#0f1524]/95 backdrop-blur-md border border-white/10 px-2.5 py-1.5 rounded-lg text-[10px] flex flex-col gap-0.5 pointer-events-none shadow-xl select-none text-left">
                          <p className="text-white/50 font-medium font-mono">{label}</p>
                          <p className="text-[var(--theme-color)] font-semibold">
                            {formatTooltipValue(val)}
                          </p>
                        </div>
                      );
                    }
                    return null;
                  }}
                  cursor={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 1, strokeDasharray: '3 3' }}
                />
                <Area 
                  type="monotone" 
                  dataKey="value" 
                  stroke="var(--theme-color)" 
                  strokeWidth={2} 
                  fillOpacity={1} 
                  fill="url(#dayGraphGrad)" 
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 0, fill: 'var(--theme-color)' }}
                />
              </AreaChart>
            </ResponsiveContainer>
            <div className="text-center mt-1">
              <span className={`${isCompanion ? 'text-[8cqw]' : 'text-xs'} font-light text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] font-mono`}>
                {hours}h {minutes}m Today
              </span>
            </div>
          </div>
        </div>
      )}
      
      {/* View Mode Toggle & Settings */}
      {!isCompanion && (
        <div className="absolute bottom-3 right-3 flex items-center gap-1 z-20">
          <button 
            onClick={toggleViewMode} 
            className="p-1.5 text-white/30 hover:text-[var(--theme-color)] hover:bg-white/10 rounded-full transition-colors"
            title={viewMode === 'circle' ? "Switch to 24h Graph" : "Switch to Circular Progress"}
          >
            {viewMode === 'circle' ? <Activity className="w-4 h-4" /> : <Disc className="w-4 h-4" />}
          </button>
          <button 
            onClick={onOpenHistory} 
            className="p-1.5 text-white/30 hover:text-white/80 hover:bg-white/10 rounded-full transition-colors"
            title="Open Day History"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      )}
    </Card>
  );
}
