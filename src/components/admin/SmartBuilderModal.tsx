import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { X, Wand2, UploadCloud, FileText, Check, CheckCircle, AlertCircle, Loader2, Plus, Trash2, BrainCircuit, Layers, ChevronRight, ChevronLeft, Save, Sparkles, Filter, Database, CheckSquare, Square, FileStack, LayoutTemplate, Workflow, Settings2, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, addDoc, serverTimestamp, writeBatch, doc } from 'firebase/firestore';
import { db, auth } from '../../lib/firebase';
import { QuestionCategory, QuestionSkill, QuestionLevel, Question, QuestionTag } from '../../types';
import { GoogleGenAI } from "@google/genai";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { useAuth } from '../../contexts/AuthContext';
import ReactMarkdown from 'react-markdown';
import toast from 'react-hot-toast';
import { getCustomPrompt } from '../../lib/prompts';

interface SmartBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: QuestionCategory[];
  skills: QuestionSkill[];
  levels: QuestionLevel[];
  tags: QuestionTag[];
  fetchData: (showLoading?: boolean) => void;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
}

const AVAILABLE_MODELS = [
  { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash (Advanced)' },
  { id: 'gemini-3-pro-preview', name: 'Gemini 3 Pro (Ultimate)' },
];

export const SmartBuilderModal: React.FC<SmartBuilderModalProps> = ({
  isOpen,
  onClose,
  categories,
  skills,
  levels,
  tags,
  fetchData,
  showConfirm
}) => {
  const { t } = useTranslation();
  const { activeClientId } = useAuth();
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [description, setDescription] = useState('');
  const [selectedModel, setSelectedModel] = useState(AVAILABLE_MODELS[0].id);
  
  // Status states
  const [isProcessing, setIsProcessing] = useState(false);
  
  // Data extraction states
  const [extractedCategories, setExtractedCategories] = useState<{name: string, description: string, selected: boolean}[]>([]);
  const [extractedSkills, setExtractedSkills] = useState<{name: string, description: string, categoryName: string, selected: boolean}[]>([]);
  
  // Matrix and questions
  const [matrix, setMatrix] = useState<{id: string, skillName: string, categoryName: string, levelId: string, count: number}[]>([]);
  const [generatedQuestions, setGeneratedQuestions] = useState<any[]>([]);

  const [generationProgress, setGenerationProgress] = useState<{
    isOpen: boolean;
    current: number;
    total: number;
    currentCategory: string;
    currentSkill: string;
  }>({ isOpen: false, current: 0, total: 0, currentCategory: '', currentSkill: '' });

  const [isAutoProgress, setIsAutoProgress] = useState(false);
  const [autoMinMax, setAutoMinMax] = useState<[number, number]>([3, 5]);
  const [autoFlowOutput, setAutoFlowOutput] = useState<{
    isOpen: boolean;
    status: 'none' | 'confirm' | 'running' | 'done';
    logs: string[];
  }>({ isOpen: false, status: 'none', logs: [] });

  const addLog = (msg: string) => {
    setAutoFlowOutput(prev => ({ ...prev, logs: [...prev.logs, msg] }));
  };

  const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setFile(e.dataTransfer.files[0]);
    }
  };

  const resetForm = () => {
    setStep(1);
    setFile(null);
    setDescription('');
    setExtractedCategories([]);
    setExtractedSkills([]);
    setMatrix([]);
    setGeneratedQuestions([]);
    setIsAutoProgress(false);
  };

  useEffect(() => {
    if (isOpen) resetForm();
  }, [isOpen]);

  useEffect(() => {
    const el = document.getElementById('autoflow-logger');
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [autoFlowOutput.logs]);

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

  // ----- GEMINI EXECUTIONS -----
  const analyzeCategories = async () => {
    if (!file) { toast.error(t('smartBuilder.errNoFile', 'Please select a document.')); return; }
    setIsProcessing(true); 
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const base64 = await fileToBase64(file);

      let prompt = await getCustomPrompt('smart_builder_extract_categories', activeClientId);
      prompt = prompt.replace(/\{\{description\}\}/g, description);

      const result = await ai.models.generateContent({
        model: selectedModel,
        contents: [{ parts: [{ inlineData: { data: base64, mimeType: file.type } }, { text: prompt }] }],
        config: { responseMimeType: 'application/json' }
      });
      
      let responseText = result.text || '{"categories":[]}';
      if (responseText.includes('```json')) {
        responseText = responseText.replace(/```json\n?/, '').replace(/\n?```/g, '');
      } else if (responseText.includes('```')) {
        responseText = responseText.replace(/```\n?/, '').replace(/\n?```/g, '');
      }
      
      const parsed = JSON.parse(responseText);
      setExtractedCategories(parsed.categories.map((c: any) => ({ ...c, selected: true })));
      setStep(2);
    } catch (err: any) {
      toast.error(err.message || String(err));
    } finally {
      setIsProcessing(false);
    }
  };

  const startAutoFlowConfirm = () => {
    const selectedCats = extractedCategories.filter(c => c.selected);
    if (selectedCats.length === 0) { toast.error(t('smartBuilder.errNoCategory', 'Please select at least 1 Category.')); return; }
    setAutoFlowOutput({ isOpen: true, status: 'confirm', logs: [] });
  };

  const analyzeSkills = async (auto = false) => {
    const selectedCats = extractedCategories.filter(c => c.selected);
    if (selectedCats.length === 0) { toast.error(t('smartBuilder.errNoCategory', 'Please select at least 1 Category.')); return; }
    
    if (auto) {
      setIsAutoProgress(true);
      setAutoFlowOutput(prev => ({ ...prev, status: 'running', logs: [t('smartBuilder.autoStart', 'Starting auto-flow process...')] }));
      addLog(t('smartBuilder.foundCategories', 'Found {{count}} categories. ', { count: selectedCats.length }));
    } else {
      setIsProcessing(true);
    }
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const base64 = await fileToBase64(file!);
      if (auto) {
        addLog(t('smartBuilder.extractingSkills', 'Extracting skills using AI for Categories:'));
        selectedCats.forEach(c => addLog(`   - [Category] ${c.name}`));
      }

      let customRawPrompt = await getCustomPrompt('smart_builder_extract_skills', activeClientId);
      const autoSub = auto ? `Evaluate the knowledge volume and complexity of each Skill in the document. From there, propose an appropriate TARGET number of questions for each Skill within the range [${autoMinMax[0]}, ${autoMinMax[1]}].
Response must be a JSON object with structure:
{ "skills": [{ "name": "Skill Name", "description": "Description", "categoryName": "Associated Category Name", "recommendedQuestions": proposed_count }] }`
: `Response must be a JSON object with structure:
{ "skills": [{ "name": "Skill Name", "description": "Description", "categoryName": "Associated Category Name" }] }`;

      const prompt = customRawPrompt
                       .replace(/\{\{categories\}\}/g, selectedCats.map(c => `- ${c.name}`).join('\n'))
                       .replace(/\{\{auto_instructions\}\}/g, autoSub);

      const result = await ai.models.generateContent({
        model: selectedModel,
        contents: [{ parts: [{ inlineData: { data: base64, mimeType: file!.type } }, { text: prompt }] }],
        config: { responseMimeType: 'application/json' }
      });
      
      let responseText = result.text || '{"skills":[]}';
      if (responseText.includes('```json')) {
        responseText = responseText.replace(/```json\n?/, '').replace(/\n?```/g, '');
      } else if (responseText.includes('```')) {
        responseText = responseText.replace(/```\n?/, '').replace(/\n?```/g, '');
      }
      
      const parsed = JSON.parse(responseText);
      const mappedSkills = parsed.skills.map((s: any) => ({ ...s, selected: true }));
      setExtractedSkills(mappedSkills);
      
      if (auto) {
        setStep(3);
        addLog(t('smartBuilder.extractSkillsSuccess', 'Successfully extracted {{count}} skills!', { count: mappedSkills.length }));
        await delay(1500);
        await executeMatrixAuto(mappedSkills);
      } else {
        setStep(3);
      }
    } catch (err: any) {
      toast.error(err.message || String(err));
      setIsAutoProgress(false);
    } finally {
      setIsProcessing(false);
    }
  };

  const executeMatrixAuto = async (skillsToUse: any[]) => {
    addLog(t('smartBuilder.settingMatrix', 'Setting up question generation matrix...'));
    const selectedSks = skillsToUse.filter(s => s.selected);
    if (!selectedSks.length) { toast.error(t('smartBuilder.errNoSkill', 'Error: No skills found.')); setIsAutoProgress(false); setAutoFlowOutput(prev => ({...prev, status: 'done'})); return; }
    
    const medLvl = levels.find(l => String(l.value) === '3' || l.name.includes('★★★'));
    const defaultLevel = medLvl?.id || levels[0]?.id || '';
    
    const newMatrix = selectedSks.map(s => {
      const min = Math.max(1, autoMinMax[0]);
      const max = Math.max(min, autoMinMax[1]);
      let count = typeof s.recommendedQuestions === 'number' ? s.recommendedQuestions : Math.floor(Math.random() * (max - min + 1)) + min;
      count = Math.max(min, Math.min(max, count));
      
      return {
        id: crypto.randomUUID(),
        skillName: s.name,
        categoryName: s.categoryName,
        levelId: defaultLevel,
        count: count
      };
    });
    
    setMatrix(newMatrix);
    setStep(4);
    addLog(t('smartBuilder.matrixSuccess', 'Matrix configuration complete: {{count}} questions ({{skills}} skills).', { count: newMatrix.reduce((sum,m)=>sum+m.count,0), skills: newMatrix.length }));
    
    await delay(1500);
    await generateQuestions(newMatrix, true);
  };

  const initializeMatrix = () => {
    const selectedSks = extractedSkills.filter(s => s.selected);
    if (!selectedSks.length) { toast.error(t('smartBuilder.errNoSkill', 'Please select at least 1 Skill.')); return; }
    
    // Default to a medium/★★★ level if available, otherwise fallback to the first level
    const medLvl = levels.find(l => String(l.value) === '3' || l.name.includes('★★★'));
    const defaultLevel = medLvl?.id || levels[0]?.id || '';
    
    setMatrix(selectedSks.map(s => ({
      id: crypto.randomUUID(),
      skillName: s.name,
      categoryName: s.categoryName,
      levelId: defaultLevel,
      count: 3
    })));
    setStep(4);
  };

  const generateQuestions = async (matrixOverride?: any[], auto = false) => {
    const validMatrix = (matrixOverride || matrix).filter(m => m.count > 0);
    if (!validMatrix.length) { toast.error(t('smartBuilder.errMatrixEmpty', 'Matrix is empty')); setIsAutoProgress(false); return; }
    setIsProcessing(true);
    setGenerationProgress({
      isOpen: true,
      current: 1,
      total: validMatrix.length,
      currentCategory: validMatrix[0]?.categoryName || '',
      currentSkill: validMatrix[0]?.skillName || ''
    });

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const base64 = await fileToBase64(file!);
      let allGeneratedQuestions: any[] = [];
      let rowIdx = 1;

      // Group matrix into chunks of maximum 20 questions total
      const chunks: { matrixItems: typeof validMatrix, totalCount: number }[] = [];
      let currentChunk: typeof validMatrix = [];
      let currentTotal = 0;
      for (const m of validMatrix) {
        if ((currentTotal + m.count > 20 || currentChunk.length >= 6) && currentChunk.length > 0) {
           chunks.push({ matrixItems: currentChunk, totalCount: currentTotal });
           currentChunk = [];
           currentTotal = 0;
        }
        currentChunk.push(m);
        currentTotal += m.count;
      }
      if (currentChunk.length > 0) {
        chunks.push({ matrixItems: currentChunk, totalCount: currentTotal });
      }

      // Process sequentially chunks
      for (const chunk of chunks) {
        if (auto) {
          addLog(t('smartBuilder.generatingQuestionsProgress', '----------\n[Progress {{current}}/{{total}}] Generating {{count}} questions for:', { current: rowIdx, total: chunks.length, count: chunk.totalCount }));
          chunk.matrixItems.forEach(m => {
            const levelName = levels.find(l => l.id === m.levelId)?.name || '';
            addLog(`   • Category: ${m.categoryName}`);
            addLog(t('smartBuilder.skillProgress', '     Skill: {{skill}} ({{count}} questions, Level: {{level}})', { skill: m.skillName, count: m.count, level: levelName }));
          });
        }
        
        setGenerationProgress({
          isOpen: true,
          current: rowIdx,
          total: chunks.length,
          currentCategory: chunk.matrixItems.map(m => m.categoryName).join(', ') || '',
          currentSkill: chunk.matrixItems.map(m => m.skillName).join(', ') || ''
        });
        
        const requirementsTxt = chunk.matrixItems.map((m, idx) => {
           const levelName = levels.find(l => l.id === m.levelId)?.name || '';
           return `Group ${idx + 1} (groupId: "${m.id}"):
- Category: "${m.categoryName}"
- Skill: "${m.skillName}"
- Level: "${levelName}"
- Requirement: Generate exactly ${m.count} questions
- Important: Add field "_groupId": "${m.id}" to questions in this group!`;
        }).join('\n\n');

        let customRawPrompt = await getCustomPrompt('smart_builder_generate_questions', activeClientId);
        const prompt = customRawPrompt
                        .replace(/\{\{totalCount\}\}/g, chunk.totalCount.toString())
                        .replace(/\{\{requirements\}\}/g, requirementsTxt);

        const result = await ai.models.generateContent({
          model: selectedModel,
          contents: [{ parts: [{ inlineData: { data: base64, mimeType: file!.type } }, { text: prompt }] }],
          config: { responseMimeType: 'application/json', maxOutputTokens: 8192 }
        });
        
        const responseText = result.text || '[]';
        let cleanedJson = responseText;
        
        // Find array or object enclosed in [] or {}
        const arrayMatch = cleanedJson.match(/\[[\s\S]*\]/);
        const objectMatch = cleanedJson.match(/\{[\s\S]*\}/);
        
        if (arrayMatch && (!objectMatch || arrayMatch[0].length >= objectMatch[0].length)) {
             cleanedJson = arrayMatch[0];
        } else if (objectMatch) {
             cleanedJson = objectMatch[0];
        } else {
             // Fallback stripping
             if (cleanedJson.includes('```json')) {
               cleanedJson = cleanedJson.replace(/```json\n?/, '').replace(/\n?```/g, '');
             } else if (cleanedJson.includes('```')) {
               cleanedJson = cleanedJson.replace(/```\n?/, '').replace(/\n?```/g, '');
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
        
        try {
           const questionList = Array.isArray(parsed) ? parsed : (parsed?.questions ? parsed.questions : (parsed?.data ? parsed.data : []));
           if (Array.isArray(questionList) && questionList.length > 0) {
              const mappedQuestions = questionList.map((q: any, qIndex: number) => {
                 let groupMatch = chunk.matrixItems.find(m => m.id === q._groupId);
                 if (!groupMatch) {
                     // Fallback slice matching
                     let acc = 0;
                     for (const m of chunk.matrixItems) {
                        acc += m.count;
                        if (qIndex < acc) {
                            groupMatch = m;
                            break;
                        }
                     }
                     if (!groupMatch) groupMatch = chunk.matrixItems[0];
                 }
                 
                 const mappedOptions = (q.options || []).map((o: any, idx: number, arr: any[]) => {
                     const isLast = idx === arr.length - 1;
                     const txt = (o.text || '').toLowerCase();
                     const isAllAbove = txt.includes('all') && (txt.includes('options') || txt.includes('answers') || txt.includes('above'));
                     return {
                         ...o,
                         isPinned: o.isPinned || (isLast && isAllAbove)
                     };
                 });

                 return {
                     ...q,
                     options: mappedOptions,
                     categoryName: groupMatch.categoryName,
                     skillName: groupMatch.skillName,
                     levelId: groupMatch.levelId
                 };
             });
             allGeneratedQuestions = [...allGeneratedQuestions, ...mappedQuestions];
           }
        } catch (e) {
           console.error("Lỗi parse JSON cho 1 phần:", e, cleanedJson);
        }
        rowIdx++;
      }
      
      setGenerationProgress(prev => ({ ...prev, isOpen: false }));
      if (allGeneratedQuestions.length === 0) {
        throw new Error("Could not generate any valid questions.");
      }
      
      setGeneratedQuestions(allGeneratedQuestions);
      setStep(5);
      if (auto) {
        addLog(t('smartBuilder.autoFlowSuccess', 'Success! Generated {{count}} questions.', { count: allGeneratedQuestions.length }));
        setTimeout(() => {
          setIsAutoProgress(false);
          setAutoFlowOutput(prev => ({...prev, status: 'done'}));
          setTimeout(() => setAutoFlowOutput(prev => ({...prev, isOpen: false})), 500);
        }, 2000);
      } else {
        setGenerationProgress(prev => ({ ...prev, isOpen: false }));
      }
    } catch (err: any) {
      if (!auto) {
        setGenerationProgress(prev => ({ ...prev, isOpen: false }));
      } else {
        addLog(t('smartBuilder.autoFlowError', 'Error: {{message}}', { message: err.message || String(err) }));
      }
      toast.error(err.message || String(err));
      if (auto) setIsAutoProgress(false);
    } finally {
      if (!auto) setIsProcessing(false);
    }
  };

  const handleSave = async () => {
    if (generatedQuestions.length === 0) return;
    setIsProcessing(true);
    
    try {
      const batch = writeBatch(db);
      
      const categoryMap = new Map<string, string>(); // name -> docId
      const skillMap = new Map<string, string>(); // name -> docId

      // Map existing categories
      categories.forEach(c => categoryMap.set(c.name.toLowerCase().trim(), c.id));
      // Map existing skills
      skills.forEach(s => skillMap.set(s.name.toLowerCase().trim(), s.id));

      const processedCats = new Set<string>();
      const processedSkills = new Set<string>();

      // Ensure used categories exist
      for (const q of generatedQuestions) {
        const catName = (q.categoryName || '').trim();
        const catKey = catName.toLowerCase();
        
        if (catName && !categoryMap.has(catKey) && !processedCats.has(catKey)) {
          const docRef = doc(collection(db, 'categories'));
          const catData: any = {
            name: catName,
            description: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          };
          if (activeClientId) catData.clientId = activeClientId;
          batch.set(docRef, catData);
          categoryMap.set(catKey, docRef.id);
          processedCats.add(catKey);
        }
      }

      // Ensure used skills exist
      for (const q of generatedQuestions) {
        const skName = (q.skillName || '').trim();
        const skKey = skName.toLowerCase();
        
        if (skName && !skillMap.has(skKey) && !processedSkills.has(skKey)) {
          const docRef = doc(collection(db, 'skills'));
          const skillData: any = {
            name: skName,
            description: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          };
          if (activeClientId) skillData.clientId = activeClientId;
          batch.set(docRef, skillData);
          skillMap.set(skKey, docRef.id);
          processedSkills.add(skKey);
        }
      }

      // Create Questions
      for (const q of generatedQuestions) {
        const docRef = doc(collection(db, 'questions'));
        
        const catId = categoryMap.get((q.categoryName || '').toLowerCase().trim()) || '';
        const skillId = skillMap.get((q.skillName || '').toLowerCase().trim()) || '';
        
        const questionData: any = {
          content: { text: q.text || q.content?.text || '', imageUrl: '' },
          options: q.options || [],
          correctAnswer: q.correctAnswer || q.correctAnswerStr || '',
          explanation: q.explanation || '',
          hints: Array.isArray(q.hints) ? q.hints : (q.hint ? [q.hint] : []),
          status: 'draft',
          randomizeOptions: true,
          type: q.type || 'SINGLE_CHOICE',
          categoryId: catId,
          skills: skillId ? [skillId] : [],
          levelId: q.levelId || '',
          tags: [],
          createdBy: auth.currentUser?.email || 'system',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        };
        
        if (activeClientId) {
          questionData.clientId = activeClientId;
        }

        batch.set(docRef, questionData);
      }

      await batch.commit();
      toast.success(t('smartBuilder.saveSuccess', 'Data saved successfully!'));
      fetchData(false);
      setStep(6);
    } catch (err: any) {
      console.error(err);
      toast.error(t('smartBuilder.saveError', 'Error while saving data: {{message}}', { message: err.message }));
    } finally {
      setIsProcessing(false);
    }
  };

  const toggleCategory = (idx: number) => {
    const newArr = [...extractedCategories];
    newArr[idx].selected = !newArr[idx].selected;
    setExtractedCategories(newArr);
  };

  const toggleSkill = (idx: number) => {
    const newArr = [...extractedSkills];
    newArr[idx].selected = !newArr[idx].selected;
    setExtractedSkills(newArr);
  };

  const updateMatrix = (id: string, updates: any) => {
    setMatrix(prev => prev.map(m => m.id === id ? { ...m, ...updates } : m));
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[150] bg-slate-50 flex flex-col overflow-hidden">
        <motion.div
           initial={{ opacity: 0, scale: 0.98 }}
           animate={{ opacity: 1, scale: 1 }}
           exit={{ opacity: 0, scale: 0.98 }}
           className="flex flex-col h-full w-full max-w-none bg-white relative"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-slate-100 bg-white z-10 shrink-0">
             <div className="flex items-center gap-4">
               <div>
                 <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
                   <LayoutTemplate className="w-6 h-6 text-blue-600" />
                   Smart Builder
                 </h2>
                 <p className="text-sm font-medium text-slate-500 mt-1">Deep document analysis & structured content flow</p>
               </div>
               
               {/* STEP INDICATORS */}
               <div className="ml-8 flex items-center gap-2 bg-slate-50 p-1.5 rounded-xl overflow-x-auto hidden md:flex">
                 {[{id: 1, name: 'Upload'}, {id: 2, name: 'Category'}, {id: 3, name: 'Skills'}, {id: 4, name: 'Matrix'}, {id: 5, name: 'Q&A'}].map(({id: s, name}) => {
                   const isClickable = s === 1 || (s === 2 && extractedCategories.length > 0) || (s === 3 && extractedSkills.length > 0) || (s === 4 && matrix.length > 0) || (s === 5 && generatedQuestions.length > 0);
                   return (
                   <button 
                     key={s} 
                     onClick={() => { if (isClickable && !isAutoProgress && !isProcessing) setStep(s); }}
                     disabled={!isClickable || isAutoProgress || isProcessing}
                     className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${step === s ? 'bg-white shadow text-blue-600' : isClickable ? 'bg-transparent text-slate-500 hover:bg-slate-200 cursor-pointer' : 'bg-transparent text-slate-300 opacity-50 cursor-not-allowed'}`}
                   >
                     <span className={`flex items-center justify-center w-6 h-6 rounded-md text-xs font-black ${step === s ? 'bg-blue-100 text-blue-700' : 'bg-slate-200 text-slate-500'}`}>{s}</span>
                     {name}
                   </button>
                 )})}
               </div>
             </div>

             <div className="flex items-center gap-4">
               <Select value={selectedModel} onValueChange={setSelectedModel}>
                 <SelectTrigger className="w-[200px] border-slate-200 bg-slate-50 h-10 rounded-xl focus:ring-blue-500">
                   <SelectValue placeholder="AI Model" />
                 </SelectTrigger>
                 <SelectContent>
                   {AVAILABLE_MODELS.map(m => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
                 </SelectContent>
               </Select>
               <button onClick={() => {
                 if (isProcessing || isAutoProgress) return;
                 if (step > 1) {
                   showConfirm(t('common.confirmClose', 'Confirm Close'), t('smartBuilder.closeConfirmDesc', 'Are you sure you want to close this popup?\nAll document data and current configuration will be lost.'), () => {
                     onClose();
                   });
                 } else {
                   onClose();
                 }
               }} disabled={isProcessing || isAutoProgress} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                 <X className="w-6 h-6" />
               </button>
             </div>
          </div>

          <div className="flex-1 overflow-y-auto bg-slate-50/50 p-6 md:p-8">
            <div className="max-w-7xl w-full mx-auto space-y-6">

               {step === 1 && (
                 <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                   <div 
                     className={`bg-white border-2 text-center rounded-3xl overflow-hidden relative shadow-sm transition-all duration-300 ${isDragging ? 'border-blue-500 border-dashed bg-blue-50/50 scale-[1.02]' : 'border-slate-200 border-solid'}`}
                     onDragOver={handleDragOver}
                     onDragLeave={handleDragLeave}
                     onDrop={handleDrop}
                   >
                     <label className="block p-16 cursor-pointer hover:bg-slate-50 transition-colors group">
                       <input type="file" className="hidden" accept=".pdf,image/*,.txt,.doc,.docx" onChange={e => {
                         if (e.target.files && e.target.files.length > 0) {
                           setFile(e.target.files[0]);
                         }
                       }} />
                       <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 transition-transform ${isDragging ? 'bg-blue-100 text-blue-600 scale-110' : 'bg-blue-50 text-blue-600 group-hover:scale-110'}`}>
                         <FileStack className="w-10 h-10" />
                       </div>
                       <h3 className="text-xl font-bold text-slate-800 mb-2">
                         {file ? file.name : (isDragging ? t('smartBuilder.dropHere', 'Drop document here') : t('smartBuilder.uploadYourDoc', 'Upload your document'))}
                       </h3>
                       <p className="text-slate-500">
                         {file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : t('smartBuilder.uploadDesc', 'Drag and drop or Click to select. Supports PDF, Images, Text. Max 50MB.')}
                       </p>
                     </label>
                   </div>
                   
                   <div>
                     <label className="block text-sm font-bold text-slate-700 mb-2">{t('smartBuilder.contextInfo', 'Additional Context (Optional)')}</label>
                     <textarea
                       className="w-full bg-white border border-slate-200 rounded-2xl p-4 text-sm focus:ring-2 focus:ring-blue-500 min-h-[100px]"
                       placeholder={t('smartBuilder.contextPlaceholder', 'e.g. Focus only on basic communication English')}
                       value={description} onChange={e => setDescription(e.target.value)}
                     />
                   </div>
                 </div>
               )}

               {step === 2 && (
                 <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                   <div className="flex items-center justify-between">
                     <h3 className="text-xl font-bold text-slate-800">{t('smartBuilder.step2Title', '1. Select Categories')}</h3>
                     <span className="text-sm font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-lg">{t('common.selectedCount', '{{count}} selected', { count: extractedCategories.filter(c => c.selected).length })}</span>
                   </div>
                   
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                     {extractedCategories.map((cat, idx) => (
                       <div key={idx} onClick={() => toggleCategory(idx)} className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${cat.selected ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-white hover:border-blue-200'}`}>
                         <div className="flex items-start gap-4">
                           <div className="mt-1 shrink-0">
                             {cat.selected ? <CheckSquare className="w-5 h-5 text-blue-600" /> : <Square className="w-5 h-5 text-slate-400" />}
                           </div>
                           <div>
                             <h4 className="font-bold text-slate-800">{cat.name}</h4>
                             <p className="text-sm text-slate-600 mt-1 leading-snug">{cat.description}</p>
                           </div>
                         </div>
                       </div>
                     ))}
                   </div>
                 </div>
               )}

               {step === 3 && (
                 <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                   <div className="flex items-center justify-between">
                     <h3 className="text-xl font-bold text-slate-800">{t('smartBuilder.step3Title', '2. Select Skills')}</h3>
                     <span className="text-sm font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-lg">{t('common.selectedCount', '{{count}} selected', { count: extractedSkills.filter(s => s.selected).length })}</span>
                   </div>
                   
                   <div className="space-y-6">
                     {Array.from(new Set(extractedSkills.map(s => s.categoryName))).map(catName => (
                        <div key={catName} className="space-y-3">
                          <h4 className="font-bold text-slate-700 bg-slate-100 px-4 py-2 rounded-xl inline-block">{catName}</h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {extractedSkills.map((skill, idx) => skill.categoryName === catName && (
                               <div key={idx} onClick={() => toggleSkill(idx)} className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${skill.selected ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-white hover:border-blue-200'}`}>
                                 <div className="flex items-start gap-4">
                                   <div className="mt-1 shrink-0">
                                     {skill.selected ? <CheckSquare className="w-5 h-5 text-blue-600" /> : <Square className="w-5 h-5 text-slate-400" />}
                                   </div>
                                   <div>
                                     <h5 className="font-bold text-slate-800">{skill.name}</h5>
                                     <p className="text-sm text-slate-600 mt-1 leading-snug">{skill.description}</p>
                                   </div>
                                 </div>
                               </div>
                            ))}
                          </div>
                        </div>
                     ))}
                   </div>
                 </div>
               )}

               {step === 4 && (
                 <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                   <div className="flex items-center justify-between">
                     <h3 className="text-xl font-bold text-slate-800">{t('smartBuilder.step4Title', '3. Setup Question Matrix')}</h3>
                     <span className="text-sm font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-lg">{t('smartBuilder.totalCount', 'Total: {{count}} questions', { count: matrix.reduce((sum, m) => sum + m.count, 0) })}</span>
                   </div>
                   
                   <div className="bg-white border text-left border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                     <table className="w-full">
                       <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                         <tr>
                           <th className="px-4 py-3">{t('common.category', 'Category')}</th>
                           <th className="px-4 py-3">{t('common.skill', 'Skill')}</th>
                           <th className="px-4 py-3">{t('common.level', 'Level')}</th>
                           <th className="px-4 py-3 w-32">{t('common.count', 'Count')}</th>
                         </tr>
                       </thead>
                       <tbody className="divide-y divide-slate-100 text-sm">
                         {matrix.map((row_item) => (
                           <tr key={row_item.id} className="hover:bg-slate-50/50 transition-colors">
                             <td className="px-4 py-4 font-bold text-slate-700">{row_item.categoryName}</td>
                             <td className="px-4 py-4 font-medium text-slate-900">{row_item.skillName}</td>
                             <td className="px-4 py-3">
                               <Select value={row_item.levelId} onValueChange={(val) => updateMatrix(row_item.id, { levelId: val })}>
                                 <SelectTrigger className="w-full bg-white border-slate-200 h-9 rounded-lg">
                                   <SelectValue />
                                 </SelectTrigger>
                                 <SelectContent>
                                   {levels.map(l => (
                                     <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                                   ))}
                                 </SelectContent>
                               </Select>
                             </td>
                             <td className="px-4 py-3">
                               <input 
                                 type="number" min="0" max="50" 
                                 className="w-full h-9 border border-slate-200 rounded-lg px-3 text-center focus:ring-2 focus:ring-blue-500 outline-none"
                                 value={row_item.count}
                                 onChange={e => updateMatrix(row_item.id, { count: parseInt(e.target.value) || 0 })}
                                />
                             </td>
                           </tr>
                         ))}
                       </tbody>
                     </table>
                   </div>
                 </div>
               )}

               {step === 5 && (
                 <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                   <div className="flex items-center justify-between">
                     <h3 className="text-xl font-bold text-slate-800">{t('smartBuilder.step5Title', '4. Review & Save ({{count}} questions)', { count: generatedQuestions.length })}</h3>
                   </div>
                   
                   <div className="space-y-4">
                     {generatedQuestions.map((q, idx) => (
                       <div key={idx} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
                         <div className="flex items-start justify-between gap-4">
                            <div className="font-bold text-slate-900 leading-relaxed"><span className="text-indigo-600 mr-2 text-lg">Q{idx+1}.</span> <div className="inline markdown-body"><ReactMarkdown>{q.text || ''}</ReactMarkdown></div></div>
                            <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded-md uppercase shrink-0">{q.type}</span>
                         </div>
                         
                         {/* Render Options */}
                         {q.options && q.options.length > 0 && (
                           <div className="space-y-2 mt-4 ml-8">
                             {q.options.map((opt: any) => {
                               const isCorrect = Array.isArray(q.correctAnswer) ? q.correctAnswer.includes(opt.id) : q.correctAnswer === opt.id;
                               return (
                                 <div key={opt.id} className={`flex items-center p-3 rounded-xl border ${isCorrect ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-slate-100 bg-slate-50 text-slate-700'}`}>
                                   <div className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold mr-3 ${isCorrect ? 'bg-emerald-200 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>{opt.id}</div>
                                   <div className="flex-1 text-sm font-medium"><ReactMarkdown>{opt.text || ''}</ReactMarkdown></div>
                                   {isCorrect && <Check className="w-4 h-4 text-emerald-600 shrink-0 ml-2" />}
                                 </div>
                               );
                             })}
                           </div>
                         )}

                         {/* Render Explanation & Hint */}
                         <div className="ml-8 mt-4 space-y-3">
                           {q.explanation && (
                             <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 text-sm text-blue-900">
                               <div className="font-bold mb-1 flex items-center gap-1.5"><Sparkles className="w-4 h-4" /> Explanation</div>
                               <div>{q.explanation}</div>
                             </div>
                           )}
                           {q.hints && q.hints.length > 0 && (
                             <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 text-sm text-amber-900">
                               <div className="font-bold mb-1">Hints:</div>
                               <ul className="list-disc pl-4 space-y-1">
                                 {q.hints.map((h: string, i: number) => <li key={i}>{h}</li>)}
                               </ul>
                             </div>
                           )}
                         </div>

                         <div className="flex flex-wrap gap-2 text-xs font-medium ml-8 pt-4 border-t border-slate-50 mt-4">
                            <span className="bg-blue-50 text-blue-700 px-2.5 py-1 rounded-lg border border-blue-100">{q.categoryName}</span>
                            <span className="bg-amber-50 text-amber-700 px-2.5 py-1 rounded-lg border border-amber-100">{q.skillName}</span>
                            <span className="bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-lg border border-emerald-100">{levels.find(l => l.id === q.levelId)?.name || t('common.default', 'Default')}</span>
                         </div>
                       </div>
                     ))}
                   </div>
                 </div>
               )}

               {step === 6 && (
                 <div className="space-y-6 animate-in zoom-in-95 duration-500 flex flex-col items-center justify-center text-center py-20">
                   <div className="w-24 h-24 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center shadow-inner mb-6 relative">
                     <div className="absolute inset-0 bg-emerald-400 rounded-full animate-ping opacity-20"></div>
                     <Check className="w-12 h-12 relative z-10" />
                   </div>
                   <h3 className="text-3xl font-extrabold text-slate-800">{t('smartBuilder.saveSuccessTitle', 'Save Successful!')}</h3>
                   <p className="text-lg text-slate-600 max-w-md">{t('smartBuilder.saveSuccessDesc', 'Questions have been automatically added to the system. You can continue or return to the configuration screen.')}</p>
                   <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-8 w-full">
                      <button onClick={() => { setGeneratedQuestions([]); setStep(2); }} className="w-full sm:w-auto px-6 py-4 font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-2xl transition-colors">{t('smartBuilder.startNew', 'Start New from Step 2')}</button>
                      <button onClick={() => { setGeneratedQuestions([]); setStep(4); }} className="w-full sm:w-auto px-6 py-4 font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-2xl transition-colors">{t('smartBuilder.createMore', 'Create more with this Matrix')}</button>
                      <button onClick={onClose} className="w-full sm:w-auto px-6 py-4 font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-2xl transition-colors shadow-lg shadow-emerald-500/20">{t('common.finishClose', 'Finish & Close')}</button>
                   </div>
                 </div>
               )}

            </div>
          </div>

          {/* Sticky Footer for Navigation */}
          {step < 6 && (
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 sticky bottom-0 z-10 shrink-0">
               <div className="max-w-7xl mx-auto flex items-center justify-between">
                  <div className="flex items-center gap-3">
                     {step > 1 && (
                       <button 
                         onClick={() => setStep((prev) => (prev - 1) as any)} 
                         disabled={isProcessing || isAutoProgress} 
                         className="px-5 py-2.5 font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-all flex items-center gap-2 text-sm disabled:opacity-50"
                       >
                         <ChevronLeft className="w-4 h-4" /> {t('common.back', 'Back')}
                       </button>
                     )}
                  </div>

                  <div className="flex items-center gap-3">
                     {step === 1 && (
                        <button 
                          onClick={analyzeCategories} 
                          disabled={!file || isProcessing}
                          className="px-7 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-all shadow-lg shadow-blue-500/20 disabled:opacity-50 flex items-center justify-center gap-2 text-sm"
                        >
                          {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
                          {t('smartBuilder.analyzeCategories', 'Phân tích Cấu trúc')}
                        </button>
                     )}

                     {step === 2 && (
                       <>
                         <button 
                           onClick={() => analyzeSkills(false)} 
                           disabled={isProcessing || isAutoProgress || extractedCategories.filter(c => c.selected).length === 0}
                           className="px-5 py-2.5 bg-white text-slate-700 border border-slate-200 font-bold rounded-xl hover:bg-slate-50 transition-all disabled:opacity-50 flex items-center justify-center gap-2 text-sm"
                         >
                           {isProcessing && !isAutoProgress ? <Loader2 className="w-4 h-4 animate-spin" /> : <Settings2 className="w-4 h-4" />}
                           {t('smartBuilder.analyzeSkills', 'Phân tích Kỹ năng')}
                         </button>
                         <button 
                           onClick={startAutoFlowConfirm} 
                           disabled={isProcessing || isAutoProgress || extractedCategories.filter(c => c.selected).length === 0}
                           className="px-7 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold rounded-xl transition-all shadow-lg shadow-indigo-500/20 disabled:opacity-50 flex items-center justify-center gap-2 text-sm"
                         >
                           {isAutoProgress ? <Loader2 className="w-4 h-4 animate-spin" /> : <Workflow className="w-4 h-4" />}
                           {t('smartBuilder.automatedFullFlow', 'Automated Full Flow')}
                         </button>
                       </>
                     )}

                     {step === 3 && (
                        <button 
                          onClick={initializeMatrix} 
                          disabled={isProcessing || isAutoProgress || extractedSkills.filter(s => s.selected).length === 0}
                          className="px-7 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-all shadow-lg shadow-blue-500/20 disabled:opacity-50 flex items-center justify-center gap-2 text-sm"
                        >
                          {t('smartBuilder.setupMatrix', 'Thiết lập Matrix')}
                        </button>
                     )}

                     {step === 4 && (
                        <button 
                          onClick={() => generateQuestions()} 
                          disabled={isProcessing || isAutoProgress || matrix.reduce((sum,m)=>sum+m.count,0) === 0}
                          className="px-7 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-all shadow-lg shadow-blue-500/20 disabled:opacity-50 flex items-center justify-center gap-2 text-sm min-w-[180px]"
                        >
                          {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                          {t('smartBuilder.generateContent', 'Tạo Nội dung')}
                        </button>
                     )}

                     {step === 5 && (
                        <button 
                          onClick={handleSave} 
                          disabled={isProcessing || generatedQuestions.length === 0}
                          className="px-7 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all shadow-lg shadow-indigo-500/20 disabled:opacity-50 flex items-center gap-2 text-sm min-w-[180px] justify-center"
                        >
                          {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                          {t('smartBuilder.saveToDb', 'Save to System')}
                        </button>
                     )}

                     {/* Next Button for steps that have something extracted/generated */}
                     {step === 1 && extractedCategories.length > 0 && <button onClick={() => setStep(2)} className="px-5 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200 transition-all flex items-center gap-2 text-sm">{t('common.continue', 'Continue')} <ChevronRight className="w-4 h-4" /></button>}
                     {step === 2 && extractedSkills.length > 0 && <button onClick={() => setStep(3)} className="px-5 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200 transition-all flex items-center gap-2 text-sm">{t('common.continue', 'Continue')} <ChevronRight className="w-4 h-4" /></button>}
                     {step === 3 && matrix.length > 0 && <button onClick={() => setStep(4)} className="px-5 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200 transition-all flex items-center gap-2 text-sm">{t('common.continue', 'Continue')} <ChevronRight className="w-4 h-4" /></button>}
                     {step === 4 && generatedQuestions.length > 0 && <button onClick={() => setStep(5)} className="px-5 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200 transition-all flex items-center gap-2 text-sm">{t('common.continue', 'Continue')} <ChevronRight className="w-4 h-4" /></button>}
                  </div>
               </div>
            </div>
          )}

          <AnimatePresence>
            {autoFlowOutput.isOpen && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[60] p-6"
              >
                <div className={`bg-white p-6 rounded-3xl shadow-2xl w-full flex flex-col ${autoFlowOutput.status === 'confirm' ? 'max-w-xl' : 'max-w-4xl h-[85vh] max-h-[800px]'}`}>
                  {autoFlowOutput.status === 'confirm' && (
                    <div className="space-y-6">
                      <div className="flex items-center gap-3 text-indigo-600 mb-4">
                        <Workflow className="w-8 h-8" />
                        <h3 className="text-xl font-bold text-slate-800">{t('smartBuilder.autoFlowConfig', 'Automated Flow Configuration')}</h3>
                      </div>
                      <p className="text-slate-600">{t('smartBuilder.autoFlowDesc', 'AI will use knowledge volume per Skill group to allocate appropriate question counts.')}</p>
                      
                      <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 space-y-4">
                         <h4 className="font-bold text-slate-700 text-sm">{t('smartBuilder.autoFlowLimit', 'Generation limit per skill:')}</h4>
                         <div className="flex items-center gap-4">
                           <div className="flex-1 space-y-1">
                              <label className="text-xs font-semibold text-slate-500">{t('smartBuilder.minPerSkill', 'Min per Skill')}</label>
                              <input type="number" min="1" max="50" value={autoMinMax[0]} onChange={e => setAutoMinMax([Number(e.target.value), autoMinMax[1]])} className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white" />
                           </div>
                           <div className="flex-1 space-y-1">
                              <label className="text-xs font-semibold text-slate-500">{t('smartBuilder.maxPerSkill', 'Max per Skill')}</label>
                              <input type="number" min="1" max="50" value={autoMinMax[1]} onChange={e => setAutoMinMax([autoMinMax[0], Number(e.target.value)])} className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white" />
                           </div>
                         </div>
                      </div>

                      <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                        <button onClick={() => setAutoFlowOutput(prev => ({...prev, isOpen: false}))} className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-colors">{t('common.cancel', 'Cancel')}</button>
                        <button onClick={() => analyzeSkills(true)} className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-lg transition-colors flex items-center gap-2"><Zap className="w-4 h-4"/> {t('common.start', 'Start')}</button>
                      </div>
                    </div>
                  )}

                  {(autoFlowOutput.status === 'running' || autoFlowOutput.status === 'done') && (
                    <div className="space-y-4 flex flex-col h-full">
                       <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                         {autoFlowOutput.status === 'running' ? <Loader2 className="w-5 h-5 animate-spin text-indigo-600" /> : <CheckCircle className="w-5 h-5 text-emerald-600" />}
                         {t('smartBuilder.autoFlowProgress', 'Automation Progress')}
                       </h3>
                       <div id="autoflow-logger" className="flex-1 bg-slate-900 rounded-2xl p-5 overflow-y-auto text-emerald-400 font-mono text-sm space-y-2.5">
                          {autoFlowOutput.logs.map((L, i) => <div key={i} className="whitespace-pre-wrap opacity-90 hover:opacity-100 transition-opacity"><span className="text-emerald-600 font-bold select-none mr-2">{'>'}</span>{L}</div>)}
                       </div>
                       {autoFlowOutput.status === 'done' && (
                          <div className="flex justify-end pt-2">
                            <button onClick={() => setAutoFlowOutput(prev => ({...prev, isOpen: false}))} className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-colors">{t('common.close', 'Close')}</button>
                          </div>
                       )}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {generationProgress.isOpen && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-white/80 backdrop-blur-md flex items-center justify-center z-50 p-6"
              >
                <div className="bg-white p-8 rounded-3xl shadow-2xl border border-slate-100 max-w-xl w-full text-center space-y-6">
                  <div className="w-20 h-20 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto shadow-inner relative">
                    <div className="absolute inset-0 border-4 border-blue-100 rounded-full"></div>
                    <svg className="absolute inset-0 w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                      <circle 
                        className="text-blue-500 transition-all duration-500 ease-out" 
                        strokeWidth="8" 
                        stroke="currentColor" 
                        fill="transparent" 
                        r="46" 
                        cx="50" 
                        cy="50"
                        strokeDasharray={289.026}
                        strokeDashoffset={289.026 - (289.026 * (generationProgress.total > 0 ? (generationProgress.current / generationProgress.total) : 0))}
                      />
                    </svg>
                    <Loader2 className="w-10 h-10 animate-spin relative z-10" />
                  </div>
                  
                  <div>
                    <h3 className="text-xl font-bold text-slate-800 mb-2">{t('smartBuilder.generatingQuestions', 'Generating questions...')}</h3>
                    <p className="text-slate-500 font-medium">{t('common.record', 'Record')} {generationProgress.current} {generationProgress.total > 0 ? `/ ${generationProgress.total}` : ''}</p>
                  </div>
                  
                  <div className="bg-slate-50 rounded-2xl p-4 text-left border border-slate-100 overflow-hidden">
                    <div className="text-xs font-bold text-slate-400 mb-1 uppercase tracking-wider">{t('smartBuilder.analyzing', 'Analyzing')}</div>
                    <div className="font-bold text-slate-700 leading-relaxed" title={generationProgress.currentCategory}>{generationProgress.currentCategory}</div>
                    <div className="text-sm text-slate-500 leading-relaxed" title={generationProgress.currentSkill}>{generationProgress.currentSkill}</div>
                  </div>
                  
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div 
                      className="bg-blue-500 h-full transition-all duration-500 ease-out"
                      style={{ width: `${generationProgress.total > 0 ? (generationProgress.current / generationProgress.total) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
