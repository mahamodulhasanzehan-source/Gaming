import React, { useState, useEffect } from 'react';
import { Card } from '../ui/Card';

export function PeakHoursCard() {
  const [peakHours, setPeakHours] = useState<number[]>(Array(24).fill(0));

  useEffect(() => {
    const fetchPeakHours = async () => {
      if (window.electronAPI && window.electronAPI.getPeakHours) {
        const hours = await window.electronAPI.getPeakHours();
        setPeakHours(hours);
      } else {
        // Mock data
        const mock = Array(24).fill(0).map((_, i) => (i >= 20 || i <= 8) ? Math.random() * 100 + 50 : Math.random() * 20);
        setPeakHours(mock);
      }
    };
    
    fetchPeakHours();
    
    if (window.electronAPI) {
      return window.electronAPI.onUsageUpdate(fetchPeakHours);
    }
  }, []);

  const maxUsage = Math.max(...peakHours, 1);

  // Find the peak hour range
  let peakHourIndex = 0;
  for (let i = 0; i < 24; i++) {
    if (peakHours[i] > peakHours[peakHourIndex]) {
      peakHourIndex = i;
    }
  }
  
  const formatHour = (h: number) => {
    const ampm = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 || 12;
    return `${hour12} ${ampm}`;
  };

  const peakText = peakHours[peakHourIndex] > 0 
    ? `Peak: ${formatHour(peakHourIndex)} - ${formatHour((peakHourIndex + 1) % 24)}`
    : 'No data yet';

  // Circular layout parameters
  const radius = 60;
  const center = 100;

  return (
    <Card className="flex flex-col items-center justify-center relative overflow-hidden group h-full">
      <div className="absolute inset-0 bg-gradient-to-br from-[var(--theme-color)]/5 to-transparent pointer-events-none" />
      <h3 className="text-lg tracking-wide font-bold text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] uppercase drop-shadow-sm self-start mb-4 relative z-10 w-full text-left">Peak Hours</h3>
      <div className="relative z-10 flex flex-col items-center justify-center flex-1 w-full h-full">
        
        <div className="relative w-48 h-48 mb-6 flex items-center justify-center">
          {/* A subtle glow behind */}
          <div className="absolute inset-0 rounded-full bg-gradient-to-br from-[var(--theme-color)] to-[var(--theme-color-secondary)] opacity-20 blur-2xl group-hover:opacity-40 transition-opacity duration-700 animate-pulse" />
          
          {/* Circular SVG representation */}
          <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 200 200">
            {/* Background circle */}
            <circle cx={center} cy={center} r={radius} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="20" />
            
            {/* 24 hour segments */}
            {peakHours.map((usage, i) => {
              const angle = (i / 24) * Math.PI * 2;
              const nextAngle = ((i + 1) / 24) * Math.PI * 2;
              
              // Calculate segment path
              const x1 = center + radius * Math.cos(angle);
              const y1 = center + radius * Math.sin(angle);
              const x2 = center + radius * Math.cos(nextAngle);
              const y2 = center + radius * Math.sin(nextAngle);
              
              const intensity = usage > 0 ? 0.2 + (usage / maxUsage) * 0.8 : 0;
              const strokeWidth = 20 + (intensity * 10); // Thicker for higher usage
              
              // Only draw if there's usage
              if (usage === 0) return null;

              return (
                <path
                  key={i}
                  d={`M ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2}`}
                  fill="none"
                  stroke={`hsl(${200 + (intensity * 60)}, 100%, ${50 + (intensity * 20)}%)`}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  className="transition-all duration-1000"
                  style={{ opacity: intensity > 0 ? 0.8 + (intensity * 0.2) : 0 }}
                >
                  <title>{`${formatHour(i)}: ${Math.round(usage / 60)} mins`}</title>
                </path>
              );
            })}
            
            {/* Hour markers (optional, for context) */}
            {[0, 6, 12, 18].map(h => {
               const angle = (h / 24) * Math.PI * 2;
               const x = center + (radius - 15) * Math.cos(angle);
               const y = center + (radius - 15) * Math.sin(angle);
               return (
                 <text key={`marker-${h}`} x={x} y={y} fill="rgba(255,255,255,0.3)" fontSize="10" textAnchor="middle" dominantBaseline="middle" transform={`rotate(90 ${x} ${y})`}>
                   {h === 0 ? '12A' : h === 12 ? '12P' : h === 6 ? '6A' : '6P'}
                 </text>
               )
            })}
          </svg>
        </div>
        
        <span className="text-xs text-white/80 font-medium tracking-wide uppercase bg-white/5 px-4 py-1.5 rounded-full border border-white/10 backdrop-blur-md">
          {peakText}
        </span>
      </div>
    </Card>
  );
}
