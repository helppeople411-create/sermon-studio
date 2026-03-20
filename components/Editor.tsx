
import React, { useRef, useEffect, useState } from 'react';
import { ICONS } from '../constants';

interface EditorProps {
  content: string;
  onChange: (content: string) => void;
  title: string;
  onTitleChange: (title: string) => void;
  onFileImport: (file: File) => void;
  onProofread: () => void;
  isProofreading: boolean;
}

const Editor: React.FC<EditorProps> = ({ 
  content, 
  onChange, 
  title, 
  onTitleChange, 
  onFileImport, 
  onProofread, 
  isProofreading 
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragCounter = useRef(0);

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== content) {
      editorRef.current.innerHTML = content;
    }
  }, [content]);

  const execCommand = (command: string, value?: string) => {
    document.execCommand(command, false, value);
    if (editorRef.current) onChange(editorRef.current.innerHTML);
  };

  const handleInput = () => {
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    dragCounter.current = 0;
    
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileImport(file);
    }
  };

  return (
    <div 
      className={`flex flex-col h-full bg-white border ${isDragging ? 'border-blue-500 ring-4 ring-blue-500/10' : 'border-slate-200'} rounded-lg shadow-sm overflow-hidden transition-all relative`}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* Toolbar */}
      <div className="flex items-center gap-1 p-2 border-b border-slate-200 bg-slate-50 overflow-x-auto shrink-0">
        <button onClick={() => execCommand('bold')} className="p-2 hover:bg-slate-200 rounded font-bold" title="Bold">B</button>
        <button onClick={() => execCommand('italic')} className="p-2 hover:bg-slate-200 rounded italic" title="Italic">I</button>
        <button onClick={() => execCommand('underline')} className="p-2 hover:bg-slate-200 rounded underline" title="Underline">U</button>
        <div className="w-px h-4 bg-slate-300 mx-1" />
        <button onClick={() => execCommand('formatBlock', 'h1')} className="p-2 hover:bg-slate-200 rounded font-bold" title="Heading 1">H1</button>
        <button onClick={() => execCommand('formatBlock', 'h2')} className="p-2 hover:bg-slate-200 rounded font-bold text-sm" title="Heading 2">H2</button>
        <button onClick={() => execCommand('formatBlock', 'p')} className="p-2 hover:bg-slate-200 rounded" title="Paragraph">P</button>
        <div className="w-px h-4 bg-slate-300 mx-1" />
        <button onClick={() => execCommand('insertUnorderedList')} className="p-2 hover:bg-slate-200 rounded" title="Bullet List">• List</button>
        <button onClick={() => execCommand('insertOrderedList')} className="p-2 hover:bg-slate-200 rounded" title="Numbered List">1. List</button>
        <div className="w-px h-4 bg-slate-300 mx-1" />
        
        <button 
          onClick={onProofread}
          disabled={isProofreading}
          className={`flex items-center gap-1 px-3 py-1.5 rounded text-xs font-semibold transition ${isProofreading ? 'bg-blue-50 text-blue-400 cursor-not-allowed' : 'bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-blue-700'}`}
          title="AI Proofread & Grammar Check"
        >
          {isProofreading ? (
            <div className="w-3.5 h-3.5 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
          ) : (
            <ICONS.Sparkles className="w-3.5 h-3.5" />
          )}
          Proofread
        </button>

        <div className="w-px h-4 bg-slate-300 mx-1" />
        
        <input 
          type="file" 
          ref={fileInputRef} 
          className="hidden" 
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFileImport(file);
            e.target.value = '';
          }}
          accept=".txt,.pdf,.png,.jpg,.jpeg"
        />
        <button 
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1 px-3 py-1.5 hover:bg-slate-200 rounded text-xs font-semibold text-slate-600 transition"
          title="Import from File or Image (OCR)"
        >
          <ICONS.FileText className="w-3.5 h-3.5" />
          Import Text
        </button>
      </div>

      {/* Editor Content Area */}
      <div className="flex-1 overflow-y-auto relative">
        {isDragging && (
          <div className="absolute inset-0 bg-blue-600/10 backdrop-blur-[2px] z-50 flex items-center justify-center pointer-events-none">
            <div className="bg-white p-10 rounded-3xl shadow-2xl border-2 border-dashed border-blue-500 flex flex-col items-center gap-4 transform scale-110 transition-transform">
              <div className="p-4 bg-blue-50 rounded-full">
                <ICONS.FileText className="w-12 h-12 text-blue-600" />
              </div>
              <div className="text-center">
                <p className="font-bold text-xl text-slate-900 serif">Drop to Import Reference</p>
                <p className="text-sm text-slate-500 mt-1">Images (OCR), PDF, or Text documents</p>
              </div>
            </div>
          </div>
        )}

        <div className="px-8 pt-8">
          <input 
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="Sermon Title..."
            className="w-full text-4xl font-bold serif border-none focus:outline-none placeholder:text-slate-300"
          />
        </div>

        <div 
          ref={editorRef}
          contentEditable
          spellCheck="true"
          onInput={handleInput}
          className="p-8 focus:outline-none prose prose-slate max-w-none min-h-[500px]"
        />
      </div>
    </div>
  );
};

export default Editor;
