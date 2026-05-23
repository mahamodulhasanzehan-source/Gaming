import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Card } from '../ui/Card';
import { ChevronDown } from 'lucide-react';

type Timeframe = 'Day' | 'Week' | 'Month' | 'Overall';

interface AppUsage {
  name: string;
  time: string;
  percentage: number;
}

function ProgressBar({ percentage }: { percentage: number }) {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setWidth(percentage);
    }, 50);
    return () => clearTimeout(t);
  }, [percentage]);

  return (
    <div className="w-full h-1.5 bg-white/5 rounded-full mt-1.5 overflow-hidden shadow-inner relative">
      <div 
        className="h-full rounded-full transition-all duration-1000 ease-out relative" 
        style={{ 
          width: `${width}%`,
          background: 'linear-gradient(to right, var(--theme-color, #00e5ff), var(--theme-color-secondary, #00ff88))'
        }} 
      >
        <div className="absolute inset-0 bg-white/20 w-full animate-shimmer" />
      </div>
    </div>
  );
}

export function TopAppsCard() {
  const [timeframe, setTimeframe] = useState<Timeframe>(() => {
    return (localStorage.getItem('topAppsTimeframe') as Timeframe) || 'Week';
  });
  const [isOpen, setIsOpen] = useState(false);
  const [apps, setApps] = useState<AppUsage[]>([]);
  const [contextMenu, setContextMenu] = useState<{x: number, y: number, appName: string} | null>(null);
  const [editingApp, setEditingApp] = useState<{oldName: string, newName: string} | null>(null);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
      if (contextMenu) {
        setContextMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [contextMenu]);

  const handleContextMenu = (e: React.MouseEvent, appName: string) => {
    e.preventDefault();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      appName
    });
  };

  const handleEditSubmit = async () => {
    if (!editingApp || !editingApp.newName.trim()) {
      setEditingApp(null);
      return;
    }
    
    if (window.electronAPI) {
      await window.electronAPI.editAppName(editingApp.oldName, editingApp.newName.trim());
      const updatedApps = await window.electronAPI.getTopApps(timeframe);
      setApps(updatedApps);
    } else {
      setApps(apps.map(a => a.name === editingApp.oldName ? { ...a, name: editingApp.newName.trim() } : a));
    }
    setEditingApp(null);
  };

  const handleDelete = async (appName: string) => {
    if (window.electronAPI) {
      await window.electronAPI.deleteApp(appName);
      const updatedApps = await window.electronAPI.getTopApps(timeframe);
      setApps(updatedApps);
    } else {
      setApps(apps.filter(a => a.name !== appName));
    }
    setContextMenu(null);
  };

  useEffect(() => {
    // If running in Electron, fetch real data
    if (window.electronAPI) {
      window.electronAPI.getTopApps(timeframe).then(setApps);
      
      const cleanup = window.electronAPI.onUsageUpdate(() => {
        window.electronAPI.getTopApps(timeframe).then(setApps);
      });
      return cleanup;
    } else {
      // Fallback mock data for web preview
      const mockData: Record<Timeframe, AppUsage[]> = {
        Day: [
          { name: 'Visual Studio Code', time: '4h 20m', percentage: 80 },
          { name: 'Google Chrome', time: '2h 15m', percentage: 40 },
          { name: 'Discord', time: '1h 30m', percentage: 20 },
        ],
        Week: [
          { name: 'Visual Studio Code', time: '35h 20m', percentage: 85 },
          { name: 'Google Chrome', time: '18h 45m', percentage: 45 },
          { name: 'Spotify', time: '12h 10m', percentage: 30 },
        ],
        Month: [
          { name: 'Visual Studio Code', time: '140h 30m', percentage: 90 },
          { name: 'Google Chrome', time: '75h 15m', percentage: 50 },
          { name: 'Discord', time: '45h 00m', percentage: 30 },
        ],
        Overall: [
          { name: 'Visual Studio Code', time: '850h 45m', percentage: 95 },
          { name: 'Google Chrome', time: '420h 20m', percentage: 48 },
          { name: 'Discord', time: '210h 10m', percentage: 25 },
        ]
      };
      setApps(mockData[timeframe]);
    }
  }, [timeframe]);

  return (
    <Card className="flex flex-col overflow-visible relative h-full">
      <div className="absolute inset-0 bg-gradient-to-br from-[var(--theme-color)]/5 to-transparent pointer-events-none rounded-2xl" />
      <div className="flex justify-between items-start mb-6 relative z-50">
        <h3 className="text-lg tracking-wide font-bold text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] uppercase drop-shadow-sm">Top Apps This</h3>
        <div className="relative" ref={dropdownRef}>
          <button 
            onClick={() => setIsOpen(!isOpen)} 
            className="flex items-center gap-1 text-sm text-[var(--theme-color)] hover:text-[var(--theme-color)]/80 transition-colors bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-lg border border-white/5 backdrop-blur-md"
          >
            {timeframe} <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </button>
          
          {isOpen && (
            <div className="absolute top-full right-0 mt-2 w-32 bg-[#151b2b]/95 border border-white/10 rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.5)] z-50 overflow-hidden backdrop-blur-xl">
              {(['Day', 'Week', 'Month', 'Overall'] as Timeframe[]).map(t => (
                <button 
                  key={t} 
                  onClick={() => { 
                    setTimeframe(t); 
                    localStorage.setItem('topAppsTimeframe', t);
                    setIsOpen(false); 
                  }} 
                  className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${timeframe === t ? 'bg-gradient-to-r from-[var(--theme-color)]/20 to-transparent text-[var(--theme-color)] border-l-2 border-[var(--theme-color)]' : 'text-white/80 hover:bg-white/10 hover:text-white border-l-2 border-transparent'}`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      
      <div className="flex flex-col gap-5 relative z-10 overflow-y-auto pr-2 custom-scrollbar flex-1 min-h-0">
        {apps.length === 0 ? (
          <div className="flex items-center justify-center h-full text-white/50 text-sm italic">
            No app data recorded yet
          </div>
        ) : (
          apps.map((app, i) => (
            <div key={i} className="flex items-center gap-4 group" onContextMenu={(e) => handleContextMenu(e, app.name)}>
              <div className="flex-1 min-w-0">
                {editingApp?.oldName === app.name ? (
                  <input
                    type="text"
                    value={editingApp.newName}
                    onChange={(e) => setEditingApp({ ...editingApp, newName: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleEditSubmit();
                      if (e.key === 'Escape') setEditingApp(null);
                    }}
                    onBlur={handleEditSubmit}
                    autoFocus
                    className="w-full bg-white/10 border border-[var(--theme-color)]/50 rounded px-2 py-1 text-sm text-white outline-none focus:border-[var(--theme-color)]"
                  />
                ) : (
                  <div className="text-sm text-white/90 truncate group-hover:text-white transition-colors border border-[var(--theme-color)]/30 bg-[var(--theme-color)]/5 px-2 py-1 rounded-md inline-block cursor-context-menu" title={app.name}>{app.name}</div>
                )}
              </div>
              <div className="text-right flex flex-col items-end w-28 shrink-0">
                <div className="text-sm text-white/80 font-mono">{app.time}</div>
                <ProgressBar percentage={app.percentage} />
              </div>
            </div>
          ))
        )}
      </div>

      {contextMenu && createPortal(
        <div 
          className="fixed bg-[#151b2b]/95 border border-white/10 rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.5)] z-[100] overflow-hidden backdrop-blur-xl min-w-[120px]"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <button 
            onClick={() => {
              setEditingApp({ oldName: contextMenu.appName, newName: contextMenu.appName });
              setContextMenu(null);
            }}
            className="w-full text-left px-4 py-2 text-sm text-white/80 hover:bg-white/10 hover:text-white transition-colors"
          >
            Edit
          </button>
          <button 
            onClick={() => handleDelete(contextMenu.appName)}
            className="w-full text-left px-4 py-2 text-sm text-red-400 hover:bg-red-500/20 hover:text-red-300 transition-colors"
          >
            Delete
          </button>
        </div>,
        document.body
      )}
    </Card>
  );
}
