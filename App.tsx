
import React, { useState, useEffect } from 'react';
import { SermonDocument, MergeMode, AnalysisType, AnalysisSuggestion, GrammarSuggestion, ExegesisParams, ExegesisResult } from './types';
import { MOCK_SERMONS, ICONS } from './constants';
import Library from './components/Library';
import Editor from './components/Editor';
import { analyzeSermon, mergeSermons, checkGrammar, performExegesis } from './services/gemini';
import { performOCR, fileToBase64 } from './services/ocr';

const App: React.FC = () => {
  const [view, setView] = useState<'library' | 'editor'>('library');
  const [documents, setDocuments] = useState<SermonDocument[]>([]);
  const [activeDoc, setActiveDoc] = useState<SermonDocument | null>(null);
  const [leftPanelWidth, setLeftPanelWidth] = useState(60); // Percentage
  const [rightTab, setRightTab] = useState<'references' | 'analysis' | 'grammar' | 'exegesis'>('references');
  const [analysisResults, setAnalysisResults] = useState<AnalysisSuggestion[]>([]);
  const [grammarResults, setGrammarResults] = useState<GrammarSuggestion[]>([]);
  
  // Exegesis State
  const [exegesisParams, setExegesisParams] = useState<ExegesisParams>({
    reference: '',
    baseTexts: ['NA28', 'MT'],
    depth: 'standard',
    audience: 'pastor'
  });
  const [exegesisResult, setExegesisResult] = useState<ExegesisResult | null>(null);
  const [isExegesisLoading, setIsExegesisLoading] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isMerging, setIsMerging] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isProofreading, setIsProofreading] = useState(false);
  const [importStatus, setImportStatus] = useState("");
  
  // Voice state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingStatus, setRecordingStatus] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem('sermon-studio-docs');
    if (saved) {
      setDocuments(JSON.parse(saved));
    } else {
      setDocuments(MOCK_SERMONS as SermonDocument[]);
    }
  }, []);

  useEffect(() => {
    if (documents.length > 0) {
      localStorage.setItem('sermon-studio-docs', JSON.stringify(documents));
    }
  }, [documents]);

  const handleNewSermon = () => {
    const newDoc: SermonDocument = {
      id: Date.now().toString(),
      title: 'Untitled Sermon',
      content: '<p>Start writing your sermon here...</p>',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      status: 'draft',
      type: 'sermon',
      tags: [],
      topics: [],
      scriptureReferences: []
    };
    setDocuments([newDoc, ...documents]);
    setActiveDoc(newDoc);
    setView('editor');
  };

  const handleUpdateDoc = (updates: Partial<SermonDocument>) => {
    if (!activeDoc) return;
    const updated = { ...activeDoc, ...updates, updatedAt: Date.now() };
    setActiveDoc(updated);
    setDocuments(documents.map(d => d.id === activeDoc.id ? updated : d));
  };

  const handleDeleteDoc = (id: string) => {
    if (confirm('Are you sure you want to delete this document?')) {
      const remainingDocs = documents.filter(d => d.id !== id);
      setDocuments(remainingDocs);
      localStorage.setItem('sermon-studio-docs', JSON.stringify(remainingDocs));
      if (activeDoc?.id === id) {
        setActiveDoc(null);
        setView('library');
      }
    }
  };

  const processFileContent = async (file: File): Promise<string> => {
    setImportStatus(file.type.startsWith('image/') ? `Running OCR on: ${file.name}` : `Reading: ${file.name}`);
    
    if (file.type.startsWith('image/')) {
      const base64 = await fileToBase64(file);
      return await performOCR(base64);
    } else if (file.type === 'application/pdf') {
      return `[Reference Material: ${file.name}]\nFull PDF parsing is simulated. In a production environment, this would extract text using PDF.js or an OCR pass for scanned pages.`;
    } else {
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target?.result as string);
        reader.onerror = (e) => reject(e);
        reader.readAsText(file);
      });
    }
  };

  const handleImportToEditor = async (file: File) => {
    if (!activeDoc) return;
    setIsImporting(true);
    
    try {
      const text = await processFileContent(file);
      if (!text.trim()) {
        alert("No readable text found in " + file.name);
        return;
      }

      const formattedText = text.split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0)
        .map(line => `<p>${line}</p>`)
        .join('');
      
      const importedSnippet = `
        <div style="background-color: #f8fafc; border-left: 4px solid #3b82f6; padding: 1.5rem; margin: 1.5rem 0; border-radius: 0 0.75rem 0.75rem 0; font-family: 'Inter', sans-serif;">
          <div style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.75rem;">
            <span style="font-size: 0.7rem; color: #3b82f6; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; background-color: #eff6ff; padding: 0.25rem 0.5rem; border-radius: 0.25rem;">Reference</span>
            <span style="font-size: 0.75rem; color: #64748b; font-weight: 500;">${file.name}</span>
          </div>
          <div style="font-size: 0.95rem; color: #334155; line-height: 1.6; font-style: italic;">
            ${formattedText}
          </div>
        </div>
        <p><br/></p>
      `;
      
      handleUpdateDoc({ content: activeDoc.content + importedSnippet });
    } catch (e) {
      console.error(e);
      alert("Error processing " + file.name);
    } finally {
      setIsImporting(false);
      setImportStatus("");
    }
  };

  const handleUploadToLibrary = async (files: FileList) => {
    setIsImporting(true);
    const newDocs: SermonDocument[] = [];
    
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setImportStatus(`Ingesting ${i + 1}/${files.length}: ${file.name}`);
        
        const text = await processFileContent(file);
        const formattedText = text.split('\n')
          .map(line => line.trim())
          .filter(line => line.length > 0)
          .map(line => `<p>${line}</p>`)
          .join('');
        
        const newDoc: SermonDocument = {
          id: (Date.now() + i).toString(),
          title: file.name.replace(/\.[^/.]+$/, ""),
          content: `<h1>${file.name}</h1>${formattedText}`,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          status: 'draft',
          type: 'reference',
          tags: [file.type.startsWith('image/') ? 'OCR' : 'Imported'],
          topics: [],
          scriptureReferences: []
        };
        newDocs.push(newDoc);
      }
      
      setDocuments([...newDocs, ...documents]);
      if (newDocs.length === 1) {
        setActiveDoc(newDocs[0]);
        setView('editor');
      }
    } catch (e) {
      console.error(e);
      alert("Error uploading documents.");
    } finally {
      setIsImporting(false);
      setImportStatus("");
    }
  };

  const runAnalysis = async (type: AnalysisType) => {
    if (!activeDoc) return;
    setIsAnalyzing(true);
    setRightTab('analysis');
    try {
      const results = await analyzeSermon(activeDoc.content, type);
      setAnalysisResults(results);
    } catch (e) {
      alert("Analysis failed.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const runExegesis = async () => {
    if (!exegesisParams.reference) return;
    setIsExegesisLoading(true);
    try {
      const result = await performExegesis(exegesisParams);
      setExegesisResult(result);
    } catch (e) {
      alert("Exegesis engine failed. Please try again.");
    } finally {
      setIsExegesisLoading(false);
    }
  };

  const handleInsertExegesis = () => {
    if (!exegesisResult || !activeDoc) return;
    
    const formatted = `
      <div style="background-color: #f1f5f9; border-radius: 1rem; padding: 2rem; margin: 2rem 0; border: 1px solid #e2e8f0;">
        <h2 style="font-family: 'Playfair Display', serif; color: #1e293b; margin-bottom: 1rem;">Exegetical Study: ${exegesisResult.reference}</h2>
        <p><strong>Quick Summary:</strong> ${exegesisResult.quick_summary}</p>
        <p><strong>Smooth Translation:</strong> "${exegesisResult.smooth_translation}"</p>
        <h4 style="margin-top: 1.5rem; color: #3b82f6;">Theological Synthesis</h4>
        <p>${exegesisResult.theological_synthesis}</p>
        <h4 style="margin-top: 1.5rem; color: #3b82f6;">Original Language Key (Strongs)</h4>
        <ul style="font-size: 0.9rem;">
          ${exegesisResult.original_language.slice(0, 3).map(w => `<li><strong>${w.word}</strong> (${w.translit}) - Strongs ${w.strongs}: ${w.gloss}</li>`).join('')}
        </ul>
      </div>
      <p><br/></p>
    `;
    
    handleUpdateDoc({ content: activeDoc.content + formatted });
  };

  const runProofread = async () => {
    if (!activeDoc) return;
    setIsProofreading(true);
    setRightTab('grammar');
    try {
      const results = await checkGrammar(activeDoc.content);
      setGrammarResults(results);
    } catch (e) {
      alert("Proofreading failed.");
    } finally {
      setIsProofreading(false);
    }
  };

  const applyCorrection = (original: string, suggestion: string) => {
    if (!activeDoc) return;
    const newContent = activeDoc.content.replace(original, suggestion);
    handleUpdateDoc({ content: newContent });
    setGrammarResults(grammarResults.filter(g => g.original !== original));
  };

  const runMerge = async (mode: MergeMode) => {
    if (documents.length < 2) {
      alert("You need at least two documents to merge.");
      return;
    }
    setIsMerging(true);
    try {
      const sermonContents = documents.filter(d => d.type === 'sermon').map(d => d.content);
      if (sermonContents.length === 0) {
        alert("No sermons found to merge.");
        return;
      }
      const result = await mergeSermons(sermonContents, mode);
      const newDoc: SermonDocument = {
        id: Date.now().toString(),
        title: result.title,
        content: result.content,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        status: 'draft',
        type: 'sermon',
        tags: ['Merged'],
        topics: [],
        scriptureReferences: []
      };
      setDocuments([newDoc, ...documents]);
      setActiveDoc(newDoc);
      setView('editor');
    } catch (e) {
      console.error(e);
      alert("Merging failed.");
    } finally {
      setIsMerging(false);
    }
  };

  const handleSTT = () => {
    if (!isRecording) {
      setIsRecording(true);
      setRecordingStatus("Listening for Bible references...");
      setTimeout(() => {
        setIsRecording(false);
        setRecordingStatus("");
        if (activeDoc) {
          handleUpdateDoc({
            content: activeDoc.content + `<p><em>Voice Transcription:</em> We must focus on the grace shown in <strong>Ephesians 2:8-9</strong>.</p>`
          });
        }
      }, 4000);
    }
  };

  if (view === 'library') {
    return (
      <div className="min-h-screen bg-slate-50">
        <Library 
          documents={documents}
          onSelect={(doc) => { setActiveDoc(doc); setView('editor'); }}
          onDelete={handleDeleteDoc}
          onNew={handleNewSermon}
          onUpload={handleUploadToLibrary}
        />
        {isImporting && (
          <div className="fixed bottom-6 right-6 bg-white border border-slate-200 p-4 rounded-xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-bottom-4 duration-300">
            <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <div>
              <p className="font-bold text-slate-900 text-sm">Processing Files</p>
              <p className="text-slate-500 text-xs">{importStatus}</p>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-slate-50">
      <header className="h-14 border-b border-slate-200 bg-white flex items-center justify-between px-6 shrink-0">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setView('library')}
            className="p-2 hover:bg-slate-100 rounded-full transition"
          >
            <ICONS.ArrowRight className="w-5 h-5 rotate-180" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center">
              <ICONS.Sparkles className="w-5 h-5 text-white" />
            </div>
            <h1 className="font-bold text-slate-900 serif">Sermon Studio</h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button 
            onClick={() => runMerge('BLEND')}
            disabled={isMerging}
            className="flex items-center gap-2 px-3 py-1.5 hover:bg-slate-100 rounded-lg text-sm font-medium transition disabled:opacity-50"
          >
            <ICONS.Combine className="w-4 h-4" />
            {isMerging ? 'Merging...' : 'Merge All'}
          </button>
          <button className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition shadow-sm">
            <ICONS.Download className="w-4 h-4" />
            Export
          </button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <div style={{ width: `${leftPanelWidth}%` }} className="h-full p-6 transition-all">
          {activeDoc && (
            <Editor 
              content={activeDoc.content}
              onChange={(content) => handleUpdateDoc({ content })}
              title={activeDoc.title}
              onTitleChange={(title) => handleUpdateDoc({ title })}
              onFileImport={handleImportToEditor}
              onProofread={runProofread}
              isProofreading={isProofreading}
            />
          )}
        </div>

        <div 
          className="w-1 hover:w-1.5 bg-slate-200 cursor-col-resize transition-all hover:bg-blue-400"
          onMouseDown={(e) => {
            const startX = e.clientX;
            const startWidth = leftPanelWidth;
            const onMouseMove = (moveE: MouseEvent) => {
              const delta = ((moveE.clientX - startX) / window.innerWidth) * 100;
              setLeftPanelWidth(Math.min(80, Math.max(40, startWidth + delta)));
            };
            const onMouseUp = () => {
              document.removeEventListener('mousemove', onMouseMove);
              document.removeEventListener('mouseup', onMouseUp);
            };
            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
          }}
        />

        <div className="flex-1 h-full bg-white border-l border-slate-200 flex flex-col overflow-hidden">
          <div className="flex border-b border-slate-100 shrink-0">
            {(['references', 'analysis', 'grammar', 'exegesis'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setRightTab(tab)}
                className={`flex-1 py-3 text-[10px] font-bold uppercase tracking-wider transition ${
                  rightTab === tab ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50/30' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {rightTab === 'references' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-slate-800 serif">Library Snippets</h3>
                </div>
                {documents.filter(d => d.type === 'reference').map(ref => (
                  <div key={ref.id} className="p-4 border border-slate-100 rounded-xl hover:border-blue-200 transition bg-slate-50/50 group">
                    <h4 className="font-bold text-sm text-slate-700 mb-2 truncate">{ref.title}</h4>
                    <p className="text-xs text-slate-500 line-clamp-3 mb-4" dangerouslySetInnerHTML={{ __html: ref.content }} />
                    <button 
                      onClick={() => handleUpdateDoc({ content: activeDoc!.content + `<blockquote>${ref.content}</blockquote>` })}
                      className="w-full py-2 bg-white border border-slate-200 rounded-lg text-[10px] font-bold text-slate-600 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-100 transition"
                    >
                      Insert into Sermon
                    </button>
                  </div>
                ))}
              </div>
            )}

            {rightTab === 'exegesis' && (
              <div className="space-y-6">
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-4">
                  <h3 className="text-sm font-bold text-slate-800 serif">Biblical Exegesis Engine</h3>
                  
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Scripture Reference</label>
                    <input 
                      type="text" 
                      value={exegesisParams.reference}
                      onChange={(e) => setExegesisParams({...exegesisParams, reference: e.target.value})}
                      placeholder="e.g. John 3:16"
                      className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase">Depth</label>
                      <select 
                        value={exegesisParams.depth}
                        onChange={(e) => setExegesisParams({...exegesisParams, depth: e.target.value as any})}
                        className="w-full mt-1 px-2 py-2 border border-slate-200 rounded-lg text-xs"
                      >
                        <option value="brief">Brief</option>
                        <option value="standard">Standard</option>
                        <option value="in-depth">Scholarly</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase">Audience</label>
                      <select 
                        value={exegesisParams.audience}
                        onChange={(e) => setExegesisParams({...exegesisParams, audience: e.target.value as any})}
                        className="w-full mt-1 px-2 py-2 border border-slate-200 rounded-lg text-xs"
                      >
                        <option value="layperson">Layperson</option>
                        <option value="student">Student</option>
                        <option value="pastor">Pastor</option>
                        <option value="academic">Academic</option>
                      </select>
                    </div>
                  </div>

                  <button 
                    onClick={runExegesis}
                    disabled={isExegesisLoading || !exegesisParams.reference}
                    className="w-full py-2.5 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-blue-600 transition flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isExegesisLoading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <ICONS.Sparkles className="w-4 h-4" />
                    )}
                    Run Exegesis Engine
                  </button>
                </div>

                {exegesisResult && !isExegesisLoading && (
                  <div className="space-y-6 animate-in fade-in duration-500">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <h2 className="text-xl font-bold serif text-slate-800">{exegesisResult.reference}</h2>
                      <div className="flex items-center gap-1.5">
                        <div className="w-12 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-blue-500" 
                            style={{ width: `${exegesisResult.confidence_score}%` }} 
                          />
                        </div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase">{exegesisResult.confidence_score}% Conf</span>
                      </div>
                    </div>

                    <p className="text-sm text-slate-600 leading-relaxed italic border-l-4 border-blue-500 pl-4 py-1">
                      {exegesisResult.quick_summary}
                    </p>

                    <div className="space-y-4">
                      <h4 className="text-[11px] font-extrabold text-blue-600 uppercase tracking-widest">Original Language Key</h4>
                      <div className="overflow-x-auto rounded-xl border border-slate-100">
                        <table className="w-full text-left border-collapse">
                          <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                            <tr>
                              <th className="p-3">Word</th>
                              <th className="p-3">Parsing</th>
                              <th className="p-3">Strongs</th>
                              <th className="p-3">Gloss</th>
                            </tr>
                          </thead>
                          <tbody className="text-xs text-slate-700">
                            {exegesisResult.original_language.map((w, i) => (
                              <tr key={i} className="border-t border-slate-50 hover:bg-slate-50/50">
                                <td className="p-3">
                                  <div className="font-bold text-sm text-slate-900">{w.word}</div>
                                  <div className="text-[10px] text-slate-400">{w.translit} / {w.lemma}</div>
                                </td>
                                <td className="p-3 text-[10px] font-medium text-slate-500 uppercase">{w.pos} {w.morph}</td>
                                <td className="p-3 font-mono text-blue-600">{w.strongs}</td>
                                <td className="p-3 font-medium">{w.gloss}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4">
                      <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                        <h4 className="text-[10px] font-bold text-slate-400 uppercase mb-2">Literal Interlinear</h4>
                        <p className="text-sm text-slate-800 serif italic leading-relaxed">"{exegesisResult.literal_translation}"</p>
                      </div>
                      <div className="bg-blue-50 rounded-xl p-4 border border-blue-100">
                        <h4 className="text-[10px] font-bold text-blue-400 uppercase mb-2">Smooth Translation</h4>
                        <p className="text-sm text-blue-900 serif leading-relaxed font-medium">"{exegesisResult.smooth_translation}"</p>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <h4 className="text-[11px] font-extrabold text-blue-600 uppercase tracking-widest">Historical Background</h4>
                      <ul className="space-y-2">
                        {exegesisResult.historical_background.map((item, i) => (
                          <li key={i} className="flex gap-2 text-sm text-slate-600 leading-relaxed">
                            <span className="text-blue-500 font-bold">•</span> {item}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="bg-slate-900 rounded-xl p-6 text-white">
                      <h4 className="text-[11px] font-extrabold text-blue-400 uppercase tracking-widest mb-3">Theological Synthesis</h4>
                      <p className="text-sm leading-relaxed opacity-90">{exegesisResult.theological_synthesis}</p>
                    </div>

                    <div className="space-y-3">
                      <h4 className="text-[11px] font-extrabold text-blue-600 uppercase tracking-widest">Alternative Readings</h4>
                      {exegesisResult.alternatives.map((alt, i) => (
                        <div key={i} className="p-3 border border-slate-100 rounded-xl bg-slate-50/50">
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-xs font-bold text-slate-800">{alt.reading}</span>
                            <span className="text-[10px] font-bold text-slate-400">{alt.probability}% Prob.</span>
                          </div>
                          <p className="text-xs text-slate-500">{alt.reason}</p>
                        </div>
                      ))}
                    </div>

                    <button 
                      onClick={handleInsertExegesis}
                      className="w-full py-3 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition shadow-lg shadow-blue-500/20"
                    >
                      Insert Findings into Sermon
                    </button>
                  </div>
                )}
              </div>
            )}

            {rightTab === 'analysis' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2 mb-6">
                  {(['FULL', 'ILLUSTRATIONS', 'APPLICATIONS', 'THEOLOGY', 'STRUCTURE'] as AnalysisType[]).map((type) => (
                    <button 
                      key={type}
                      onClick={() => runAnalysis(type)}
                      disabled={isAnalyzing}
                      className="p-2 border border-slate-200 rounded-lg text-[10px] font-bold text-slate-600 hover:bg-slate-50 transition disabled:opacity-50"
                    >
                      {type}
                    </button>
                  ))}
                </div>

                {isAnalyzing ? (
                  <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                    <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4" />
                    <p className="text-sm font-medium">Analyzing message...</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {analysisResults.map((result, idx) => (
                      <div key={idx} className="p-4 bg-white border border-slate-100 rounded-xl shadow-sm">
                        <div className="flex items-center gap-2 mb-2">
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                            result.type === 'insight' ? 'bg-purple-100 text-purple-700' : 
                            result.type === 'action' ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'
                          }`}>
                            {result.category}
                          </span>
                        </div>
                        <p className="text-sm text-slate-600 leading-relaxed">{result.suggestion}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {rightTab === 'grammar' && (
              <div className="space-y-4">
                {isProofreading ? (
                  <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                    <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4" />
                    <p className="text-sm font-medium">Checking grammar...</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {grammarResults.map((item, idx) => (
                      <div key={idx} className="p-4 bg-white border border-slate-100 rounded-xl shadow-sm">
                        <div className="text-xs text-red-500 line-through mb-1 opacity-50">{item.original}</div>
                        <div className="text-sm font-bold text-green-600 mb-2">{item.suggestion}</div>
                        <p className="text-xs text-slate-500 mb-3">{item.explanation}</p>
                        <button 
                          onClick={() => applyCorrection(item.original, item.suggestion)}
                          className="w-full py-2 bg-green-50 text-green-700 rounded-lg text-[10px] font-bold hover:bg-green-100 transition"
                        >
                          Apply Correction
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {isImporting && (
        <div className="fixed bottom-6 left-6 bg-white border border-slate-200 p-4 rounded-xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-bottom-4 duration-300 z-50">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <div>
            <p className="font-bold text-slate-900 text-sm">Processing Material</p>
            <p className="text-slate-500 text-xs">{importStatus}</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
