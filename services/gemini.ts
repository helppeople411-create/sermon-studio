
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { MergeMode, AnalysisType, AnalysisSuggestion, GrammarSuggestion, ExegesisParams, ExegesisResult } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export const analyzeSermon = async (content: string, type: AnalysisType): Promise<AnalysisSuggestion[]> => {
  const model = 'gemini-3-flash-preview';
  
  const systemInstruction = `You are a world-class sermon consultant for pastors. 
  Your goal is to provide deep, actionable insights for sermon preparation.
  Always format your response as a JSON array of objects with keys: "category", "suggestion", and "type" (one of "info", "action", "insight").
  Handle "Job" (the book) vs "job" (work) correctly.`;

  const prompts: Record<AnalysisType, string> = {
    FULL: "Provide a comprehensive analysis of this sermon including theology, structure, and applications.",
    ILLUSTRATIONS: "Suggest 3 powerful illustrations, stories, or contemporary metaphors that help explain the core message.",
    APPLICATIONS: "Create 5 practical, challenging life applications for the congregation based on this text.",
    THEOLOGY: "Dive deeper into the biblical original language meaning and cross-references for this text.",
    STRUCTURE: "Analyze the flow and transition of points. Suggest ways to make the message more memorable."
  };

  const response = await ai.models.generateContent({
    model,
    contents: `${prompts[type]}\n\nContent:\n${content}`,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            category: { type: Type.STRING },
            suggestion: { type: Type.STRING },
            type: { type: Type.STRING }
          },
          required: ["category", "suggestion", "type"]
        }
      }
    }
  });

  try {
    return JSON.parse(response.text || '[]');
  } catch (e) {
    console.error("Failed to parse analysis response", e);
    return [];
  }
};

export const performExegesis = async (params: ExegesisParams): Promise<ExegesisResult> => {
  const model = 'gemini-3-pro-preview';
  
  const systemInstruction = `You are a Biblical exegesis engine for a theological study app. 
  Your job is to take a Bible verse or passage supplied by the user and produce a careful, source-backed explanation of what the text most plausibly means in its original context.
  Use original-language tools (Strong’s numbers, Hebrew and Greek lemmas, morphology), historical–cultural background, literary context, and recognized scholarly resources. 
  Be explicit about uncertainty and alternative readings. Think step by step.
  Always return valid JSON according to the requested schema.`;

  const userPrompt = `Analyze ${params.reference}. 
  Base texts: ${params.baseTexts.join(', ')}. 
  Depth: ${params.depth}. 
  Audience: ${params.audience}.
  Provide full word-by-word parsing for the main clause or keywords.`;

  const response = await ai.models.generateContent({
    model,
    contents: userPrompt,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingBudget: 4096 },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reference: { type: Type.STRING },
          base_texts: { type: Type.ARRAY, items: { type: Type.STRING } },
          quick_summary: { type: Type.STRING },
          confidence_score: { type: Type.NUMBER },
          original_language: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                word: { type: Type.STRING },
                translit: { type: Type.STRING },
                lemma: { type: Type.STRING },
                strongs: { type: Type.STRING },
                pos: { type: Type.STRING },
                morph: { type: Type.STRING },
                gloss: { type: Type.STRING }
              }
            }
          },
          literal_translation: { type: Type.STRING },
          smooth_translation: { type: Type.STRING },
          lexical_notes: { type: Type.ARRAY, items: { type: Type.STRING } },
          contextual_notes: { type: Type.ARRAY, items: { type: Type.STRING } },
          historical_background: { type: Type.ARRAY, items: { type: Type.STRING } },
          theological_synthesis: { type: Type.STRING },
          alternatives: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                reading: { type: Type.STRING },
                probability: { type: Type.NUMBER },
                reason: { type: Type.STRING }
              }
            }
          },
          cross_references: { type: Type.ARRAY, items: { type: Type.STRING } },
          sources: { type: Type.ARRAY, items: { type: Type.STRING } },
          study_questions: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["reference", "original_language", "confidence_score", "theological_synthesis"]
      }
    }
  });

  try {
    return JSON.parse(response.text || '{}');
  } catch (e) {
    console.error("Exegesis failed", e);
    throw new Error("Could not parse exegesis result.");
  }
};

export const checkGrammar = async (content: string): Promise<GrammarSuggestion[]> => {
  const model = 'gemini-3-flash-preview';
  
  const systemInstruction = `You are an expert theological proofreader. 
  Analyze the provided sermon text for grammatical errors, punctuation mistakes, and stylistic issues.
  Pay special attention to biblical terms (e.g., capitalize 'Gospel' or 'Scripture' when used as a noun, distinguish between 'Job' the book and 'job' the work).
  Suggest corrections for better flow and clarity.
  Format your response as a JSON array of objects: {"original": "text with error", "suggestion": "corrected text", "explanation": "why this change is needed"}.`;

  const response = await ai.models.generateContent({
    model,
    contents: `Please proofread the following sermon text:\n\n${content}`,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            original: { type: Type.STRING },
            suggestion: { type: Type.STRING },
            explanation: { type: Type.STRING }
          },
          required: ["original", "suggestion", "explanation"]
        }
      }
    }
  });

  try {
    return JSON.parse(response.text || '[]');
  } catch (e) {
    console.error("Grammar check failed", e);
    return [];
  }
};

export const mergeSermons = async (contents: string[], mode: MergeMode): Promise<{ title: string; content: string }> => {
  const model = 'gemini-3-flash-preview';
  
  const systemInstruction = `You are a sermon editor specializing in document merging. 
  Mode: ${mode}.
  BLEND: Combine and deduplicate content while keeping unique scriptures.
  UPDATE: Use the first content as structure, inject insights from others.
  REBUILD: Create a fresh, modern structure using all provided materials.
  Always preserve scripture references. 
  Output as JSON with "title" and "content" (HTML format).`;

  const response = await ai.models.generateContent({
    model,
    contents: `Merge the following documents:\n\n${contents.map((c, i) => `Document ${i+1}:\n${c}`).join('\n\n')}`,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          content: { type: Type.STRING }
        },
        required: ["title", "content"]
      }
    }
  });

  try {
    return JSON.parse(response.text || '{"title": "Merged Sermon", "content": ""}');
  } catch (e) {
    return { title: "Merged Sermon", content: "Error merging content." };
  }
};

export const generateSpeech = async (text: string): Promise<string | null> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return base64Audio ? `data:audio/pcm;base64,${base64Audio}` : null;
  } catch (e) {
    console.error("TTS generation failed", e);
    return null;
  }
};
