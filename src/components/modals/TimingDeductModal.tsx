import React, { useState, useEffect } from 'react';
import { X, Clock, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface TimingDeductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onShowToast?: (message: string, onUndo?: () => void) => void;
  initialMode?: 'deduct' | 'add';
}

export function TimingDeductModal({ isOpen, onClose, onShowToast, initialMode = 'deduct' }: TimingDeductModalProps) {
  const [adjustMode, setAdjustMode] = useState<'deduct' | 'add'>(initialMode);
  const [deductMethod, setDeductMethod] = useState<'time' | 'range'>('time');

  useEffect(() => {
    if (isOpen) {
      setAdjustMode(initialMode);
      setError('');
    }
  }, [isOpen, initialMode]);
  
  const [deductHours, setDeductHours] = useState('');
  const [deductMinutes, setDeductMinutes] = useState('');
  const [deductSeconds, setDeductSeconds] = useState('');
  
  const [addHours, setAddHours] = useState('');
  const [addMinutes, setAddMinutes] = useState('');
  const [addSeconds, setAddSeconds] = useState('');
  
  const [startHour, setStartHour] = useState('');
  const [startMinute, setStartMinute] = useState('');
  const [startSecond, setStartSecond] = useState('00');
  const [startAmPm, setStartAmPm] = useState('AM');

  const [endHour, setEndHour] = useState('');
  const [endMinute, setEndMinute] = useState('');
  const [endSecond, setEndSecond] = useState('00');
  const [endAmPm, setEndAmPm] = useState('AM');
  
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    setError('');
    let adjustedAmount = 0;

    if (adjustMode === 'deduct') {
      let totalSeconds = 0;
      if (deductMethod === 'time') {
        const h = parseInt(deductHours) || 0;
        const m = parseInt(deductMinutes) || 0;
        const s = parseInt(deductSeconds) || 0;
        
        totalSeconds = (h * 3600) + (m * 60) + s;
      } else {
        if (!startHour || !startMinute || !startSecond || !endHour || !endMinute || !endSecond) {
          setError('Please fill in all time fields');
          return;
        }
        
        let sH = parseInt(startHour);
        if (startAmPm === 'PM' && sH < 12) sH += 12;
        if (startAmPm === 'AM' && sH === 12) sH = 0;
        
        let eH = parseInt(endHour);
        if (endAmPm === 'PM' && eH < 12) eH += 12;
        if (endAmPm === 'AM' && eH === 12) eH = 0;
        
        const sM = parseInt(startMinute);
        const sS = parseInt(startSecond);
        const eM = parseInt(endMinute);
        const eS = parseInt(endSecond);
        
        if (isNaN(sH) || isNaN(sM) || isNaN(sS) || isNaN(eH) || isNaN(eM) || isNaN(eS)) {
          setError('Please enter valid numbers for time');
          return;
        }

        const now = new Date();
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), sH, sM, sS);
        const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), eH, eM, eS);
        
        if (end > now) {
          setError('Cannot deduct time in the future');
          return;
        }
        
        if (start > end) {
          setError('Start time must be before end time');
          return;
        }

        totalSeconds = Math.floor((end.getTime() - start.getTime()) / 1000);
      }

      if (totalSeconds <= 0) {
        setError('Please enter a valid amount of time to deduct');
        return;
      }

      const todayStr = new Date().getFullYear() + '-' + String(new Date().getMonth() + 1).padStart(2, '0') + '-' + String(new Date().getDate()).padStart(2, '0');
      let alreadyDeducted = 0;
      if (window.electronAPI && window.electronAPI.getRawUsage) {
        const usage = await window.electronAPI.getRawUsage();
        if (usage && usage[todayStr] && usage[todayStr]['__Deducted__']) {
          alreadyDeducted = Math.abs(usage[todayStr]['__Deducted__']);
        }
      } else {
        const saved = localStorage.getItem(`deducted_seconds_${todayStr}`);
        alreadyDeducted = saved ? parseInt(saved) : 0;
      }

      const remainingAllowance = Math.max(0, 1800 - alreadyDeducted); // 30 minutes in seconds
      if (totalSeconds > remainingAllowance) {
        if (remainingAllowance <= 0) {
          setError('You can only deduct up to 30 minutes of time per day. You have already reached this daily limit today.');
          return;
        } else {
          setError(`You can only deduct up to 30 minutes (1800s) of time per day. You have already deducted ${Math.floor(alreadyDeducted / 60)}m ${alreadyDeducted % 60}s today. Remaining allowance to deduct: ${Math.floor(remainingAllowance / 60)}m ${remainingAllowance % 60}s.`);
          return;
        }
      }
      
      if (window.electronAPI) {
        if (deductMethod === 'time') {
          adjustedAmount = await window.electronAPI.deductTime({ seconds: totalSeconds, reason: 'Manual deduction' });
        } else {
          let sH = parseInt(startHour);
          if (startAmPm === 'PM' && sH < 12) sH += 12;
          if (startAmPm === 'AM' && sH === 12) sH = 0;
          let eH = parseInt(endHour);
          if (endAmPm === 'PM' && eH < 12) eH += 12;
          if (endAmPm === 'AM' && eH === 12) eH = 0;
          const sM = parseInt(startMinute);
          const sS = parseInt(startSecond);
          const eM = parseInt(endMinute);
          const eS = parseInt(endSecond);
          const startTime = `${sH.toString().padStart(2, '0')}:${sM.toString().padStart(2, '0')}:${sS.toString().padStart(2, '0')}`;
          const endTime = `${eH.toString().padStart(2, '0')}:${eM.toString().padStart(2, '0')}:${eS.toString().padStart(2, '0')}`;
          
          adjustedAmount = await window.electronAPI.deductTime({ startTime, endTime, reason: 'Manual deduction' });
        }
      } else {
        adjustedAmount = totalSeconds;
        localStorage.setItem(`deducted_seconds_${todayStr}`, String(alreadyDeducted + totalSeconds));
      }

      if (adjustedAmount > 0 && onShowToast) {
        const h = Math.floor(adjustedAmount / 3600);
        const m = Math.floor((adjustedAmount % 3600) / 60);
        const s = adjustedAmount % 60;
        let msg = '';
        if (h > 0) msg += `${h}h `;
        if (m > 0) msg += `${m}m `;
        if (s > 0 || msg === '') msg += `${s}s`;
        
        onShowToast(`${msg.trim()} has been removed`, async () => {
          if (window.electronAPI && window.electronAPI.undoDeduct) {
            await window.electronAPI.undoDeduct();
          } else {
            const currentSave = localStorage.getItem(`deducted_seconds_${todayStr}`);
            if (currentSave) {
              const undone = Math.max(0, parseInt(currentSave) - adjustedAmount);
              localStorage.setItem(`deducted_seconds_${todayStr}`, String(undone));
            }
          }
        });
      }
    } else {
      // ADD TIME MODE
      const h = parseInt(addHours) || 0;
      const m = parseInt(addMinutes) || 0;
      const s = parseInt(addSeconds) || 0;
      const totalSecondsToAdd = (h * 3600) + (m * 60) + s;

      if (totalSecondsToAdd <= 0) {
        setError('Please enter a valid amount of time to add');
        return;
      }

      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
      const elapsedSeconds = Math.floor((now.getTime() - midnight.getTime()) / 1000);

      if (totalSecondsToAdd > elapsedSeconds) {
        const elapsedH = Math.floor(elapsedSeconds / 3600);
        const elapsedM = Math.floor((elapsedSeconds % 3600) / 60);
        const elapsedS = elapsedSeconds % 60;
        let elapsedStr = '';
        if (elapsedH > 0) elapsedStr += `${elapsedH}h `;
        if (elapsedM > 0) elapsedStr += `${elapsedM}m `;
        elapsedStr += `${elapsedS}s`;

        setError(`Cannot add more time than has passed since the start of today (${elapsedStr.trim()} elapsed).`);
        return;
      }

      if (window.electronAPI && window.electronAPI.addTime) {
        adjustedAmount = await window.electronAPI.addTime({ seconds: totalSecondsToAdd, reason: 'Manual addition' });
      } else {
        adjustedAmount = totalSecondsToAdd;
      }

      if (adjustedAmount > 0 && onShowToast) {
        const outH = Math.floor(adjustedAmount / 3600);
        const outM = Math.floor((adjustedAmount % 3600) / 60);
        const outS = adjustedAmount % 60;
        let msg = '';
        if (outH > 0) msg += `${outH}h `;
        if (outM > 0) msg += `${outM}m `;
        if (outS > 0 || msg === '') msg += `${outS}s`;

        onShowToast(`${msg.trim()} has been added to today`, async () => {
          if (window.electronAPI && window.electronAPI.undoDeduct) {
            await window.electronAPI.undoDeduct();
          }
        });
      }
    }
    
    onClose();
  };

  const renderTimeInput = (
    label: string, 
    h: string, setH: (v: string) => void,
    m: string, setM: (v: string) => void,
    s: string, setS: (v: string) => void,
    ampm: string, setAmPm: (v: string) => void
  ) => (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium text-white/40 uppercase tracking-wider">{label}</span>
      <div className="flex items-center gap-3">
        <input
          type="text"
          placeholder="HH"
          maxLength={2}
          value={h}
          onChange={(e) => setH(e.target.value.replace(/\D/g, ''))}
          className="flex-1 min-w-0 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-center text-lg font-medium text-white outline-none focus:border-[var(--theme-color)] transition-colors"
        />
        <span className="text-white/30 font-bold text-2xl">:</span>
        <input
          type="text"
          placeholder="MM"
          maxLength={2}
          value={m}
          onChange={(e) => setM(e.target.value.replace(/\D/g, ''))}
          className="flex-1 min-w-0 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-center text-lg font-medium text-white outline-none focus:border-[var(--theme-color)] transition-colors"
        />
        <span className="text-white/30 font-bold text-2xl">:</span>
        <input
          type="text"
          placeholder="SS"
          maxLength={2}
          value={s}
          onChange={(e) => setS(e.target.value.replace(/\D/g, ''))}
          className="flex-1 min-w-0 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-center text-lg font-medium text-white outline-none focus:border-[var(--theme-color)] transition-colors"
        />
        <button
          type="button"
          onClick={() => setAmPm(ampm === 'AM' ? 'PM' : 'AM')}
          className="bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-[var(--theme-color)] transition-colors font-medium min-w-[4rem] text-lg"
        >
          {ampm}
        </button>
      </div>
    </div>
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-md" 
            onClick={onClose} 
          />
          
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="relative bg-[#0f1524]/90 border border-white/10 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col backdrop-blur-xl"
          >
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)]" />
            
            <div className="flex items-center justify-between px-6 py-5 border-b border-white/5 bg-white/[0.02]">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-[var(--theme-color)]/10 flex items-center justify-center shrink-0">
                  <Clock className="w-6 h-6 text-[var(--theme-color)]" />
                </div>
                <div className="flex flex-col">
                  <h2 className="text-xl font-semibold text-white tracking-tight">Timing Adjustment</h2>
                  <p className="text-sm text-white/50 mt-0.5">Deduct or add screen time today</p>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="p-2 text-white/50 hover:text-white hover:bg-white/10 rounded-full transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 sm:p-8 flex flex-col gap-6 overflow-y-auto max-h-[60vh] custom-scrollbar">
              {error && (
                <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex items-start gap-3 text-red-400 text-sm animate-fade-in">
                  <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" />
                  <p className="leading-relaxed">{error}</p>
                </div>
              )}

              {/* Adjustment Mode Switch */}
              <div className="flex bg-white/5 rounded-xl p-1 border border-white/5">
                <button
                  type="button"
                  onClick={() => {
                    setAdjustMode('deduct');
                    setError('');
                  }}
                  className={`flex-1 py-2 text-sm rounded-lg transition-all font-semibold ${adjustMode === 'deduct' ? 'bg-red-500/20 text-red-400 border border-red-500/10' : 'text-white/60 hover:text-white'}`}
                >
                  Deduct Time
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdjustMode('add');
                    setError('');
                  }}
                  className={`flex-1 py-2 text-sm rounded-lg transition-all font-semibold ${adjustMode === 'add' ? 'bg-green-500/20 text-green-400 border border-green-500/10' : 'text-white/60 hover:text-white'}`}
                >
                  Add Time
                </button>
              </div>

              {adjustMode === 'deduct' ? (
                <div className="flex flex-col gap-4">
                  <label className="text-sm font-medium text-white/80">How much time to deduct?</label>
                  
                  <div className="flex bg-white/5 rounded-xl p-1 border border-white/5">
                    <button
                      type="button"
                      onClick={() => setDeductMethod('time')}
                      className={`flex-1 py-2.5 text-sm rounded-lg transition-all ${deductMethod === 'time' ? 'bg-[var(--theme-color)] text-[#0f1524] font-semibold shadow-lg scale-[1.02]' : 'text-white/60 hover:text-white hover:bg-white/5'}`}
                    >
                      By Time
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeductMethod('range')}
                      className={`flex-1 py-2.5 text-sm rounded-lg transition-all ${deductMethod === 'range' ? 'bg-[var(--theme-color)] text-[#0f1524] font-semibold shadow-lg scale-[1.02]' : 'text-white/60 hover:text-white hover:bg-white/5'}`}
                    >
                      By Time Range
                    </button>
                  </div>

                  {deductMethod === 'time' ? (
                    <div className="flex items-center gap-3 mt-4">
                      <div className="flex flex-col items-center gap-2 flex-1">
                        <input type="number" min="0" value={deductHours} onChange={(e) => setDeductHours(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-center text-lg font-medium text-white outline-none focus:border-[var(--theme-color)] transition-colors" placeholder="0" />
                        <span className="text-xs font-medium text-white/40 uppercase tracking-wider">Hours</span>
                      </div>
                      <span className="text-white/30 font-bold text-2xl mb-6">:</span>
                      <div className="flex flex-col items-center gap-2 flex-1">
                        <input type="number" min="0" value={deductMinutes} onChange={(e) => setDeductMinutes(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-center text-lg font-medium text-white outline-none focus:border-[var(--theme-color)] transition-colors" placeholder="0" />
                        <span className="text-xs font-medium text-white/40 uppercase tracking-wider">Minutes</span>
                      </div>
                      <span className="text-white/30 font-bold text-2xl mb-6">:</span>
                      <div className="flex flex-col items-center gap-2 flex-1">
                        <input type="number" min="0" value={deductSeconds} onChange={(e) => setDeductSeconds(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-center text-lg font-medium text-white outline-none focus:border-[var(--theme-color)] transition-colors" placeholder="0" />
                        <span className="text-xs font-medium text-white/40 uppercase tracking-wider">Seconds</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-6 mt-4">
                      {renderTimeInput('From', startHour, setStartHour, startMinute, setStartMinute, startSecond, setStartSecond, startAmPm, setStartAmPm)}
                      {renderTimeInput('To', endHour, setEndHour, endMinute, setEndMinute, endSecond, setEndSecond, endAmPm, setEndAmPm)}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  <label className="text-sm font-medium text-white/80">How much time to add?</label>
                  <p className="text-xs text-white/50 -mt-2">Note: You cannot add more time than has elapsed since midnight of today.</p>
                  
                  <div className="flex items-center gap-3 mt-4">
                    <div className="flex flex-col items-center gap-2 flex-1">
                      <input type="number" min="0" value={addHours} onChange={(e) => setAddHours(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-center text-lg font-medium text-white outline-none focus:border-[var(--theme-color)] transition-colors" placeholder="0" />
                      <span className="text-xs font-medium text-white/40 uppercase tracking-wider">Hours</span>
                    </div>
                    <span className="text-white/30 font-bold text-2xl mb-6">:</span>
                    <div className="flex flex-col items-center gap-2 flex-1">
                      <input type="number" min="0" value={addMinutes} onChange={(e) => setAddMinutes(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-center text-lg font-medium text-white outline-none focus:border-[var(--theme-color)] transition-colors" placeholder="0" />
                      <span className="text-xs font-medium text-white/40 uppercase tracking-wider">Minutes</span>
                    </div>
                    <span className="text-white/30 font-bold text-2xl mb-6">:</span>
                    <div className="flex flex-col items-center gap-2 flex-1">
                      <input type="number" min="0" value={addSeconds} onChange={(e) => setAddSeconds(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-center text-lg font-medium text-white outline-none focus:border-[var(--theme-color)] transition-colors" placeholder="0" />
                      <span className="text-xs font-medium text-white/40 uppercase tracking-wider">Seconds</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-5 border-t border-white/5 flex justify-end gap-3 bg-white/[0.02]">
              <button 
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 text-sm font-medium text-white/70 hover:text-white hover:bg-white/10 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button 
                type="button"
                onClick={handleSubmit}
                className={`px-5 py-2.5 text-sm font-medium rounded-xl transition-all hover:scale-105 active:scale-95 shadow-lg ${adjustMode === 'deduct' ? 'bg-red-500 text-white hover:bg-red-400 shadow-red-500/15' : 'bg-green-500 text-white hover:bg-green-400 shadow-green-500/15'}`}
              >
                {adjustMode === 'deduct' ? 'Deduct Time' : 'Add Time'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
