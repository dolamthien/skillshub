import React, { useState, useEffect } from 'react';
import { X, Wand2, UploadCloud, FileText, Check, AlertCircle, Loader2, Plus, Trash2, BrainCircuit, Layers, ChevronRight, ChevronLeft, Save, Sparkles, Settings2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, addDoc, serverTimestamp, writeBatch, doc } from 'firebase/firestore';
import { db, auth } from '../../lib/firebase';
import { QuestionCategory, QuestionSkill, QuestionLevel, Question, QuestionType, QuestionTag } from '../../types';
import { GoogleGenAI, Type as GenAIType } from "@google/genai";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Badge } from '../ui/badge';
import { useAuth } from '../../contexts/AuthContext';
import { getCustomPrompt } from '../../lib/prompts';
import { useTranslation } from 'react-i18next';

interface SmartDataGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: QuestionCategory[];
  skills: QuestionSkill[];
  levels: QuestionLevel[];
  tags: QuestionTag[];
  fetchData: () => void;
}

interface MatrixRow {
  id: string;
  categoryId: string;
  skillId: string;
  levelId: string;
  count: number;
}

interface SuggestedStructure {
  categories: { name: string; description: string }[];
  skills: { name: string; description: string }[];
}

const AVAILABLE_MODELS = [
  { id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro (Ultimate Reasoning)' },
  { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash (Advanced & Efficient)' },
  { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash Lite (Cost-effective)' },
];

interface MergedItem {
  id: string;
  name: string;
  description: string;
  isNew: boolean;
  type: 'category' | 'skill';
}

export const SmartDataGeneratorModal: React.FC<SmartDataGeneratorModalProps> = ({
  categories,
  skills,
  levels,
  tags,
  fetchData,
  isOpen,
  onClose
}) => {
  const { t } = useTranslation();
  const { activeClientId } = useAuth();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Merged Data
  const [mergedCategories, setMergedCategories] = useState<MergedItem[]>([]);
  const [mergedSkills, setMergedSkills] = useState<MergedItem[]>([]);
  const [recentSuggestions, setRecentSuggestions] = useState<SuggestedStructure | null>(null);
  
  // Tag Selection for Step 4
  const [selectedGlobalTags, setSelectedGlobalTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  
  // Search states for dropdowns
  const [catSearch, setCatSearch] = useState('');
  const [skillSearch, setSkillSearch] = useState('');
  
  // Matrix State
  const [matrix, setMatrix] = useState<MatrixRow[]>([]);
  const [selectedModel, setSelectedModel] = useState(AVAILABLE_MODELS[0].id);

  // Generated Result
  const [generatedQuestions, setGeneratedQuestions] = useState<(Partial<Question> & { skillId?: string; explanation?: string })[]>([]);

  const resetForm = () => {
    setStep(1);
    setFile(null);
    setDescription('');
    setMergedCategories([]);
    setMergedSkills([]);
    setSelectedGlobalTags([]);
    setTagInput('');
    setMatrix([]);
    setGeneratedQuestions([]);
    setError(null);
  };

  useEffect(() => {
    if (isOpen) resetForm();
  }, [isOpen]);

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const base64 = (reader.result as string).split(',')[1];
        resolve(base64);
      };
      reader.onerror = error => reject(error);
    });
  };

  const handleInitialAnalysis = async () => {
    if (!file) {
      setError(t('smartImport.errNoFile', 'Please select a document to start.'));
      return;
    }

    setIsAnalyzing(true);
    setError(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const base64 = await fileToBase64(file);
      const mimeType = file.type;

      let prompt = await getCustomPrompt('smart_data_generator_analyze', activeClientId);
      prompt = prompt.replace(/\{\{description\}\}/g, description);

      const result = await ai.models.generateContent({
        model: selectedModel,
        contents: {
          parts: [
            { inlineData: { data: base64, mimeType } },
            { text: prompt }
          ]
        },
        config: {
          responseMimeType: 'application/json'
        }
      });
      
      const responseText = result.text || '{"categories":[],"skills":[]}';
      let cleanedJson = responseText;
      const objectMatch = cleanedJson.match(/\{[\s\S]*\}/);
      if (objectMatch) {
         cleanedJson = objectMatch[0];
      } else {
        if (cleanedJson.includes('```json')) {
          cleanedJson = cleanedJson.replace(/```json\n?/, '').replace(/\n?```/, '');
        } else if (cleanedJson.includes('```')) {
          cleanedJson = cleanedJson.replace(/```\n?/, '').replace(/\n?```/, '');
        }
      }

      const parsed: SuggestedStructure = JSON.parse(cleanedJson);
      setRecentSuggestions(parsed);
      
      // Merge Categories - Prioritize AI RECOGNIZED ones (even if existing)
      const recognizedCats: MergedItem[] = [];
      const processedExistingIds = new Set<string>();

      parsed.categories.forEach(suggested => {
        const existing = categories.find(c => c.name.toLowerCase() === suggested.name.toLowerCase());
        if (existing) {
          recognizedCats.push({ id: existing.id, name: existing.name, description: existing.description || '', isNew: false, type: 'category' });
          processedExistingIds.add(existing.id);
        } else {
          recognizedCats.push({ id: `new_${crypto.randomUUID()}`, name: suggested.name, description: suggested.description, isNew: true, type: 'category' });
        }
      });

      const otherCats: MergedItem[] = categories
        .filter(c => !processedExistingIds.has(c.id))
        .map(c => ({ id: c.id, name: c.name, description: c.description || '', isNew: false, type: 'category' as const }));

      const finalMergedCats = [...recognizedCats, ...otherCats];
      setMergedCategories(finalMergedCats);

      // Merge Skills
      const mergedSks: MergedItem[] = [...skills.map(s => ({ id: s.id, name: s.name, description: s.description || '', isNew: false, type: 'skill' as const }))];
      parsed.skills.forEach(suggested => {
        const existing = skills.find(s => s.name.toLowerCase() === suggested.name.toLowerCase());
        if (!existing) {
          mergedSks.push({ id: `new_${crypto.randomUUID()}`, name: suggested.name, description: suggested.description, isNew: true, type: 'skill' });
        }
      });
      setMergedSkills(mergedSks);
      
      // Auto-populate Matrix based on Suggested Skills
      // Use the FIRST AI RECOGNIZED category as default for all rows
      const defaultCategoryId = finalMergedCats[0]?.id || ''; 
      
      const autoMatrix: MatrixRow[] = parsed.skills.map(skillSug => {
        const mergedSkill = mergedSks.find(ms => ms.name.toLowerCase() === skillSug.name.toLowerCase());
        return {
          id: crypto.randomUUID(),
          categoryId: defaultCategoryId,
          skillId: mergedSkill?.id || '',
          levelId: levels[0]?.value || levels[0]?.id || '',
          count: 5
        };
      });
      setMatrix(autoMatrix);
      
      setStep(2);
    } catch (err: any) {
      console.error(err);
      setError(t('smartImport.errAnalysis', 'Error analyzing document: ') + (err.message || String(err)));
    } finally {
      setIsAnalyzing(false);
    }
  };

  const addMatrixRow = () => {
    setMatrix(prev => [...prev, {
      id: crypto.randomUUID(),
      categoryId: '',
      skillId: '',
      levelId: levels[0]?.value || levels[0]?.id || '',
      count: 5
    }]);
  };

  const updateMatrixRow = (id: string, updates: Partial<MatrixRow>) => {
    setMatrix(prev => prev.map(row => row.id === id ? { ...row, ...updates } : row));
  };

  const removeMatrixRow = (id: string) => {
    setMatrix(prev => prev.filter(row => row.id !== id));
  };

  const handleGenerateQuestions = async () => {
    if (matrix.length === 0) {
      setError(t('smartImport.errNoRow', 'Please add at least one row to the Matrix.'));
      return;
    }

    setIsGenerating(true);
    setError(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const base64 = await fileToBase64(file!);
      const mimeType = file!.type;

      // Prepare matrix info for prompt
      const matrixDetail = matrix.map((m, idx) => {
        const cat = mergedCategories.find(c => c.id === m.categoryId)?.name || 'N/A';
        const skill = mergedSkills.find(s => s.id === m.skillId)?.name || 'N/A';
        const level = levels.find(l => l.id === m.levelId || (l.value && l.value === m.levelId))?.name || 'N/A';
        return `Row ${idx + 1}: Create ${m.count} questions. Category: "${cat}" (ID: ${m.categoryId}), Skill: "${skill}" (ID: ${m.skillId}), Level: "${level}" (ID: ${m.levelId})`;
      }).join('\n');

      let customRawPrompt = await getCustomPrompt('smart_data_generator_generate', activeClientId);
      const prompt = customRawPrompt
                      .replace(/\{\{matrixDetail\}\}/g, matrixDetail)
                      .replace(/\{\{description\}\}/g, description);

      const result = await ai.models.generateContent({
        model: selectedModel,
        contents: {
          parts: [
            { inlineData: { data: base64, mimeType } },
            { text: prompt }
          ]
        },
        config: {
          responseMimeType: 'application/json'
        }
      });

      const responseText = result.text || '[]';
      let cleanedJson = responseText;
      const arrayMatch = cleanedJson.match(/\[[\s\S]*\]/);
      const objectMatch = cleanedJson.match(/\{[\s\S]*\}/);
      if (arrayMatch && (!objectMatch || arrayMatch[0].length >= objectMatch[0].length)) {
           cleanedJson = arrayMatch[0];
      } else if (objectMatch) {
           cleanedJson = objectMatch[0];
      } else {
        if (cleanedJson.includes('```json')) {
          cleanedJson = cleanedJson.replace(/```json\n?/, '').replace(/\n?```/, '');
        } else if (cleanedJson.includes('```')) {
          cleanedJson = cleanedJson.replace(/```\n?/, '').replace(/\n?```/, '');
        }
      }

      let parsed: any;
      try {
         parsed = JSON.parse(cleanedJson);
      } catch (e) {
         console.warn("Standard JSON parse failed, attempting regex object extraction...");
         try {
            const objRegex = /\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g;
            const matches = cleanedJson.match(objRegex);
            if (matches) {
               const recovered = matches.map(m => {
                  try { return JSON.parse(m); } catch { return null; }
               }).filter(Boolean);
               if (recovered.length > 0) {
                  parsed = recovered;
               }
            }
            if (!parsed || parsed.length === 0) {
               let fixed = cleanedJson.trim();
               if (!fixed.endsWith(']')) {
                   const lastCompleteObj = fixed.lastIndexOf('}');
                   if (lastCompleteObj > -1) {
                       fixed = fixed.substring(0, lastCompleteObj + 1) + ']';
                   } else {
                       fixed += ']';
                   }
               }
               parsed = JSON.parse(fixed);
            }
         } catch(e2) {
           console.error("JSON parse error:", cleanedJson);
           parsed = [];
         }
      }

      const questions: any[] = Array.isArray(parsed) ? parsed : (parsed?.questions ? parsed.questions : (parsed?.data ? parsed.data : []));
      
      const mappedQuestions = questions.map(q => {
        const mappedOptions = (q.options || []).map((o: any, idx: number, arr: any[]) => {
            const isLast = idx === arr.length - 1;
            const txt = (o.text || '').toLowerCase();
            const isAllAbove = txt.includes('tất cả') && (txt.includes('phương án') || txt.includes('đáp án') || txt.includes('đều') || txt.includes('trên'));
            return {
                ...o,
                isPinned: o.isPinned || (isLast && isAllAbove)
            };
        });

        return {
          ...q,
          content: { text: q.text || q.content?.text || '', imageUrl: '' },
          options: mappedOptions,
          correctAnswer: q.correctAnswer || q.correctAnswerStr || '',
          explanation: q.explanation || '',
          hints: Array.isArray(q.hints) ? q.hints : (q.hint ? [q.hint] : []),
          status: 'draft' as const,
          randomizeOptions: true,
          createdAt: new Date()
        };
      });

      setGeneratedQuestions(mappedQuestions);
      setStep(4);
    } catch (err: any) {
      console.error(err);
      setError(t('smartImport.errGenerate', 'Error generating questions: ') + (err.message || String(err)));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveAll = async () => {
    if (generatedQuestions.length === 0) return;
    
    try {
      setIsGenerating(true); 
      const batch = writeBatch(db);
      
      // Step A: Handle New Tags first
      const allTagsToSave = [...selectedGlobalTags];
      if (tagInput.trim()) {
        const extraTags = tagInput.split(/[,\s]+/).map(t => t.trim()).filter(t => t && !allTagsToSave.includes(t));
        allTagsToSave.push(...extraTags);
      }

      const finalTagIds: string[] = [];
      for (const tagName of allTagsToSave) {
        const existingTag = tags.find(t => t.name && t.name.toLowerCase() === tagName.toLowerCase());
        if (existingTag) {
          finalTagIds.push(existingTag.id);
        } else {
          const docRef = doc(collection(db, 'tags'));
          const tagData: any = {
            name: tagName.substring(0, 100),
            createdBy: auth.currentUser?.email || 'system',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          };
          if (activeClientId) tagData.clientId = activeClientId;
          batch.set(docRef, tagData);
          finalTagIds.push(docRef.id);
        }
      }

      // Step B: Handle New Categories and Skills
      const categoryMap = new Map<string, string>(); 
      const skillMap = new Map<string, string>(); 

      const usedCategories = new Set(generatedQuestions.map(q => q.categoryId).filter(id => typeof id === 'string' && id.startsWith('new_')));
      const usedSkills = new Set(generatedQuestions.map(q => q.skillId).filter(id => typeof id === 'string' && id.startsWith('new_')));

      for (const tempId of usedCategories) {
        const item = mergedCategories.find(c => c.id === tempId);
        if (item) {
          const docRef = doc(collection(db, 'categories'));
          const catData: any = {
            name: item.name || 'Unnamed Category',
            description: (item.description || '').substring(0, 500),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          };
          if (activeClientId) catData.clientId = activeClientId;
          batch.set(docRef, catData);
          categoryMap.set(tempId as string, docRef.id);
        }
      }

      for (const tempId of usedSkills) {
        const item = mergedSkills.find(s => s.id === tempId);
        if (item) {
          const docRef = doc(collection(db, 'skills'));
          const skillData: any = {
            name: item.name || 'Unnamed Skill',
            description: (item.description || '').substring(0, 500),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          };
          if (activeClientId) skillData.clientId = activeClientId;
          batch.set(docRef, skillData);
          skillMap.set(tempId as string, docRef.id);
        }
      }

      // Deep Sanitize undefined fields for Firestore
      const removeUndefined = (obj: any): any => {
        if (Array.isArray(obj)) {
          return obj.map(removeUndefined);
        } else if (obj !== null && typeof obj === 'object') {
          // Keep serverTimestamp objects intact
          if (obj._methodName === 'FieldValue.serverTimestamp' || (obj.isEqual && typeof obj.isEqual === 'function')) {
            return obj;
          }
          const newObj: any = {};
          Object.keys(obj).forEach(k => {
            if (obj[k] !== undefined) {
              newObj[k] = removeUndefined(obj[k]);
            }
          });
          return newObj;
        }
        return obj;
      };

      // Step C: Save Questions with real IDs and Tags
      generatedQuestions.forEach(q => {
        const finalCategoryId = (typeof q.categoryId === 'string' && q.categoryId.startsWith('new_')) ? categoryMap.get(q.categoryId) : q.categoryId;
        const finalSkillId = (typeof q.skillId === 'string' && q.skillId.startsWith('new_')) ? skillMap.get(q.skillId) : q.skillId;
        
        const { skillId, ...cleanQuestion } = q; 
        const docRef = doc(collection(db, 'questions'));

        // Helper: Convert "A", "B", "C" to 0, 1, 2...
        const convertToIdx = (val: any) => {
          if (typeof val === 'string' && /^[A-Z]$/.test(val)) return val.charCodeAt(0) - 65;
          if (typeof val === 'string' && /^\d+$/.test(val)) return parseInt(val);
          return val;
        };

        const finalCorrectAnswer = Array.isArray(cleanQuestion.correctAnswer)
          ? cleanQuestion.correctAnswer.map(convertToIdx)
          : convertToIdx(cleanQuestion.correctAnswer);
        
        const rawQuestionData: any = {
          ...cleanQuestion,
          type: cleanQuestion.type || 'SINGLE_CHOICE',
          content: cleanQuestion.content || { text: (cleanQuestion as any).text || '', imageUrl: '' },
          options: cleanQuestion.options || [],
          correctAnswer: finalCorrectAnswer !== undefined ? finalCorrectAnswer : '',
          categoryId: finalCategoryId || null,
          skills: finalSkillId ? [finalSkillId] : [],
          tags: Array.from(new Set([...finalTagIds, ...(Array.isArray(cleanQuestion.tags) ? cleanQuestion.tags : [])])),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          status: 'published',
          points: q.points || 1,
          timeLimit: q.timeLimit || null,
          maxAttempts: q.maxAttempts || null,
          randomizeOptions: q.randomizeOptions !== undefined ? q.randomizeOptions : true
        };

        if (activeClientId) {
          rawQuestionData.clientId = activeClientId;
        }

        const questionData = removeUndefined(rawQuestionData);
        batch.set(docRef, questionData);
      });

      await batch.commit();
      fetchData();
      onClose();
    } catch (err: any) {
      console.error('Save All Error:', err);
      setError(t('smartImport.errSave', 'Error while saving data to system: ') + (err.message || String(err)));
    } finally {
      setIsGenerating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-0">
      <motion.div 
        initial={{ opacity: 0 }} 
        animate={{ opacity: 1 }} 
        exit={{ opacity: 0 }} 
        onClick={onClose} 
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" 
      />
      
      <motion.div
        initial={{ opacity: 0, y: 0, scale: 1 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 0, scale: 1 }}
        className="relative w-full h-full bg-white shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between py-4 px-6 border-b border-slate-100 bg-white sticky top-0 z-10 shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center">
              <Wand2 className="w-5 h-5 text-indigo-600" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Smart Data Generator</h3>
              <p className="text-xs text-slate-500">AI-Powered Content Creation</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-xl transition-colors">
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        {/* Steps Progress */}
        <div className="px-6 py-2 bg-slate-50/50 border-b border-slate-100 shrink-0">
          <div className="flex items-center justify-between max-w-xl mx-auto">
            <StepIndicator step={1} currentStep={step} label={t('smartImport.stepAnalyze', 'Analyze')} />
            <div className="w-12 h-px bg-slate-200" />
            <StepIndicator step={2} currentStep={step} label={t('smartImport.stepMatrix', 'Matrix')} />
            <div className="w-12 h-px bg-slate-200" />
            <StepIndicator step={3} currentStep={step} label={t('smartImport.stepGenerateData', 'Generate')} />
            <div className="w-12 h-px bg-slate-200" />
            <StepIndicator step={4} currentStep={step} label={t('smartImport.stepSave', 'Save')} />
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8">
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-700 animate-in fade-in slide-in-from-top-2">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <p className="text-sm font-medium">{error}</p>
            </div>
          )}

          {step === 1 && (
            <div className="max-w-2xl mx-auto space-y-8 py-4">
              <div className="text-center space-y-2">
                <h4 className="text-2xl font-bold text-slate-900">{t('smartImport.startWithDoc', 'Start with your document')}</h4>
                <p className="text-slate-500 text-lg">{t('smartImport.uploadDocDesc', 'Upload a lecture file or describe the content you want to generate questions from.')}</p>
              </div>

              <div className="space-y-6">
                {/* File Upload Area */}
                <div 
                  className={`relative border-2 border-dashed rounded-3xl p-10 transition-all text-center ${file ? 'border-indigo-400 bg-indigo-50/30' : 'border-slate-200 hover:border-indigo-300 bg-slate-50'}`}
                >
                  <input 
                    type="file" 
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    accept=".pdf,image/*,text/plain"
                  />
                  {file ? (
                    <div className="flex flex-col items-center gap-4">
                      <div className="w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center text-indigo-600">
                        <FileText className="w-8 h-8" />
                      </div>
                      <div className="space-y-1">
                        <p className="font-bold text-slate-900">{file.name}</p>
                        <p className="text-sm text-slate-500">{(file.size / 1024).toFixed(1)} KB</p>
                      </div>
                      <button onClick={(e) => { e.stopPropagation(); setFile(null); }} className="text-xs font-bold text-red-500 underline underline-offset-4">{t('smartImport.clearAndReselect', 'Clear and reselect')}</button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-4">
                      <div className="w-16 h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center text-slate-400">
                        <UploadCloud className="w-8 h-8" />
                      </div>
                      <div className="space-y-1">
                        <p className="font-bold text-slate-900">{t('smartImport.clickOrDrag', 'Click or drag file here')}</p>
                        <p className="text-sm text-slate-500">{t('smartImport.supportFormat', 'Supports PDF, Image (JPG, PNG), TXT')}</p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 ml-1">{t('smartImport.descOptional', 'Description (Optional)')}</label>
                  <textarea 
                    value={description || ''}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t('smartImport.descPlaceholder', 'e.g. Grade 12 Calculus material...')}
                    className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-slate-900 h-32 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all"
                  />
                </div>

                {/* Model Selection in Step 1 for setup */}
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 ml-1">{t('smartImport.selectAiModel', 'Select AI Model')}</label>
                  <Select value={selectedModel} onValueChange={setSelectedModel}>
                    <SelectTrigger className="w-full p-4 h-14 bg-slate-50 border-slate-200 rounded-2xl">
                    <div className="flex items-center gap-2">
                      <Settings2 className="w-4 h-4 text-indigo-500" />
                      <SelectValue />
                    </div>
                    </SelectTrigger>
                    <SelectContent>
                      {AVAILABLE_MODELS.map(m => (
                        <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-8 animate-in fade-in slide-in-from-right-4">
              <div className="flex flex-col md:flex-row gap-8">
                {/* Suggestions Sidebar */}
                <div className="w-full md:w-80 shrink-0 space-y-6">
                  <div className="p-6 bg-indigo-50/50 rounded-3xl border border-indigo-100/50">
                    <h5 className="font-bold text-indigo-900 flex items-center gap-2 mb-4">
                      <Sparkles className="w-4 h-4" /> {t('smartImport.aiRecognized', 'AI Recognized')}
                    </h5>
                    
                    <div className="space-y-6">
                      <div>
                        <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-3">Categories</p>
                        <div className="space-y-2">
                          {recentSuggestions?.categories.map((c, i) => {
                            const isNew = !categories.find(exist => exist.name.toLowerCase() === c.name.toLowerCase());
                            return (
                              <div key={i} className="p-3 bg-white rounded-xl border border-indigo-100 shadow-sm text-sm">
                                <div className="flex items-center justify-between mb-1">
                                  <p className="font-bold text-slate-800">{c.name}</p>
                                  {isNew ? (
                                    <span className="text-[8px] bg-indigo-600 text-white px-1.5 py-0.5 rounded-full font-black uppercase">New</span>
                                  ) : (
                                    <span className="text-[8px] bg-slate-100 text-slate-400 px-1.5 py-0.5 rounded-full font-black uppercase">{t('smartImport.mapped', 'Mapped')}</span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-500 line-clamp-1">{c.description}</p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      
                      <div>
                        <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-3">Skills</p>
                        <div className="space-y-2">
                          {recentSuggestions?.skills.map((s, i) => {
                            const isNew = !skills.find(exist => exist.name.toLowerCase() === s.name.toLowerCase());
                            return (
                              <div key={i} className="p-3 bg-white rounded-xl border border-indigo-100 shadow-sm text-sm">
                                <div className="flex items-center justify-between mb-1">
                                  <p className="font-bold text-slate-800">{s.name}</p>
                                  {isNew ? (
                                    <span className="text-[8px] bg-indigo-600 text-white px-1.5 py-0.5 rounded-full font-black uppercase">New</span>
                                  ) : (
                                    <span className="text-[8px] bg-slate-100 text-slate-400 px-1.5 py-0.5 rounded-full font-black uppercase">{t('smartImport.mapped', 'Mapped')}</span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-500 line-clamp-1">{s.description}</p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Matrix Builder */}
                <div className="flex-1 space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xl font-bold text-slate-900">{t('smartImport.questionMatrixSetup', 'Question Matrix Setup')}</h4>
                      <p className="text-sm text-slate-500">{t('smartImport.questionMatrixSetupDesc', 'Define the number of questions you want to create.')}</p>
                    </div>
                    <button 
                      onClick={addMatrixRow}
                      className="px-4 py-2 bg-indigo-600 text-white text-sm font-bold rounded-xl hover:bg-indigo-700 transition-all flex items-center gap-2"
                    >
                      <Plus className="w-4 h-4" /> {t('smartImport.addRow', 'Add row')}
                    </button>
                  </div>

                  <div className="border border-slate-200 rounded-3xl overflow-hidden bg-slate-50/30">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 border-b border-slate-200">
                          <th className="p-4 font-bold">{t('category.categories', 'Category')}</th>
                          <th className="p-4 font-bold">{t('skill.skills', 'Skill')}</th>
                          <th className="p-4 font-bold">{t('level.level', 'Level')}</th>
                          <th className="p-4 font-bold w-24">{t('smartImport.count', 'Count')}</th>
                          <th className="p-4 font-bold w-12"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {matrix.map((row) => (
                          <tr key={row.id}>
                            <td className="p-4">
                              <Select value={row.categoryId} onValueChange={(val) => updateMatrixRow(row.id, { categoryId: val })}>
                                <SelectTrigger className="w-full bg-slate-50/50 border-slate-100 rounded-xl h-10">
                                  <SelectValue placeholder="Chọn Category" />
                                </SelectTrigger>
                                <SelectContent className="max-h-[300px] overflow-hidden flex flex-col">
                                  <div className="p-2 border-b border-slate-50">
                                    <input 
                                      className="w-full p-2 bg-slate-50 rounded-lg text-xs outline-none focus:ring-2 focus:ring-indigo-500/20"
                                      placeholder="Tìm category..."
                                      value={catSearch || ''}
                                      onChange={(e) => setCatSearch(e.target.value || '')}
                                      onClick={(e) => e.stopPropagation()}
                                    />
                                  </div>
                                  <div className="overflow-y-auto flex-1">
                                    {mergedCategories
                                      .filter(c => c.name.toLowerCase().includes(catSearch.toLowerCase()))
                                      .map(c => (
                                        <SelectItem key={c.id} value={c.id}>
                                          <div className="flex items-center gap-2">
                                            {c.name}
                                            {c.isNew && <span className="text-[8px] bg-indigo-50 text-indigo-600 px-1 py-0.5 rounded-full font-bold">NEW</span>}
                                          </div>
                                        </SelectItem>
                                      ))
                                    }
                                  </div>
                                </SelectContent>
                              </Select>
                            </td>
                            <td className="p-4">
                              <Select value={row.skillId} onValueChange={(val) => updateMatrixRow(row.id, { skillId: val })}>
                                <SelectTrigger className="w-full bg-slate-50/50 border-slate-100 rounded-xl h-10">
                                  <SelectValue placeholder="Chọn Skill" />
                                </SelectTrigger>
                                <SelectContent className="max-h-[300px] overflow-hidden flex flex-col">
                                  <div className="p-2 border-b border-slate-50">
                                    <input 
                                      className="w-full p-2 bg-slate-50 rounded-lg text-xs outline-none focus:ring-2 focus:ring-indigo-500/20"
                                      placeholder="Tìm skill..."
                                      value={skillSearch || ''}
                                      onChange={(e) => setSkillSearch(e.target.value || '')}
                                      onClick={(e) => e.stopPropagation()}
                                    />
                                  </div>
                                  <div className="overflow-y-auto flex-1">
                                    {mergedSkills
                                      .filter(s => s.name.toLowerCase().includes(skillSearch.toLowerCase()))
                                      .map(s => (
                                        <SelectItem key={s.id} value={s.id}>
                                          <div className="flex items-center gap-2">
                                            {s.name}
                                            {s.isNew && <span className="text-[8px] bg-indigo-50 text-indigo-600 px-1 py-0.5 rounded-full font-bold">NEW</span>}
                                          </div>
                                        </SelectItem>
                                      ))
                                    }
                                  </div>
                                </SelectContent>
                              </Select>
                            </td>
                            <td className="p-4">
                              <Select value={row.levelId} onValueChange={(val) => updateMatrixRow(row.id, { levelId: val })}>
                                <SelectTrigger className="w-full bg-slate-50/50 border-slate-100 rounded-xl h-10">
                                  <SelectValue placeholder="Select Level" />
                                </SelectTrigger>
                                <SelectContent>
                                  {levels.map(l => <SelectItem key={l.id} value={l.value || l.id}>{l.name}</SelectItem>)}
                                </SelectContent>
                              </Select>
                            </td>
                            <td className="p-4">
                              <input 
                                type="number" 
                                min="0"
                                value={row.count}
                                onChange={(e) => updateMatrixRow(row.id, { count: Math.max(0, parseInt(e.target.value) || 0) })}
                                className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/10 transition-all font-bold"
                              />
                            </td>
                            <td className="p-4">
                              <button onClick={() => removeMatrixRow(row.id)} className="p-2 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-lg transition-colors">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                        {matrix.length === 0 && (
                          <tr>
                            <td colSpan={5} className="p-12 text-center text-slate-400 italic">
                              {t('smartImport.noMatrixReq', 'No matrix rules yet. Press "Add row" to start.')}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 pb-16">
              {/* Success Banner & Global Tags - Compact Layout */}
              <div className="bg-emerald-50 border border-emerald-100 p-5 rounded-2xl flex flex-col md:flex-row items-center gap-6">
                <div className="flex items-center gap-4 shrink-0">
                  <div className="w-12 h-12 bg-emerald-500 rounded-xl flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
                    <Check className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-lg font-bold text-emerald-900">{t('smartImport.completeGenerated', 'Done! {{count}} questions.', { count: generatedQuestions.length })}</h4>
                    <p className="text-xs text-emerald-700 opacity-70">{t('smartImport.classifiedByMatrix', 'Classified by Matrix from the document.')}</p>
                  </div>
                </div>

                <div className="flex-1 w-full flex flex-col gap-2">
                  <div className="flex items-center gap-2 mb-1">
                    <Layers className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">{t('smartImport.assignGlobalTags', 'Assign Global Tags')}</span>
                  </div>
                  
                  <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                    <div className="relative flex-1 w-full">
                      <input 
                        value={tagInput || ''}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && tagInput.trim()) {
                            if (!selectedGlobalTags.includes(tagInput.trim())) {
                              setSelectedGlobalTags(prev => [...prev, tagInput.trim()]);
                            }
                            setTagInput('');
                          }
                        }}
                        placeholder={t('smartImport.typeGlobalTag', 'Type global tag (Enter)...')}
                        className="w-full h-10 px-4 bg-white/70 border border-emerald-200 rounded-xl text-sm outline-none focus:ring-4 focus:ring-emerald-500/10 placeholder:text-slate-400"
                      />
                      {tagInput && (
                         <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-100 shadow-xl rounded-xl z-20 max-h-40 overflow-y-auto">
                           {tags.filter(t => t.name.toLowerCase().includes(tagInput.toLowerCase())).map(t => (
                             <button 
                               key={t.id}
                               onClick={() => {
                                 if (!selectedGlobalTags.includes(t.name)) {
                                   setSelectedGlobalTags(prev => [...prev, t.name]);
                                 }
                                 setTagInput('');
                               }}
                               className="w-full p-2.5 text-left hover:bg-slate-50 text-xs font-medium"
                             >
                               {t.name}
                             </button>
                           ))}
                         </div>
                      )}
                    </div>
                    
                    <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                      {selectedGlobalTags.map(tag => (
                        <Badge key={tag} className="bg-white text-emerald-700 border-emerald-200 px-2 py-1 flex items-center gap-1.5 shadow-sm">
                          {tag}
                          <X className="w-2.5 h-2.5 cursor-pointer" onClick={() => setSelectedGlobalTags(prev => prev.filter(t => t !== tag))} />
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {generatedQuestions.map((q, i) => (
                  <div key={i} className="p-6 bg-white border border-slate-100 rounded-3xl shadow-sm space-y-5 hover:shadow-xl hover:border-indigo-100 transition-all group">
                    <div className="flex items-start justify-between">
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 flex items-center justify-center bg-slate-100 text-slate-500 rounded-lg text-[10px] font-black group-hover:bg-indigo-600 group-hover:text-white transition-colors">#{i + 1}</span>
                          <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded text-[9px] font-black uppercase shadow-none border-none">
                            {levels.find(l => l.id === q.levelId || (l.value && l.value === q.levelId))?.name || 'Level'}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <span className="px-2 py-0.5 bg-slate-50 text-slate-500 border border-slate-100 rounded text-[9px] font-semibold">
                            <span className="opacity-50 font-normal">Cat:</span> {mergedCategories.find(c => c.id === q.categoryId)?.name || 'N/A'}
                          </span>
                          <span className="px-2 py-0.5 bg-slate-50 text-slate-500 border border-slate-100 rounded text-[9px] font-semibold">
                            <span className="opacity-50 font-normal">Skill:</span> {mergedSkills.find(s => s.id === q.skillId)?.name || 'N/A'}
                          </span>
                          {selectedGlobalTags.map(tag => (
                            <span key={tag} className="px-2 py-0.5 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded text-[9px] font-bold">
                              #{tag}
                            </span>
                          ))}
                          {tagInput.trim() && !selectedGlobalTags.includes(tagInput.trim()) && (
                            <span className="px-2 py-0.5 bg-amber-50 text-amber-600 border border-amber-100 rounded text-[9px] font-bold italic animate-pulse">
                              {t('smartImport.pendingTag', 'Pending: #')}{tagInput.trim()}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    
                    <p className="font-bold text-slate-800 leading-relaxed text-sm">{q.content?.text}</p>
                    
                    <div className="grid grid-cols-1 gap-2">
                      {(q as any).options?.map((opt: any) => {
                        const isCorrect = Array.isArray(q.correctAnswer) 
                          ? q.correctAnswer.includes(opt.id)
                          : q.correctAnswer === opt.id;
                        
                        return (
                          <div key={opt.id} className={`p-3 rounded-xl text-xs border transition-all ${isCorrect ? 'bg-emerald-50 border-emerald-200 text-emerald-700 font-bold' : 'bg-slate-50 border-transparent text-slate-500 group-hover:bg-white group-hover:border-slate-100'}`}>
                            <span className="mr-2 opacity-50">{opt.id}.</span> {opt.text}
                          </div>
                        );
                      })}
                    </div>

                    <div className="space-y-4">
                      <div className="space-y-2">
                        <p className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1.5">
                          <BrainCircuit className="w-3 h-3" /> Theoretical Explanation
                        </p>
                        <p className="text-xs text-slate-500 leading-relaxed italic">{q.explanation || 'No explanation available.'}</p>
                      </div>

                      {q.hints && q.hints.length > 0 && (
                        <div className="space-y-2 pt-2 border-t border-slate-50">
                          <p className="text-[10px] text-indigo-400 font-bold uppercase flex items-center gap-1.5">
                            <Sparkles className="w-3 h-3" /> Hints
                          </p>
                          <div className="space-y-1.5">
                            {q.hints.map((hint: string, hIdx: number) => (
                              <div key={hIdx} className="flex gap-2 text-xs text-slate-500">
                                <span className="text-indigo-400 shrink-0 font-bold">{hIdx + 1}.</span>
                                <span>{hint}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="py-3 px-6 border-t border-slate-100 bg-slate-50 sticky bottom-0 z-10 shrink-0">
          <div className="flex items-center justify-between max-w-5xl mx-auto">
            {step > 1 && step < 4 && (
              <button 
                onClick={() => setStep(prev => (prev - 1) as any)}
                className="px-5 py-2.5 bg-white text-slate-600 font-bold rounded-xl border border-slate-200 hover:bg-white transition-all flex items-center gap-2 text-sm"
              >
                <ChevronLeft className="w-4 h-4" /> Back
              </button>
            )}
            
            <div className="ml-auto flex items-center gap-4">
              {step === 1 && (
                <button 
                  onClick={handleInitialAnalysis}
                  disabled={!file || isAnalyzing}
                  className="px-7 py-2.5 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-500/20 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed min-w-[180px] justify-center text-sm"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      Next <ChevronRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              )}

              {step === 2 && (
                <button 
                  onClick={handleGenerateQuestions}
                  disabled={isGenerating || matrix.length === 0}
                  className="px-7 py-2.5 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-500/20 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed min-w-[180px] justify-center text-sm"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {t('smartImport.generatingData', 'Generating Data...')}
                    </>
                  ) : (
                    <>
                      {t('smartImport.generateQuestions', 'Generate Data')} <Sparkles className="w-4 h-4" />
                    </>
                  )}
                </button>
              )}

              {step === 4 && (
                <div className="flex gap-3">
                   <button 
                    onClick={() => setStep(2)}
                    className="px-5 py-2.5 bg-white text-slate-600 font-bold rounded-xl border border-slate-200 hover:bg-white transition-all flex items-center gap-2 text-sm"
                  >
                    Redo Matrix
                  </button>
                  <button 
                    onClick={handleSaveAll}
                    disabled={isGenerating || generatedQuestions.length === 0}
                    className="px-7 py-2.5 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2 min-w-[180px] justify-center text-sm disabled:opacity-50"
                  >
                    {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    {isGenerating ? t('smartImport.saving', 'Saving...') : t('smartImport.saveToDb', 'Save to System')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

const StepIndicator = ({ step, currentStep, label }: { step: number; currentStep: number; label: string }) => {
  const isDone = currentStep > step;
  const isActive = currentStep === step;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div 
        className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold transition-all border-2 ${
          isDone ? 'bg-indigo-600 border-indigo-600 text-white' : 
          isActive ? 'bg-white border-indigo-600 text-indigo-600 ring-4 ring-indigo-500/10' : 
          'bg-white border-slate-200 text-slate-400'
        }`}
      >
        {isDone ? <Check className="w-3.5 h-3.5" /> : step}
      </div>
      <span className={`text-[9px] font-bold uppercase tracking-widest ${isActive ? 'text-indigo-600' : 'text-slate-400'}`}>
        {label}
      </span>
    </div>
  );
};
