
export type MergeMode = 'BLEND' | 'UPDATE' | 'REBUILD';

export type AnalysisType = 'FULL' | 'ILLUSTRATIONS' | 'APPLICATIONS' | 'THEOLOGY' | 'STRUCTURE';

export interface SermonDocument {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
  status: 'draft' | 'completed' | 'archived';
  type: 'sermon' | 'reference';
  tags: string[];
  topics: string[];
  scriptureReferences: string[];
}

export interface AnalysisSuggestion {
  category: string;
  suggestion: string;
  type: 'info' | 'action' | 'insight';
}

export interface GrammarSuggestion {
  original: string;
  suggestion: string;
  explanation: string;
}

export interface VoiceState {
  isRecording: boolean;
  isPlaying: boolean;
  playbackSpeed: number;
}

// Exegesis Engine Types
export interface ExegesisWord {
  word: string;
  translit: string;
  lemma: string;
  strongs: string;
  pos: string;
  morph: string;
  gloss: string;
}

export interface ExegesisAlternative {
  reading: string;
  probability: number;
  reason: string;
}

export interface ExegesisResult {
  reference: string;
  base_texts: string[];
  quick_summary: string;
  confidence_score: number;
  original_language: ExegesisWord[];
  literal_translation: string;
  smooth_translation: string;
  lexical_notes: string[];
  contextual_notes: string[];
  historical_background: string[];
  theological_synthesis: string;
  alternatives: ExegesisAlternative[];
  cross_references: string[];
  sources: string[];
  study_questions: string[];
}

export interface ExegesisParams {
  reference: string;
  baseTexts: string[];
  depth: 'brief' | 'standard' | 'in-depth';
  audience: 'layperson' | 'student' | 'pastor' | 'academic';
}
