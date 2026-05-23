import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Card } from '../ui/Card';
import { Plus, Check, Edit2, Trash2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface Note {
  id: string;
  text: string;
  completed: boolean;
}

export function NotesCard() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [newNoteText, setNewNoteText] = useState('');
  
  const [contextMenu, setContextMenu] = useState<{ x: number, y: number, noteId: string } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNoteText, setEditNoteText] = useState('');
  const [hideCompletedTasks, setHideCompletedTasks] = useState(() => {
    return localStorage.getItem('hideCompletedTasks') === 'true';
  });
  
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const editInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const loadNotes = async () => {
      if (window.electronAPI && window.electronAPI.getNotes) {
        const savedNotes = await window.electronAPI.getNotes();
        setNotes(savedNotes);
      } else {
        const saved = localStorage.getItem('gamini_notes');
        if (saved) setNotes(JSON.parse(saved));
      }
    };
    loadNotes();
  }, []);

  useEffect(() => {
    const handleHideCompletedChanged = () => {
      setHideCompletedTasks(localStorage.getItem('hideCompletedTasks') === 'true');
    };
    window.addEventListener('hideCompletedTasksChanged', handleHideCompletedChanged);
    return () => window.removeEventListener('hideCompletedTasksChanged', handleHideCompletedChanged);
  }, []);

  useEffect(() => {
    if (notes.length > 0 || localStorage.getItem('gamini_notes')) {
      if (window.electronAPI && window.electronAPI.saveNotes) {
        window.electronAPI.saveNotes(notes);
      }
      localStorage.setItem('gamini_notes', JSON.stringify(notes));
    }
  }, [notes]);

  useEffect(() => {
    if (isAdding && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isAdding]);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
    }
  }, [editingId]);

  useEffect(() => {
    const handleClickOutside = () => setContextMenu(null);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const handleAddNote = () => {
    if (!newNoteText.trim()) {
      setIsAdding(false);
      return;
    }
    
    const newNote: Note = {
      id: Date.now().toString(),
      text: newNoteText.trim(),
      completed: false
    };
    
    setNotes([newNote, ...notes]);
    setNewNoteText('');
    setIsAdding(false);
  };

  const toggleComplete = (id: string) => {
    setNotes(notes.map(note => {
      if (note.id === id) {
        const updatedNote = { ...note, completed: !note.completed };
        return updatedNote;
      }
      return note;
    }));
  };

  const handleContextMenu = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      noteId: id
    });
  };

  const startEditing = (id: string, text: string) => {
    setEditingId(id);
    setEditNoteText(text);
  };

  const handleEditSubmit = () => {
    if (!editNoteText.trim()) {
      setEditingId(null);
      return;
    }
    
    setNotes(notes.map(note => {
      if (note.id === editingId) {
        const updatedNote = { ...note, text: editNoteText.trim() };
        return updatedNote;
      }
      return note;
    }));
    setEditingId(null);
  };

  const deleteNote = (id: string) => {
    setNotes(notes.filter(note => note.id !== id));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>, isEditing: boolean) => {
    const target = e.target as HTMLTextAreaElement;
    
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (isEditing) {
        handleEditSubmit();
      } else {
        handleAddNote();
      }
    }

    if (e.ctrlKey || e.metaKey) {
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const text = target.value;
      const selectedText = text.substring(start, end);
      
      let wrapper = '';
      if (e.key === 'b') {
        e.preventDefault();
        wrapper = '**';
      } else if (e.key === 'i') {
        e.preventDefault();
        wrapper = '*';
      }

      if (wrapper) {
        const newText = text.substring(0, start) + wrapper + selectedText + wrapper + text.substring(end);
        if (isEditing) {
          setEditNoteText(newText);
        } else {
          setNewNoteText(newText);
        }
        
        // Restore cursor position after state update
        setTimeout(() => {
          target.selectionStart = start + wrapper.length;
          target.selectionEnd = end + wrapper.length;
        }, 0);
      }
    }
  };

  const completedCount = notes.filter(n => n.completed).length;
  
  const displayNotes = [...notes]
    .sort((a, b) => {
      if (a.completed === b.completed) return 0;
      return a.completed ? 1 : -1;
    })
    .filter(n => !hideCompletedTasks || !n.completed);

  return (
    <Card className="flex flex-col relative overflow-hidden h-full">
      <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-transparent pointer-events-none" />
      
      <div className="flex justify-between items-center mb-6 relative z-10">
        <h3 className="text-lg tracking-wide font-bold text-transparent bg-clip-text bg-gradient-to-r from-[var(--theme-color)] to-[var(--theme-color-secondary)] uppercase drop-shadow-sm">Notes</h3>
        <div className="flex items-center gap-3">
          <span className="text-xs text-white/50 bg-white/5 px-2 py-1 rounded-md border border-white/5">
            {completedCount} / {notes.length} Done
          </span>
          <button 
            onClick={() => setIsAdding(true)}
            className="p-1.5 bg-[var(--theme-color)]/10 hover:bg-[var(--theme-color)]/20 text-[var(--theme-color)] rounded-lg transition-colors border border-[var(--theme-color)]/20"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>
      
      <div className="flex flex-col gap-2 overflow-y-auto pr-2 custom-scrollbar relative z-10 flex-1 min-h-0">
        {isAdding && (
          <div className="mb-2">
            <textarea
              ref={inputRef}
              value={newNoteText}
              onChange={(e) => setNewNoteText(e.target.value)}
              onKeyDown={(e) => handleKeyDown(e, false)}
              onBlur={() => {
                if (!newNoteText.trim()) {
                  setIsAdding(false);
                } else {
                  handleAddNote();
                }
              }}
              placeholder="Type a note (Markdown supported)..."
              className="w-full bg-white/5 border border-[var(--theme-color)]/50 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-[var(--theme-color)] transition-colors min-h-[80px] resize-y custom-scrollbar"
            />
            <div className="text-[10px] text-white/40 mt-1 flex justify-between">
              <span>Markdown: **bold**, *italic*, `code`, 1., -</span>
              <span>Shift+Enter for new line</span>
            </div>
          </div>
        )}
        
        {displayNotes.length === 0 && !isAdding ? (
          <div className="flex items-center justify-center h-full text-white/50 text-sm italic">
            {notes.length === 0 ? "No notes yet. Click + to add one." : "All notes completed."}
          </div>
        ) : (
          displayNotes.map(note => (
            <div 
              key={note.id} 
              onContextMenu={(e) => handleContextMenu(e, note.id)}
              className={`group flex items-start gap-3 p-3 rounded-xl border transition-all duration-200 ${
                note.completed 
                  ? 'bg-white/5 border-white/5 opacity-50' 
                  : 'bg-white/5 border-white/10 hover:border-white/20 hover:bg-white/10'
              }`}
            >
              <button 
                onClick={() => toggleComplete(note.id)}
                className={`mt-0.5 shrink-0 w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                  note.completed 
                    ? 'bg-[var(--theme-color)] border-[var(--theme-color)] text-[#0f1524]' 
                    : 'border-white/30 hover:border-[var(--theme-color)]'
                }`}
              >
                {note.completed && <Check className="w-3.5 h-3.5" />}
              </button>
              
              <div className="flex-1 min-w-0">
                {editingId === note.id ? (
                  <div className="w-full">
                    <textarea
                      ref={editInputRef}
                      value={editNoteText}
                      onChange={(e) => setEditNoteText(e.target.value)}
                      onKeyDown={(e) => handleKeyDown(e, true)}
                      onBlur={handleEditSubmit}
                      className="w-full bg-black/20 border border-[var(--theme-color)]/50 rounded px-2 py-1 text-sm text-white outline-none min-h-[60px] resize-y custom-scrollbar"
                    />
                  </div>
                ) : (
                  <div className={`text-sm break-words markdown-body max-w-none ${note.completed ? 'line-through text-white/50' : 'text-white/90'}`}>
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {note.text}
                    </ReactMarkdown>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Context Menu */}
      {contextMenu && createPortal(
        <div 
          className="fixed z-[100] w-36 bg-[#151b2b] border border-white/10 rounded-xl shadow-2xl overflow-hidden backdrop-blur-xl py-1"
          style={{ 
            left: Math.min(contextMenu.x, window.innerWidth - 150), 
            top: Math.min(contextMenu.y, window.innerHeight - 100) 
          }}
        >
          <button 
            onClick={() => {
              const note = notes.find(n => n.id === contextMenu.noteId);
              if (note) startEditing(note.id, note.text);
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-white/80 hover:bg-white/10 hover:text-white transition-colors"
          >
            <Edit2 className="w-4 h-4" /> Edit
          </button>
          <button 
            onClick={() => {
              deleteNote(contextMenu.noteId);
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-400 hover:bg-red-500/20 hover:text-red-300 transition-colors"
          >
            <Trash2 className="w-4 h-4" /> Delete
          </button>
        </div>,
        document.body
      )}
    </Card>
  );
}
