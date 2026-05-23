import React, { useState, useEffect } from 'react';
import { DayCard } from './cards/DayCard';
import { WeekCard } from './cards/WeekCard';
import { MonthCard } from './cards/MonthCard';
import { TotalCard } from './cards/TotalCard';
import { TopAppsCard } from './cards/TopAppsCard';
import { NotesCard } from './cards/NotesCard';
import { AchievementsCard } from './cards/AchievementsCard';
import { HistoryPanel } from './HistoryPanel';
import { TotalHistoryView } from './TotalHistoryView';
import { GripHorizontal, X, Activity } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export function Dashboard() {
  const [historyType, setHistoryType] = useState<'day' | 'week' | 'month' | 'total' | null>(null);

  // Load saved order from localStorage or use default
  const [topRowOrder, setTopRowOrder] = useState(() => {
    const saved = localStorage.getItem('dashboardTopRowOrder');
    return saved ? JSON.parse(saved) : ['day', 'week', 'month', 'total'];
  });
  
  const [bottomRowOrder, setBottomRowOrder] = useState(() => {
    const saved = localStorage.getItem('dashboardBottomRowOrder');
    if (saved) {
      const parsed = JSON.parse(saved);
      return parsed.map((item: string) => item === 'peakHours' ? 'notes' : item);
    }
    return ['topApps', 'notes', 'achievements'];
  });

  const [draggedItem, setDraggedItem] = useState<{ id: string, row: 'top' | 'bottom' } | null>(null);
  const [dragOverItem, setDragOverItem] = useState<{ id: string, row: 'top' | 'bottom' } | null>(null);
  const [dragEnabledId, setDragEnabledId] = useState<string | null>(null);

  // Save order when it changes
  useEffect(() => {
    localStorage.setItem('dashboardTopRowOrder', JSON.stringify(topRowOrder));
  }, [topRowOrder]);

  useEffect(() => {
    localStorage.setItem('dashboardBottomRowOrder', JSON.stringify(bottomRowOrder));
  }, [bottomRowOrder]);

  useEffect(() => {
    const handleModulePositionsChanged = () => {
      const topSaved = localStorage.getItem('dashboardTopRowOrder');
      if (topSaved) setTopRowOrder(JSON.parse(topSaved));
      
      const bottomSaved = localStorage.getItem('dashboardBottomRowOrder');
      if (bottomSaved) {
        const parsed = JSON.parse(bottomSaved);
        setBottomRowOrder(parsed.map((item: string) => item === 'peakHours' ? 'notes' : item));
      }
    };
    
    window.addEventListener('modulePositionsChanged', handleModulePositionsChanged);
    return () => window.removeEventListener('modulePositionsChanged', handleModulePositionsChanged);
  }, []);

  const handleDragStart = (e: React.DragEvent, id: string, row: 'top' | 'bottom') => {
    setDraggedItem({ id, row });
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
    
    setTimeout(() => {
      const el = document.getElementById(`card-${id}`);
      if (el) el.style.opacity = '0.4';
    }, 0);
  };

  const handleDragEnd = (e: React.DragEvent, id: string) => {
    const el = document.getElementById(`card-${id}`);
    if (el) el.style.opacity = '1';
    setDraggedItem(null);
    setDragOverItem(null);
  };

  const handleDragOver = (e: React.DragEvent, id: string, row: 'top' | 'bottom') => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggedItem && draggedItem.row === row && draggedItem.id !== id) {
      setDragOverItem({ id, row });
    }
  };

  const handleDragLeave = () => {
    setDragOverItem(null);
  };

  const handleDrop = (e: React.DragEvent, targetId: string, row: 'top' | 'bottom') => {
    e.preventDefault();
    setDragOverItem(null);
    
    if (!draggedItem || draggedItem.row !== row || draggedItem.id === targetId) return;

    if (row === 'top') {
      const newOrder = [...topRowOrder];
      const draggedIndex = newOrder.indexOf(draggedItem.id);
      const targetIndex = newOrder.indexOf(targetId);
      newOrder.splice(draggedIndex, 1);
      newOrder.splice(targetIndex, 0, draggedItem.id);
      setTopRowOrder(newOrder);
    } else {
      const newOrder = [...bottomRowOrder];
      const draggedIndex = newOrder.indexOf(draggedItem.id);
      const targetIndex = newOrder.indexOf(targetId);
      newOrder.splice(draggedIndex, 1);
      newOrder.splice(targetIndex, 0, draggedItem.id);
      setBottomRowOrder(newOrder);
    }
  };

  const renderTopCard = (id: string) => {
    switch (id) {
      case 'day': return <DayCard onOpenHistory={() => setHistoryType('day')} />;
      case 'week': return <WeekCard onOpenHistory={() => setHistoryType('week')} />;
      case 'month': return <MonthCard onOpenHistory={() => setHistoryType('month')} />;
      case 'total': return <TotalCard onOpenHistory={() => setHistoryType('total')} />;
      default: return null;
    }
  };

  const renderBottomCard = (id: string) => {
    switch (id) {
      case 'topApps': return <TopAppsCard />;
      case 'notes': return <NotesCard />;
      case 'achievements': return <AchievementsCard />;
      default: return null;
    }
  };

  const renderDraggableWrapper = (id: string, row: 'top' | 'bottom', content: React.ReactNode) => {
    const isDragOver = dragOverItem?.id === id && dragOverItem?.row === row;
    const isDraggingThis = draggedItem?.id === id;
    const isDraggable = dragEnabledId === id || isDraggingThis;
    
    return (
      <div
        id={`card-${id}`}
        key={id}
        draggable={isDraggable}
        onDragStart={(e) => handleDragStart(e, id, row)}
        onDragEnd={(e) => handleDragEnd(e, id)}
        onDragOver={(e) => handleDragOver(e, id, row)}
        onDragLeave={handleDragLeave}
        onDrop={(e) => handleDrop(e, id, row)}
        className={`relative h-full min-h-0 transition-all duration-300 group ${
          isDragOver ? 'scale-105 z-10 ring-2 ring-[var(--theme-color)] ring-offset-2 ring-offset-[#0f1524] rounded-2xl' : ''
        }`}
      >
        <div 
          className={`absolute top-2 left-1/2 -translate-x-1/2 z-30 opacity-0 group-hover:opacity-100 transition-opacity p-1 bg-black/40 rounded-md backdrop-blur-md cursor-grab active:cursor-grabbing`}
          onMouseEnter={() => setDragEnabledId(id)}
          onMouseLeave={() => setDragEnabledId(null)}
        >
          <GripHorizontal className="w-4 h-4 text-white/70" />
        </div>
        <div className="h-full min-h-0 pointer-events-auto flex flex-col">
          {content}
        </div>
      </div>
    );
  };

  return (
    <div className="flex gap-6 h-full w-full relative">
      {/* Main Dashboard Content */}
      <div className="flex flex-col gap-6 h-full flex-1 min-w-0">
        {/* Top Row: Summary Cards */}
        <div className="grid grid-cols-4 gap-4">
          {topRowOrder.map((id: string) => renderDraggableWrapper(id, 'top', renderTopCard(id)))}
        </div>

        {/* Bottom Row: Detailed Cards */}
        <div className="grid grid-cols-3 grid-rows-1 gap-4 flex-1 min-h-0">
          {bottomRowOrder.map((id: string) => renderDraggableWrapper(id, 'bottom', renderBottomCard(id)))}
        </div>
      </div>

      {/* History Panel Modal */}
      <AnimatePresence>
        {historyType && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-md" 
              onClick={() => setHistoryType(null)} 
            />
             <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className={`relative w-full ${historyType === 'total' ? 'max-w-6xl h-[90vh]' : 'max-w-5xl h-[85vh]'} bg-[#0f1524]/90 border border-white/10 rounded-3xl shadow-2xl overflow-hidden flex flex-col backdrop-blur-xl`}
            >
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)]" />
              
              {historyType === 'total' ? (
                <>
                  <div className="absolute top-4 right-4 z-40">
                    <button 
                      onClick={() => setHistoryType(null)}
                      className="p-2 text-white/50 hover:text-white hover:bg-white/10 rounded-full transition-colors shrink-0"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="flex-1 overflow-hidden p-0 flex flex-col">
                    <TotalHistoryView onClose={() => setHistoryType(null)} />
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between px-6 py-5 border-b border-white/5 bg-white/[0.02]">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-[var(--theme-color)]/10 flex items-center justify-center shrink-0">
                        <Activity className="w-6 h-6 text-[var(--theme-color)]" />
                      </div>
                      <div className="flex flex-col">
                        <h2 className="text-xl font-semibold text-white tracking-tight capitalize">{historyType} History</h2>
                        <p className="text-sm text-white/50 mt-0.5">View your past activity</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => setHistoryType(null)}
                      className="p-2 text-white/50 hover:text-white hover:bg-white/10 rounded-full transition-colors shrink-0"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  
                  <div className="flex-1 overflow-hidden p-0 flex flex-col">
                    <HistoryPanel type={historyType as any} onClose={() => setHistoryType(null)} isModal={true} />
                  </div>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
