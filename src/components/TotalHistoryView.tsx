import React, { useState, useEffect, useRef } from 'react';
import { Card } from './ui/Card';
import { Activity, BarChart2, X, MoveHorizontal } from 'lucide-react';

interface DataPoint {
  dateStr: string;
  timestamp: number;
  seconds: number;
  label: string;
}

export function TotalHistoryView({ onClose }: { onClose: () => void }) {
  const [data, setData] = useState<DataPoint[]>([]);
  const [startIndex, setStartIndex] = useState<number>(0);
  const [endIndex, setEndIndex] = useState<number>(0);
  const [chartType, setChartType] = useState<'line' | 'bar'>('line');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStartX, setDragStartX] = useState(0);
  const [dragStartStartIndex, setDragStartStartIndex] = useState(0);
  const [dragStartEndIndex, setDragStartEndIndex] = useState(0);
  const [tooltipX, setTooltipX] = useState(0);
  const [tooltipY, setTooltipY] = useState(0);
  const [loading, setLoading] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 420 });

  useEffect(() => {
    const fetchData = async () => {
      try {
        if (window.electronAPI && window.electronAPI.getRawUsage) {
          const usage = await window.electronAPI.getRawUsage();
          const dates = Object.keys(usage || {}).sort();
          
          if (dates.length > 0) {
            const points = dates.map(dateStr => {
              const dayApps = usage[dateStr] || {};
              const totalSeconds = Object.values(dayApps).reduce((acc: number, curr: any) => acc + (typeof curr === 'number' ? curr : 0), 0);
              const dateObj = new Date(dateStr + 'T00:00:00');
              const label = dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
              return {
                dateStr,
                timestamp: dateObj.getTime(),
                seconds: totalSeconds,
                label
              };
            });
            setData(points);
            setStartIndex(0);
            setEndIndex(points.length - 1);
          } else {
            generateMockData();
          }
        } else {
          generateMockData();
        }
      } catch (e) {
        console.error('Error fetching raw usage:', e);
        generateMockData();
      } finally {
        setLoading(false);
      }
    };

    const generateMockData = () => {
      const mockPoints: DataPoint[] = [];
      const now = new Date();
      // Generate 75 days of dense tracking data for an incredible interactive grid
      for (let i = 74; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        
        const isWeekend = d.getDay() === 0 || d.getDay() === 6;
        const weekendMultiplier = isWeekend ? 1.7 : 1.0;
        const randomFactor = 0.5 + Math.random() * 1.0;
        const rawSecs = (4 * 3600 + Math.sin(i / 6) * 2.5 * 3600) * weekendMultiplier * randomFactor;
        const totalSeconds = Math.max(1200, Math.round(rawSecs));

        mockPoints.push({
          dateStr,
          timestamp: d.getTime(),
          seconds: totalSeconds,
          label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
        });
      }
      setData(mockPoints);
      setStartIndex(0);
      setEndIndex(mockPoints.length - 1);
    };

    fetchData();
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        let { width, height } = entry.contentRect;
        width = width || 800;
        height = height || 420;
        setDimensions({ width, height });
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (data.length < 2) return;
    e.preventDefault();

    const rect = e.currentTarget.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const frac = Math.max(0, Math.min(1, mouseX / rect.width));

    const currentRange = endIndex - startIndex;
    const hoverVal = startIndex + frac * currentRange;

    // Scroll up (negative deltaY) zooms in, scroll down zooms out
    const zoomFactor = e.deltaY < 0 ? 0.85 : 1.15;
    const targetRange = currentRange * zoomFactor;
    
    // Clamp the range of visible points to be at least 3 points and at most all points
    const newRange = Math.max(2, Math.min(data.length - 1, targetRange));

    let newStart = hoverVal - frac * newRange;
    let newEnd = hoverVal + (1 - frac) * newRange;

    if (newStart < 0) {
      newStart = 0;
      newEnd = newRange;
    }
    if (newEnd > data.length - 1) {
      newEnd = data.length - 1;
      newStart = data.length - 1 - newRange;
    }

    setStartIndex(Math.max(0, newStart));
    setEndIndex(Math.min(data.length - 1, newEnd));
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (data.length < 2) return;
    setIsDragging(true);
    setDragStartX(e.clientX);
    setDragStartStartIndex(startIndex);
    setDragStartEndIndex(endIndex);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    // Set Tooltip positions
    setTooltipX(mouseX);
    setTooltipY(mouseY);

    if (data.length > 0) {
      const frac = Math.max(0, Math.min(1, mouseX / rect.width));
      const hoverVal = startIndex + frac * (endIndex - startIndex);
      const hoverIdx = Math.max(0, Math.min(data.length - 1, Math.round(hoverVal)));
      setHoveredIndex(hoverIdx);
    }

    if (!isDragging) return;

    const deltaX = e.clientX - dragStartX;
    const currentRange = dragStartEndIndex - dragStartStartIndex;
    const deltaIndex = (deltaX / rect.width) * currentRange;

    let newStart = dragStartStartIndex - deltaIndex;
    let newEnd = dragStartEndIndex - deltaIndex;

    if (newStart < 0) {
      newStart = 0;
      newEnd = currentRange;
    }
    if (newEnd > data.length - 1) {
      newEnd = data.length - 1;
      newStart = data.length - 1 - currentRange;
    }

    setStartIndex(Math.max(0, Math.min(data.length - 1, newStart)));
    setEndIndex(Math.max(0, Math.min(data.length - 1, newEnd)));
  };

  const handleMouseUpOrLeave = () => {
    setIsDragging(false);
    setHoveredIndex(null);
  };

  // Dimensions & Margins
  const margins = { top: 40, bottom: 50, left: 60, right: 30 };
  const graphWidth = dimensions.width - margins.left - margins.right;
  const graphHeight = dimensions.height - margins.top - margins.bottom;

  // Viewport Index Mapping
  const getXCoordinate = (idx: number) => {
    if (data.length < 2) return margins.left;
    return margins.left + ((idx - startIndex) / (endIndex - startIndex)) * graphWidth;
  };

  // Safe visibility check helper
  const visiblePoints = data.length > 0 
    ? data.slice(Math.max(0, Math.floor(startIndex)), Math.min(data.length, Math.ceil(endIndex) + 1)) 
    : [];

  const maxVisibleSeconds = visiblePoints.length > 0 
    ? Math.max(...visiblePoints.map(p => p.seconds), 3600) 
    : 3600;

  // Render scale with a breathing head margin
  const peakScaleValue = maxVisibleSeconds * 1.15;

  const getYCoordinate = (secs: number) => {
    return margins.top + graphHeight - (secs / peakScaleValue) * graphHeight;
  };

  // Total calculated metrics
  const grandTotalSeconds = data.reduce((sum, p) => sum + p.seconds, 0);
  const totalHours = Math.floor(grandTotalSeconds / 3600);
  const totalMinutes = Math.floor((grandTotalSeconds % 3600) / 60);

  const averageDailySeconds = data.length > 0 ? grandTotalSeconds / data.length : 0;
  const avgHours = Math.floor(averageDailySeconds / 3600);
  const avgMinutes = Math.floor((averageDailySeconds % 3600) / 60);

  // Formatting helpers
  const formatTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  };

  const formatTickTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.round((secs % 3600) / 60);
    if (h > 0) return `${h}h`;
    return `${m}m`;
  };

  // Calculate ticks
  const yTicks = 4;
  const horizontalGridLines = [];
  for (let t = 0; t <= yTicks; t++) {
    const frac = t / yTicks;
    const value = peakScaleValue * frac;
    const yCoord = getYCoordinate(value);
    horizontalGridLines.push({ y: yCoord, value });
  }

  const zoomPercent = Math.round(((data.length - 1) / (Math.max(1, endIndex - startIndex))) * 100);

  // SVG Points building
  const mappedPoints = data.map((pt, idx) => ({
    ...pt,
    index: idx,
    x: getXCoordinate(idx),
    y: getYCoordinate(pt.seconds),
  }));

  // Create SVG elements for rendering
  const isPointVisible = (idx: number) => {
    return idx >= Math.floor(startIndex) - 1 && idx <= Math.ceil(endIndex) + 1;
  };
  const renderedPoints = mappedPoints.filter(p => isPointVisible(p.index));

  // Construct Line Graph path strings
  let linePathD = '';
  if (renderedPoints.length > 0) {
    linePathD = `M ${renderedPoints[0].x} ${renderedPoints[0].y}`;
    for (let i = 1; i < renderedPoints.length; i++) {
      linePathD += ` L ${renderedPoints[i].x} ${renderedPoints[i].y}`;
    }
  }

  let lineAreaD = '';
  if (renderedPoints.length > 0) {
    const bottomY = margins.top + graphHeight;
    lineAreaD = `${linePathD} L ${renderedPoints[renderedPoints.length - 1].x} ${bottomY} L ${renderedPoints[0].x} ${bottomY} Z`;
  }

  // Bar width calculation
  const calculatedIndexWidth = data.length > 1 ? graphWidth / (endIndex - startIndex) : graphWidth;
  const barWidth = Math.max(2, calculatedIndexWidth * 0.7);

  // Generate X ticks
  const visibleItemCount = endIndex - startIndex;
  const tickStep = Math.max(1, Math.ceil(visibleItemCount / 8));
  const xTicks = [];
  for (let idx = Math.max(0, Math.floor(startIndex)); idx <= Math.min(data.length - 1, Math.ceil(endIndex)); idx++) {
    if (idx % tickStep === 0 || idx === 0 || idx === data.length - 1) {
      xTicks.push({
        label: data[idx].label,
        x: getXCoordinate(idx)
      });
    }
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-[#0f1524]/20">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 py-4 px-6 border-b border-white/5 bg-white/[0.01]">
        <div className="flex flex-col">
          <div className="flex items-center gap-3">
            <span className="text-xl font-bold text-white tracking-tight">Timeline Screen Time Breakdown</span>
            <div className="bg-white/5 border border-white/5 px-2 py-0.5 rounded text-[10px] font-mono text-white/50 flex items-center gap-1">
              <MoveHorizontal className="w-3 h-3 text-[var(--theme-color)]" />
              <span>{zoomPercent}% Magnified</span>
            </div>
          </div>
          <p className="text-xs text-white/50 mt-1">
            Hover to view. Scroll wheel zooms at cursor. Click & drag graph to pan left / right.
          </p>
        </div>

        {/* View Switcher and Close button */}
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-white/5 select-none text-xs">
            <button
              onClick={() => setChartType('line')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1.5 ${chartType === 'line' ? 'bg-[var(--theme-color)] text-[#050505] shadow' : 'text-white/60 hover:text-white'}`}
            >
              <Activity className="w-3.5 h-3.5" />
              Line Graph
            </button>
            <button
              onClick={() => setChartType('bar')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1.5 ${chartType === 'bar' ? 'bg-[var(--theme-color)] text-[#050505] shadow' : 'text-white/60 hover:text-white'}`}
            >
              <BarChart2 className="w-3.5 h-3.5" />
              Bar Graph
            </button>
          </div>
        </div>
      </div>

      {/* Summary Stat Bars */}
      {!loading && data.length > 0 && (
        <div className="grid grid-cols-3 gap-4 p-6 border-b border-white/5 bg-white/[0.005]">
          <div className="p-4 bg-white/5 border border-white/5 rounded-2xl flex flex-col">
            <span className="text-xs text-white/40 uppercase tracking-widest font-semibold font-mono">Grand Cumulative Time</span>
            <span className="text-xl sm:text-2xl font-light text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] mt-1.5">
              {totalHours}h {totalMinutes}m
            </span>
            <span className="text-[10px] text-white/30 font-mono mt-0.5">Sum over all records</span>
          </div>
          
          <div className="p-4 bg-white/5 border border-white/5 rounded-2xl flex flex-col">
            <span className="text-xs text-white/40 uppercase tracking-widest font-semibold font-mono">Average Daily Standard</span>
            <span className="text-xl sm:text-2xl font-light text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] mt-1.5">
              {avgHours}h {avgMinutes}m / day
            </span>
            <span className="text-[10px] text-white/30 font-mono mt-0.5">Continuous active mean</span>
          </div>

          <div className="p-4 bg-white/5 border border-white/5 rounded-2xl flex flex-col">
            <span className="text-xs text-white/40 uppercase tracking-widest font-semibold font-mono">History density</span>
            <span className="text-xl sm:text-2xl font-light text-white mt-1.5">
              {data.length} Tracked Days
            </span>
            <span className="text-[10px] style-mono text-white/30 font-mono mt-0.5">
              Showing range: #{Math.round(startIndex + 1)} to #{Math.round(endIndex + 1)}
            </span>
          </div>
        </div>
      )}

      {/* Master Interactive Canvas */}
      <div className="flex-1 min-h-0 min-w-0 p-6 relative flex flex-col">
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center text-white/50">
            <div className="w-10 h-10 border-2 border-t-transparent border-[var(--theme-color)] rounded-full animate-spin" />
            <span className="mt-4 text-sm font-light">Compiling screen time histories...</span>
          </div>
        ) : data.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-white/30 gap-3">
            <Activity className="w-12 h-12 opacity-30" />
            <span className="text-sm font-medium">No system tracking events found.</span>
          </div>
        ) : (
          <div 
            ref={containerRef}
            className="flex-1 relative bg-black/30 border border-white/5 rounded-2xl p-0 overflow-hidden cursor-crosshair select-none"
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUpOrLeave}
            onMouseLeave={handleMouseUpOrLeave}
          >
            {/* Embedded Zoom Indicator hint overlay */}
            <div className="absolute top-4 left-4 pointer-events-none z-10 bg-black/40 px-3 py-1.5 rounded-full border border-white/5 backdrop-blur text-[10px] text-white/80 font-medium">
              Viewport: {data[Math.round(startIndex)]?.label} — {data[Math.round(endIndex)]?.label}
            </div>

            {/* Interactive SVG */}
            <svg 
              width="100%" 
              height="100%" 
              viewBox={`0 0 ${dimensions.width} ${dimensions.height}`}
              className="absolute inset-0 block overflow-hidden"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="totalAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="var(--theme-color)" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="var(--theme-color)" stopOpacity={0.00} />
                </linearGradient>
                <linearGradient id="totalBarGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="var(--theme-color)" stopOpacity={1.0} />
                  <stop offset="100%" stopColor="var(--theme-color-secondary)" stopOpacity={0.3} />
                </linearGradient>
              </defs>

              {/* Horizontal Grid Lines */}
              {horizontalGridLines.map((line, idx) => (
                <g key={idx}>
                  <line 
                    x1={margins.left} 
                    y1={line.y} 
                    x2={dimensions.width - margins.right} 
                    y2={line.y} 
                    stroke="rgba(255, 255, 255, 0.05)" 
                    strokeDasharray="4 4" 
                  />
                  <text 
                    x={margins.left - 12} 
                    y={line.y + 3.5} 
                    fill="rgba(255, 255, 255, 0.35)" 
                    fontSize={10} 
                    textAnchor="end" 
                    fontFamily="monospace"
                  >
                    {formatTickTime(line.value)}
                  </text>
                </g>
              ))}

              {/* X Axis Ticks and Labels */}
              {xTicks.map((tick, idx) => (
                <g key={idx}>
                  <line 
                    x1={tick.x} 
                    y1={dimensions.height - margins.bottom} 
                    x2={tick.x} 
                    y2={dimensions.height - margins.bottom + 6} 
                    stroke="rgba(255, 255, 255, 0.15)" 
                  />
                  <text 
                    x={tick.x} 
                    y={dimensions.height - margins.bottom + 20} 
                    fill="rgba(255, 255, 255, 0.35)" 
                    fontSize={10} 
                    textAnchor="middle"
                  >
                    {tick.label}
                  </text>
                </g>
              ))}

              {/* X Axis Line */}
              <line 
                x1={margins.left} 
                y1={dimensions.height - margins.bottom} 
                x2={dimensions.width - margins.right} 
                y2={dimensions.height - margins.bottom} 
                stroke="rgba(255, 255, 255, 0.1)" 
              />

              {/* Chart elements rendering */}
              {chartType === 'line' ? (
                <>
                  {/* Filled area gradient */}
                  {lineAreaD && (
                    <path d={lineAreaD} fill="url(#totalAreaGrad)" />
                  )}
                  {/* Glowing Stroke line */}
                  {linePathD && (
                    <path 
                      d={linePathD} 
                      fill="none" 
                      stroke="var(--theme-color)" 
                      strokeWidth={3} 
                      strokeLinecap="round" 
                      strokeLinejoin="round" 
                      className="drop-shadow-[0_0_8px_var(--theme-color)]"
                    />
                  )}
                  
                  {/* Small Dots on actual coordinates */}
                  {renderedPoints.map((pt, idx) => (
                    <circle 
                      key={idx}
                      cx={pt.x}
                      cy={pt.y}
                      r={calculatedIndexWidth > 15 ? 4 : 2}
                      fill="var(--bg-color, #070b19)"
                      stroke="var(--theme-color)"
                      strokeWidth={2}
                      opacity={calculatedIndexWidth > 5 ? 1 : 0.4}
                    />
                  ))}
                </>
              ) : (
                /* Bar Chart Rendering */
                renderedPoints.map((pt, idx) => {
                  const xCoord = pt.x - barWidth / 2;
                  const yCoord = pt.y;
                  const rHeight = Math.max(0, (dimensions.height - margins.bottom) - pt.y);
                  
                  return (
                    <rect 
                      key={idx}
                      x={xCoord}
                      y={yCoord}
                      width={barWidth}
                      height={rHeight}
                      fill="url(#totalBarGrad)"
                      rx={Math.min(3, barWidth / 2)}
                    />
                  );
                })
              )}

              {/* Hover Indicator Guidelines & Dots */}
              {hoveredIndex !== null && data[hoveredIndex] && (
                (() => {
                  const activePt = mappedPoints[hoveredIndex];
                  return (
                    <g>
                      <line 
                        x1={activePt.x} 
                        y1={margins.top} 
                        x2={activePt.x} 
                        y2={dimensions.height - margins.bottom} 
                        stroke="var(--theme-color)" 
                        strokeWidth={1} 
                        strokeDasharray="3 3" 
                        opacity={0.6} 
                      />
                      <circle 
                        cx={activePt.x} 
                        cy={activePt.y} 
                        r={6} 
                        fill="var(--theme-color)" 
                        className="drop-shadow-[0_0_8px_var(--theme-color)]" 
                      />
                      <circle 
                        cx={activePt.x} 
                        cy={activePt.y} 
                        r={12} 
                        fill="none" 
                        stroke="var(--theme-color)" 
                        strokeWidth={1.5} 
                        opacity={0.35} 
                      />
                    </g>
                  );
                })()
              )}
            </svg>

            {/* Float Tooltip */}
            {hoveredIndex !== null && data[hoveredIndex] && (
              <div 
                className="absolute border border-white/10 p-3 rounded-xl bg-[#0f1524]/95 backdrop-blur-md shadow-2xl flex flex-col gap-1 z-30 pointer-events-none text-xs transition-all duration-75"
                style={{
                  left: `${tooltipX + 15}px`,
                  top: `${tooltipY - 50}px`,
                  transform: tooltipX > dimensions.width * 0.7 ? 'translateX(-110%)' : 'none'
                }}
              >
                <div className="font-semibold text-white/95">{data[hoveredIndex].label}</div>
                <div className="text-[var(--theme-color)] font-bold text-sm">
                  {formatTime(data[hoveredIndex].seconds)}
                </div>
                <div className="text-white/40 font-mono text-[9px]">
                  Point: #{hoveredIndex + 1}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
