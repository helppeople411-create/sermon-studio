
import React, { useRef, useState } from 'react';
import { SermonDocument } from '../types';
import { ICONS } from '../constants';

interface LibraryProps {
  documents: SermonDocument[];
  onSelect: (doc: SermonDocument) => void;
  onDelete: (id: string) => void;
  onNew: () => void;
  onUpload: (files: FileList) => void;
}

const Library: React.FC<LibraryProps> = ({ documents, onSelect, onDelete, onNew, onUpload }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragCounter = useRef(0);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      onUpload(files);
      e.target.value = ''; // Reset for same file re-upload
    }
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    dragCounter.current = 0;
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUpload(e.dataTransfer.files);
    }
  };

  return (
    <div 
      className="p-8 min-h-full relative"
      onDragEnter={handleDragEnter}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {isDragging && (
        <div className="fixed inset-0 z-50 bg-blue-600/20 backdrop-blur-sm flex items-center justify-center pointer-events-none">
          <div className="bg-white p-12 rounded-3xl shadow-2xl border-4 border-dashed border-blue-500 flex flex-col items-center gap-6 animate-in zoom-in duration-200">
            <div className="w-20 h-20 bg-blue-50 rounded-full flex items-center justify-center">
              <ICONS.Download className="w-10 h-10 text-blue-600" />
            </div>
            <div className="text-center">
              <h2 className="text-3xl font-bold text-slate-900 serif">Drop to Upload Documents</h2>
              <p className="text-slate-500 mt-2">Support for PDF, Images (OCR), and Text files</p>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 serif">Sermon Library</h1>
          <p className="text-slate-500 text-sm mt-1">Manage your drafted messages and reference materials.</p>
        </div>
        <div className="flex items-center gap-3">
          <input 
            type="file" 
            ref={fileInputRef} 
            className="hidden" 
            onChange={handleFileChange}
            accept=".txt,.pdf,.png,.jpg,.jpeg"
            multiple
          />
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 bg-white border border-slate-200 text-slate-700 px-4 py-2 rounded-lg hover:bg-slate-50 transition shadow-sm font-medium text-sm"
          >
            <ICONS.FileText className="w-4 h-4" />
            Upload Documents
          </button>
          <button 
            onClick={onNew}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition shadow-sm font-medium text-sm"
          >
            <ICONS.Plus className="w-4 h-4" />
            New Sermon
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {documents.map((doc) => (
          <div 
            key={doc.id}
            className="group relative bg-white border border-slate-200 p-6 rounded-xl hover:shadow-md transition cursor-pointer flex flex-col h-full"
            onClick={() => onSelect(doc)}
          >
            <div className="flex justify-between items-start mb-4">
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded ${
                doc.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'
              }`}>
                {doc.type === 'reference' ? 'REFERENCE' : doc.status}
              </span>
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(doc.id);
                }}
                className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition p-1"
              >
                <ICONS.Trash className="w-4 h-4" />
              </button>
            </div>
            
            <h3 className="text-xl font-bold text-slate-800 mb-2 truncate serif">{doc.title}</h3>
            <p className="text-slate-500 text-sm line-clamp-3 mb-4" dangerouslySetInnerHTML={{ __html: doc.content }} />
            
            <div className="flex flex-wrap gap-2 mt-auto">
              {doc.tags.map(tag => (
                <span key={tag} className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full font-semibold">
                  {tag}
                </span>
              ))}
            </div>

            <div className="mt-4 pt-4 border-t border-slate-50 flex items-center justify-between text-[11px] text-slate-400">
              <span className="flex items-center gap-1">
                <ICONS.Layout className="w-3 h-3" />
                {new Date(doc.updatedAt).toLocaleDateString()}
              </span>
              <span className="truncate max-w-[100px]">{doc.scriptureReferences[0] || 'No reference'}</span>
            </div>
          </div>
        ))}

        {documents.length === 0 && (
          <div className="col-span-full py-20 text-center border-2 border-dashed border-slate-200 rounded-xl">
            <ICONS.FileText className="w-12 h-12 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-400 font-medium">Your library is empty</p>
            <p className="text-slate-400 text-xs mt-1">Upload documents or create a new sermon to begin.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Library;
