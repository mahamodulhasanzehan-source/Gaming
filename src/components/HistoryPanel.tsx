import React, { useState, useEffect } from 'react';
import { Card } from './ui/Card';
import { X, ChevronRight, ChevronLeft, BarChart2, Activity, Disc } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';

interface HistoryPanelProps {
  type: 'day' | 'week' | 'month';
  onClose: () => void;
  isModal?: boolean;
}

export function HistoryPanel({ type, onClose, isModal = false }: HistoryPanelProps) {
  const [historyData, setHistoryData] = useState<any[]>([]);
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  const [viewMode, setViewMode] = useState<'circle' | 'graph'>(() => {
    return (localStorage.getItem('dayViewMode') as 'circle' | 'graph') || 'circle';
  });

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

  useEffect(() => {
    const fetchHistory = async () => {
      if (window.electronAPI && window.electronAPI.getHistory) {
        const data = await window.electronAPI.getHistory(type);
        setHistoryData(data);
        // Do not auto-select to leave the right side empty initially
      } else {
        // Mocking data for web preview
        const mockData = [];
        const now = new Date();
        
        if (type === 'day') {
          for (let i = 0; i < 30; i++) {
            const d = new Date(now);
            d.setDate(d.getDate() - i);
            mockData.push({
              id: i,
              label: d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
              seconds: Math.random() * 12 * 3600 + 3600,
              details: Array(24).fill(0).map((_, i) => ({ name: `${i}:00`, value: Math.random() * 60 }))
            });
          }
        } else if (type === 'week') {
          for (let i = 0; i < 12; i++) {
            const d = new Date(now);
            d.setDate(d.getDate() - (i * 7));
            mockData.push({
              id: i,
              label: `Week of ${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`,
              seconds: Math.random() * 50 * 3600 + 10 * 3600,
              details: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => ({ name: day, value: Math.random() * 8 }))
            });
          }
        } else if (type === 'month') {
          for (let i = 0; i < 12; i++) {
            const d = new Date(now);
            d.setMonth(d.getMonth() - i);
            mockData.push({
              id: i,
              label: d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
              seconds: Math.random() * 200 * 3600 + 50 * 3600,
              details: Array(30).fill(0).map((_, i) => ({ name: `${i+1}`, value: Math.random() * 10 }))
            });
          }
        }
        
        setHistoryData(mockData);
        // Do not auto-select to leave the right side empty initially
      }
    };

    fetchHistory();

    const handleHistoryUpdated = () => {
      fetchHistory();
    };

    window.addEventListener('historyUpdated', handleHistoryUpdated);
    return () => window.removeEventListener('historyUpdated', handleHistoryUpdated);
  }, [type]);

  const formatTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    return `${h}h ${m}m`;
  };

  return (
    <Card className={`h-full w-full flex flex-col p-0 overflow-hidden ${isModal ? 'border-none rounded-none bg-transparent shadow-none' : 'border-r border-white/10 rounded-r-none rounded-l-2xl'}`}>
      {!isModal && (
        <div className="p-4 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
          <h2 className="text-sm font-medium text-white capitalize">{type} History</h2>
          <button onClick={onClose} className="p-1 text-white/50 hover:text-white hover:bg-white/10 rounded-md transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        {/* List */}
        <div className="w-1/3 border-r border-white/5 overflow-y-auto custom-scrollbar bg-white/[0.01]">
          {historyData.map((item) => (
            <button
              key={item.id}
              onClick={() => setSelectedItem(item)}
              className={`w-full text-left px-5 py-4 border-b border-white/5 transition-all flex flex-col gap-1.5 ${selectedItem?.id === item.id ? 'bg-[var(--theme-color)]/10 border-l-4 border-l-[var(--theme-color)]' : 'hover:bg-white/5 border-l-4 border-l-transparent'}`}
            >
              <span className={`text-sm font-medium ${selectedItem?.id === item.id ? 'text-[var(--theme-color)]' : 'text-white/80'}`}>{item.label}</span>
              <span className="text-xs text-white/50 font-mono bg-black/20 px-2 py-0.5 rounded w-fit">{formatTime(item.seconds)}</span>
            </button>
          ))}
        </div>

        {/* Preview */}
        <div className="w-2/3 p-6 sm:p-8 flex flex-col gap-6 overflow-y-auto custom-scrollbar bg-black/20">
          {selectedItem ? (
            <>
              <div className="text-center flex flex-col items-center justify-center p-6 bg-white/5 rounded-2xl border border-white/5">
                <div className="text-sm font-medium text-white/50 mb-2 uppercase tracking-wider">{selectedItem.label}</div>
                <div className="text-4xl font-light text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)]">
                  {formatTime(selectedItem.seconds)}
                </div>
              </div>

              {/* Visualization based on type */}
              <div className="flex-1 w-full mt-2 flex items-center justify-center min-h-[250px] bg-white/5 rounded-2xl border border-white/5 p-6 relative">
                {type === 'day' && (
                  <button 
                    onClick={toggleViewMode}
                    className="absolute top-4 right-4 p-1.5 text-white/35 hover:text-[var(--theme-color)] hover:bg-white/10 rounded-full transition-colors z-30"
                    title={viewMode === 'circle' ? "Switch to 24h Graph" : "Switch to Circular Progress"}
                  >
                    {viewMode === 'circle' ? <BarChart2 className="w-5 h-5" /> : <Disc className="w-5 h-5" />}
                  </button>
                )}

                {type === 'day' ? (
                  viewMode === 'circle' ? (
                    <div className="relative w-56 h-56">
                      <div className="absolute inset-0 bg-[var(--theme-color)]/10 rounded-full blur-2xl animate-pulse" />
                      <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 100 100">
                        <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="6" />
                        <circle 
                          cx="50" cy="50" r="45" fill="none" stroke="url(#gradient)" strokeWidth="6" 
                          strokeDasharray="283" 
                          strokeDashoffset={283 - (283 * Math.min(selectedItem.seconds / (24 * 3600), 1))} 
                          strokeLinecap="round" 
                          className="drop-shadow-[0_0_15px_var(--theme-color)] transition-all duration-1000"
                        />
                        <defs>
                          <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="var(--theme-color)" />
                            <stop offset="100%" stopColor="var(--theme-color-secondary)" />
                          </linearGradient>
                        </defs>
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-4xl font-light text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)]">
                          {Math.floor(selectedItem.seconds / 3600)}<span className="text-2xl">h</span>
                        </span>
                        <span className="text-2xl font-light text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] opacity-80">
                          {Math.floor((selectedItem.seconds % 3600) / 60)}<span className="text-xl">m</span>
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={selectedItem.details} margin={{ top: 15, right: 10, left: -20, bottom: 5 }}>
                          <defs>
                            <linearGradient id="historyDayGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                              <stop offset="0%" stopColor="var(--theme-color)" />
                              <stop offset="100%" stopColor="var(--theme-color-secondary)" stopOpacity={0.2} />
                            </linearGradient>
                          </defs>
                          <XAxis 
                            dataKey="name" 
                            stroke="rgba(255,255,255,0.3)" 
                            fontSize={10} 
                            tickMargin={12} 
                            axisLine={false} 
                            tickLine={false} 
                            tickFormatter={(tick) => {
                              const hr = parseInt(tick.split(':')[0]);
                              if (hr === 0) return '12am';
                              if (hr === 6) return '6am';
                              if (hr === 12) return '12pm';
                              if (hr === 18) return '6pm';
                              return '';
                            }}
                            interval={0}
                          />
                          <YAxis 
                            stroke="rgba(255,255,255,0.3)" 
                            fontSize={10} 
                            tickFormatter={(val) => {
                              if (val < 60) return `${val}s`;
                              const mins = Math.round(val / 60);
                              if (mins < 60) return `${mins}m`;
                              return `${Math.floor(mins / 60)}h`;
                            }}
                            axisLine={false} 
                            tickLine={false} 
                          />
                          <Tooltip 
                            content={({ active, payload, label }) => {
                              if (active && payload && payload.length) {
                                const value = payload[0].value as number;
                                let displayValue = '';
                                if (value < 60) {
                                  displayValue = `${Math.round(value)}s`;
                                } else {
                                  const mins = Math.floor(value / 60);
                                  if (mins < 60) {
                                    displayValue = `${mins}m`;
                                  } else {
                                    displayValue = `${Math.floor(mins / 60)}h ${mins % 60}m`;
                                  }
                                }
                                return (
                                  <div className="bg-[#0f1524]/95 backdrop-blur-md border border-white/10 px-3 py-2 rounded-xl text-xs flex flex-col gap-0.5 pointer-events-none shadow-xl select-none text-left">
                                    <p className="text-white/50 font-medium">{label}</p>
                                    <p className="text-[var(--theme-color)] font-semibold">{displayValue}</p>
                                  </div>
                                );
                              }
                              return null;
                            }}
                            cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                          />
                          <Bar dataKey="value" fill="url(#historyDayGrad)" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    {type === 'month' ? (
                      <LineChart data={selectedItem.details.map((d: any) => ({ ...d, value: Number((d.value / 3600).toFixed(2)) }))} margin={{ top: 20, right: 20, left: 0, bottom: 20 }}>
                        <XAxis dataKey="name" stroke="rgba(255,255,255,0.3)" fontSize={12} tickMargin={12} axisLine={false} tickLine={false} />
                        <YAxis stroke="rgba(255,255,255,0.3)" fontSize={12} tickFormatter={(val) => `${val}h`} axisLine={false} tickLine={false} />
                        <Tooltip 
                          content={({ active, payload, label }) => {
                            if (active && payload && payload.length) {
                              const value = payload[0].value as number;
                              return (
                                <div className="bg-[#0f1524]/95 backdrop-blur-md border border-white/10 px-3 py-2 rounded-xl text-xs flex flex-col gap-0.5 pointer-events-none shadow-xl select-none text-left">
                                  <p className="text-white/50 font-medium">Day {label}</p>
                                  <p className="text-[var(--theme-color)] font-semibold">{value}h</p>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Line type="monotone" dataKey="value" stroke="var(--theme-color)" strokeWidth={4} dot={{ r: 4, fill: '#0f1524', stroke: 'var(--theme-color)', strokeWidth: 2 }} activeDot={{ r: 6, fill: 'var(--theme-color)', stroke: '#fff', strokeWidth: 2 }} />
                      </LineChart>
                    ) : (
                      <BarChart data={selectedItem.details.map((d: any) => ({ ...d, value: Number((d.value / 3600).toFixed(2)) }))} margin={{ top: 20, right: 20, left: 0, bottom: 20 }}>
                        <XAxis dataKey="name" stroke="rgba(255,255,255,0.3)" fontSize={12} tickMargin={12} axisLine={false} tickLine={false} />
                        <YAxis stroke="rgba(255,255,255,0.3)" fontSize={12} tickFormatter={(val) => `${val}h`} axisLine={false} tickLine={false} />
                        <Tooltip 
                          content={({ active, payload, label }) => {
                            if (active && payload && payload.length) {
                              const value = payload[0].value as number;
                              return (
                                <div className="bg-[#0f1524]/95 backdrop-blur-md border border-white/10 px-3 py-2 rounded-xl text-xs flex flex-col gap-0.5 pointer-events-none shadow-xl select-none text-left">
                                  <p className="text-white/50 font-medium">{label}</p>
                                  <p className="text-[var(--theme-color)] font-semibold">{value}h</p>
                                </div>
                              );
                            }
                            return null;
                          }}
                          cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                        />
                        <Bar dataKey="value" fill="var(--theme-color)" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    )}
                  </ResponsiveContainer>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-white/30 gap-4">
              <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center">
                <BarChart2 className="w-8 h-8 opacity-50" />
              </div>
              <p className="text-sm font-medium">Select an item to view details</p>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
