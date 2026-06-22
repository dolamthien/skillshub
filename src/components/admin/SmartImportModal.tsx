import toast from 'react-hot-toast';
import React, { useState, useEffect } from 'react';
import { QuestionService } from '../../services/questionService';
import { QuestionType, QuestionCategory, QuestionLevel, QuestionTag, Question } from '../../types';
import { buildHierarchicalList } from '../../lib/utils';
import { QuestionRegistry } from '../../lib/questions/registry';
import { X, Image as ImageIcon, Wand2, UploadCloud, Check, FileText } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { GoogleGenAI, Type as GenAIType } from '@google/genai';
import { useAuth } from '../../contexts/AuthContext';
import { getCustomPrompt } from '../../lib/prompts';
import { useTranslation } from 'react-i18next';

interface SmartImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: () => void;
  categories: QuestionCategory[];
  levels: QuestionLevel[];
  tags: QuestionTag[];
}

export const SmartImportModal: React.FC<SmartImportModalProps> = ({
  isOpen,
  onClose,
  onImportSuccess,
  categories,
  levels,
  tags
}) => {
  const { activeClientId } = useAuth();
  const { t } = useTranslation();
  
  const [smartImportFiles, setSmartImportFiles] = useState<File[]>([]);
  const [smartImportParsedData, setSmartImportParsedData] = useState<any[]>([]);
  const [smartImportError, setSmartImportError] = useState<string | null>(null);
  const [smartImportSelectedIndices, setSmartImportSelectedIndices] = useState<Set<number>>(new Set());
  const [smartImportParsingFile, setSmartImportParsingFile] = useState(false);
  const [smartImportProgressMsg, setSmartImportProgressMsg] = useState('Analyzing Document...');
  const [extendedPrompt, setExtendedPrompt] = useState('');

  const [smartImportBulkCategory, setSmartImportBulkCategory] = useState<string>('');
  const [smartImportBulkLevel, setSmartImportBulkLevel] = useState<string>('');
  const [smartImportBulkStatus, setSmartImportBulkStatus] = useState<'published' | 'draft'>('draft');
  const [smartImportBulkTags, setSmartImportBulkTags] = useState<string[]>([]);

  const [confirmDialog, setConfirmDialog] = useState<{isOpen: boolean; title: string; message: string; onConfirm: () => void;}>({
    isOpen: false, title: '', message: '', onConfirm: () => {}
  });

  const showConfirm = (title: string, message: string, onConfirm: () => void) => {
    setConfirmDialog({ isOpen: true, title, message, onConfirm });
  };

  useEffect(() => {
    if (!isOpen) {
       setSmartImportFiles([]);
       setSmartImportParsedData([]);
       setSmartImportError(null);
       setSmartImportSelectedIndices(new Set());
       setSmartImportParsingFile(false);
    }
  }, [isOpen]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (smartImportParsingFile) {
      const messages = [
         t('smartImport.progressUploading', 'Uploading file to Gemini...'),
         t('smartImport.progressReading', 'Reading pages...'),
         t('smartImport.progressExtracting', 'Extracting text and formatting...'),
         t('smartImport.progressIdentifying', 'Identifying questions and answer options...'),
         t('smartImport.progressThinking', 'Thinking about correct answers...'),
         t('smartImport.progressAlmostDone', 'Almost done...'),
         t('smartImport.progressFinalizing', 'Finalizing JSON structure...')
      ];
      let i = 0;
      setSmartImportProgressMsg(messages[0]);
      interval = setInterval(() => {
        i++;
        if (i < messages.length) {
           setSmartImportProgressMsg(messages[i]);
        }
      }, 5000);
    }
    return () => clearInterval(interval);
  }, [smartImportParsingFile, t]);

  useEffect(() => {
    const handleGlobalPaste = (e: ClipboardEvent) => {
      if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement) {
        return;
      }
      if (isOpen && !smartImportParsingFile) {
        const items = e.clipboardData?.items;
        if (!items) return;
        const files: File[] = [];
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.indexOf('image') !== -1) {
            const file = items[i].getAsFile();
            if (file) files.push(file);
          }
        }
        if (files.length > 0) {
          setSmartImportFiles(prev => [...prev, ...files]);
          e.preventDefault();
        }
      }
    };
    window.addEventListener('paste', handleGlobalPaste);
    return () => window.removeEventListener('paste', handleGlobalPaste);
  }, [isOpen, smartImportParsingFile]);

  const handleSmartImportFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setSmartImportFiles(prev => [...prev, ...Array.from(e.target.files!)]);
    }
  };

  const handlePasteImage = (e: React.ClipboardEvent, onImage: (url: string) => void) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile();
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            const url = event.target?.result;
            if (typeof url === 'string') onImage(url);
          };
          reader.readAsDataURL(file);
          e.preventDefault();
        }
      }
    }
  };

  const handleSmartImportParse = async (filesToParse: File[]) => {
    if (filesToParse.length === 0) return;
    setSmartImportParsingFile(true);
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      let allMappedData: any[] = [];
      const parts: any[] = [];
      
      for (const file of filesToParse) {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.readAsDataURL(file);
          reader.onload = () => {
             const b64 = reader.result?.toString().split(',')[1];
             b64 ? resolve(b64) : reject(new Error('Failed to parse file to base64'));
          };
          reader.onerror = error => reject(error);
        });

        let mimeType = file.type || 'application/octet-stream';
        if (!mimeType || mimeType === 'application/octet-stream') {
           if (file.name.toLowerCase().endsWith('.pdf')) mimeType = 'application/pdf';
           else if (file.name.toLowerCase().endsWith('.png')) mimeType = 'image/png';
           else if (file.name.toLowerCase().endsWith('.jpg') || file.name.toLowerCase().endsWith('.jpeg')) mimeType = 'image/jpeg';
        }
        parts.push({ inlineData: { data: base64, mimeType } });
      }

      let prompt = await getCustomPrompt('smart_import_parse', activeClientId);
      prompt = `${prompt}\n${extendedPrompt ? `\nLƯU Ý THÊM TỪ NGƯỜI DÙNG:\n${extendedPrompt}\n` : ''}`;
      parts.push({ text: prompt });

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-pro-preview',
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: GenAIType.ARRAY,
            items: {
              type: GenAIType.OBJECT,
              properties: {
                text: { type: GenAIType.STRING, description: "Full text of the question" },
                type: { type: GenAIType.STRING, description: "One of: SINGLE_CHOICE, MULTIPLE_CHOICE, TRUE_FALSE, FILL_BLANK" },
                options: {
                  type: GenAIType.ARRAY,
                  items: {
                    type: GenAIType.OBJECT,
                    properties: {
                      id: { type: GenAIType.STRING, description: "Option ID (e.g. A, B, C, D)" },
                      text: { type: GenAIType.STRING, description: "Option text" }
                    }
                  }
                },
                correctAnswerStr: { type: GenAIType.STRING, description: "The correct option ID or value, formatted as a JSON string (e.g. '\"A\"' or '\"True\"')" },
                explanation: { type: GenAIType.STRING, description: "A short 2-3 sentence explanation in Vietnamese" },
                hints: { 
                  type: GenAIType.ARRAY, 
                  items: { type: GenAIType.STRING }, 
                  description: "2-3 hints to help the user answer the question, ordered from general to specific" 
                },
                isGeminiAnswer: { type: GenAIType.BOOLEAN, description: "True if Gemini had to deduce the answer on its own" },
                requiresImage: { type: GenAIType.BOOLEAN, description: "True if this question references an image diagram" }
              },
              required: ["text", "type", "options", "correctAnswerStr", "explanation"]
            }
          }
        }
      });

      let rawText = response.text || '[]';
      setSmartImportProgressMsg('Finalizing data extraction...');
      
      const sourceImageUrl = parts.length === 2 && parts[0].inlineData?.mimeType?.startsWith('image/') 
         ? `data:${parts[0].inlineData.mimeType};base64,${parts[0].inlineData.data}` 
         : '';
      
      if (rawText.startsWith('```')) {
        rawText = rawText.replace(/^```(?:json)?\n?/i, '').replace(/\n?```$/i, '').trim();
      }

      let parsedData: any[] = [];
      try {
        const arrayMatch = rawText.match(/\[[\s\S]*\]/);
        if (arrayMatch) {
           rawText = arrayMatch[0];
        }
        parsedData = JSON.parse(rawText);
        if (!Array.isArray(parsedData)) parsedData = [];
      } catch (e) {
        console.warn("Standard JSON parse failed, attempting regex object extraction...");
        try {
           const objRegex = /\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g;
           const matches = rawText.match(objRegex);
           if (matches) {
              const recovered = matches.map(m => {
                 try { return JSON.parse(m); } catch { return null; }
              }).filter(Boolean);
              if (recovered.length > 0) {
                 parsedData = recovered;
              }
           }
           
           if (parsedData.length === 0) {
              let fixed = rawText.trim();
              if (!fixed.endsWith(']')) {
                  const lastCompleteObj = fixed.lastIndexOf('}');
                  if (lastCompleteObj > -1) {
                      fixed = fixed.substring(0, lastCompleteObj + 1) + ']';
                  } else {
                      fixed += ']';
                  }
              }
              parsedData = JSON.parse(fixed);
              if (!Array.isArray(parsedData)) parsedData = [];
           }
        } catch(e2) {
          console.error("JSON parse error:", rawText);
          let snippet = rawText.substring(0, 100) + '...';
          throw new Error(`Failed to parse Gemini output. Result truncated or malformed. Snippet: ${snippet}`);
        }
      }
      
      const mappedData = parsedData.map((d: any) => {
        let correct = '';
        try {
          if (d.correctAnswerStr) {
             correct = JSON.parse(d.correctAnswerStr);
          }
        } catch {
          correct = d.correctAnswerStr;
        }

        let qType = d.type as QuestionType;
        if (!Object.values(QuestionType).includes(qType)) {
           qType = QuestionType.SINGLE_CHOICE; // Fallback
        }

        const mappedOptions = (d.options || []).map((o: any, idx: number, arr: any[]) => {
            const isLast = idx === arr.length - 1;
            const txt = (o.text || '').toLowerCase();
            const isAllAbove = txt.includes('tất cả') && (txt.includes('phương án') || txt.includes('đáp án') || txt.includes('đều') || txt.includes('trên'));
            return {
                ...o,
                isPinned: o.isPinned || (isLast && isAllAbove)
            };
        });

        return {
          content: { text: d.text, imageUrl: d.requiresImage ? sourceImageUrl : '' },
          type: qType,
          options: mappedOptions,
          correctAnswer: correct !== undefined ? correct : '',
          explanation: d.explanation || '',
          hints: Array.isArray(d.hints) ? d.hints : [],
          isGeminiAnswer: d.isGeminiAnswer || false,
          status: 'draft',
          randomizeOptions: false,
          categoryId: null,
          levelId: null,
          tags: []
        };
      });
      
      allMappedData = [...allMappedData, ...mappedData];

      if (allMappedData.length === 0) {
        setSmartImportError('Gemini AI processing completed, but no questions could be extracted. Try a clearer image or PDF.');
      } else {
        setSmartImportError(null);
      }
      
      setSmartImportParsedData(allMappedData);
      setSmartImportSelectedIndices(new Set(allMappedData.map((_: any, i: number) => i)));
    } catch (error: any) {
      console.error(error);
      const errMsg = error?.message || String(error);
      if (errMsg.includes('429') || errMsg.includes('quota') || errMsg.includes('Quota')) {
        setSmartImportError(`Gemini API Quota Error: ${errMsg}. Please wait a moment or check your tier limits.`);
      } else {
        setSmartImportError('Error parsing file: ' + errMsg);
      }
    } finally {
      setSmartImportParsingFile(false);
    }
  };

  const handleClose = (force = false) => {
    if (!force && (smartImportParsingFile || smartImportFiles.length > 0 || smartImportParsedData.length > 0)) {
       showConfirm(t('smartImport.closeTitle', 'Close Smart Import'), t('smartImport.closeConfirm', 'Current data or running progress will be lost. Are you sure you want to close?'), () => {
         onClose();
       });
       return;
    }
    onClose();
  };

  const handleSmartImportSubmit = async () => {
    if (smartImportSelectedIndices.size === 0) return;
    try {
      const qPayloads = selectedData.map(item => {
        let finalCorrectAnswer = item.correctAnswer !== undefined ? item.correctAnswer : '';
        let opts = item.options || [];
        
        const plugin = QuestionRegistry.getPlugin(item.type || QuestionType.SINGLE_CHOICE);
        if (plugin && plugin.extractAnswersFromSmartImport) {
          const res = plugin.extractAnswersFromSmartImport(item);
          opts = res.options || [];
          finalCorrectAnswer = res.correctAnswer;
        }

        return {
          content: item.content || { text: '', imageUrl: '' },
          type: item.type || QuestionType.SINGLE_CHOICE,
          options: opts as any,
          correctAnswer: finalCorrectAnswer as any,
          explanation: item.explanation || '',
          hints: Array.isArray(item.hints) ? item.hints : [],
          categoryId: smartImportBulkCategory || null,
          levelId: smartImportBulkLevel || null,
          tags: smartImportBulkTags || [],
          status: smartImportBulkStatus || 'draft',
          randomizeOptions: false,
        };
      });

      await QuestionService.bulkSaveQuestions(qPayloads, activeClientId || null);

      onImportSuccess();
      handleClose(true);
    } catch (err) {
      console.error(err);
      toast.error('Error saving questions: ' + (err instanceof Error ? err.message : String(err)));
    }
  };

  const selectedData = Array.from(smartImportSelectedIndices).map(idx => smartImportParsedData[idx]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => handleClose(false)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative w-full h-full max-w-7xl bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between p-6 shrink-0 border-b border-slate-100 bg-white z-10">
          <h3 className="text-xl font-bold flex items-center gap-2 text-indigo-600"><Wand2 className="w-5 h-5"/> Smart Import</h3>
          <button onClick={() => handleClose(false)} className="p-2 hover:bg-slate-100 rounded-lg"><X className="w-5 h-5"/></button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {!smartImportParsedData.length ? (
            <div className="flex flex-col items-center justify-center border-2 border-dashed border-indigo-100 rounded-3xl p-12 bg-indigo-50/30 outline-none focus:border-indigo-300 transition-colors">
              <div className="w-16 h-16 bg-white rounded-full shadow-sm flex items-center justify-center text-indigo-500 mb-6 pointer-events-none">
                {smartImportParsingFile ? <Wand2 className="w-8 h-8 animate-spin" /> : <UploadCloud className="w-8 h-8" />}
              </div>
              {smartImportParsingFile ? (
                <>
                  <h4 className="text-xl font-bold text-slate-900 mb-2 whitespace-pre-line">{smartImportProgressMsg}</h4>
                  <p className="text-slate-500 max-w-md text-center">{t('smartImport.parsingDesc', 'Gemini AI is reading your file, extracting questions and analyzing options. This may take up to a minute.')}</p>
                </>
              ) : (
                <>
                  <h4 className="text-xl font-bold text-slate-900 mb-2">{t('smartImport.uploadOrPaste', 'Upload or Paste File')}</h4>
                  <p className="text-slate-500 mb-6 max-w-md text-center">{t('smartImport.uploadOrPasteDesc', 'Upload PDF/Word/Image or Paste (Ctrl+V) image directly. Gemini AI will automatically extract content.')}</p>
                  
                  {smartImportError && (
                    <div className="mb-6 w-full max-w-4xl p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm text-center">
                      <strong className="block mb-1">{t('smartImport.errParsingTitle', 'Error Parsing')}</strong>
                      {smartImportError}
                    </div>
                  )}

                  <div className="w-full max-w-lg mb-6 text-left">
                    <label className="block text-sm font-bold text-slate-700 mb-2">{t('smartImport.additionalInfo', 'Additional Info / Requests (Optional)')}</label>
                    <textarea
                      value={extendedPrompt}
                      onChange={(e) => setExtendedPrompt(e.target.value)}
                      placeholder={t('smartImport.additionalInfoPlaceholder', 'Example: Only extract essay questions, focus on Mathematics...')}
                      className="w-full p-3 border border-slate-200 rounded-xl text-sm outline-none focus:border-indigo-500 transition-colors resize-y min-h-[80px]"
                    />
                  </div>

                  <div className="flex flex-col items-center justify-center w-full max-w-sm mt-4">
                     <input
                       type="file"
                       accept=".pdf,image/png,image/jpeg,.doc,.docx"
                       onChange={handleSmartImportFileSelect}
                       className="hidden"
                       id="smart-import-file"
                       multiple
                     />
                     <div className="flex flex-col items-center gap-4 w-full">
                         <label
                           htmlFor="smart-import-file"
                           className="w-full py-3 bg-white border border-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer hover:bg-slate-50 transition-colors shadow-sm text-center"
                         >
                           Choose Files
                         </label>
                         {smartImportFiles.length > 0 && (
                           <button
                             onClick={() => handleSmartImportParse(smartImportFiles)}
                             className="w-full py-3 bg-indigo-600 text-white font-bold rounded-xl cursor-pointer hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-500/20 flex items-center justify-center gap-2"
                           >
                             <span>Parse {smartImportFiles.length} File{smartImportFiles.length > 1 ? 's' : ''}</span>
                             <Wand2 className="w-4 h-4" />
                           </button>
                         )}
                     </div>
                     {smartImportFiles.length > 0 && (
                       <div className="mt-6 flex flex-col gap-2 w-full">
                         {smartImportFiles.map((f, i) => (
                           <div key={i} className="text-sm text-indigo-700 font-medium border border-indigo-100 bg-white px-4 py-3 rounded-xl flex justify-between items-center shadow-sm">
                             <span className="truncate max-w-[200px]">{f.name}</span>
                             <button
                               onClick={(e) => {
                                 e.stopPropagation();
                                 setSmartImportFiles(prev => prev.filter((_, idx) => idx !== i));
                               }}
                               className="p-1.5 hover:bg-red-50 rounded-lg text-slate-400 hover:text-red-500 transition-colors cursor-pointer"
                               type="button"
                             >
                               <X className="w-4 h-4" />
                             </button>
                           </div>
                         ))}
                       </div>
                     )}
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              <div className="w-full flex flex-col space-y-6">
                <div className="flex flex-col gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100 shrink-0">
                <div className="flex items-center gap-4 text-sm font-medium text-slate-600">
                  <span className="text-indigo-600">{smartImportParsedData.length} items parsed</span>
                  <span className="w-1 h-1 bg-slate-300 rounded-full" />
                  <span>{smartImportSelectedIndices.size} selected</span>
                </div>
                
                <div className="flex flex-wrap gap-3">
                  <Select value={smartImportBulkCategory || "none"} onValueChange={(val) => setSmartImportBulkCategory(val === "none" ? "" : val)}>
                    <SelectTrigger className="w-[140px] bg-white border-slate-200 text-sm">
                      <SelectValue placeholder="No Category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No Category</SelectItem>
                      {buildHierarchicalList(categories).map(c => (
                        <SelectItem key={c.id} value={c.id}>
                          {'\u00A0'.repeat(c.depth * 4)}{c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={smartImportBulkLevel || "none"} onValueChange={(val) => setSmartImportBulkLevel(val === "none" ? "" : val)}>
                    <SelectTrigger className="w-[140px] bg-white border-slate-200 text-sm">
                      <SelectValue placeholder="No Level" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No Level</SelectItem>
                      {levels.map(l => <SelectItem key={l.id} value={l.value || l.id}>{l.name}{l.value ? ` (${l.value})` : ''}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Select value={smartImportBulkStatus} onValueChange={(val) => setSmartImportBulkStatus(val as 'draft'|'published')}>
                    <SelectTrigger className="w-[160px] bg-white border-slate-200 text-sm">
                      <SelectValue placeholder="Draft (default)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Draft (default)</SelectItem>
                      <SelectItem value="published">Published</SelectItem>
                    </SelectContent>
                  </Select>
                   <button onClick={handleSmartImportSubmit} className="ml-auto px-6 py-2 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-500/20 flex items-center gap-2">
                      <Check className="w-4 h-4"/> Import Selected
                   </button>
                </div>
                
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-2 items-center">
                    <span className="text-xs font-bold text-slate-400 mr-2">Tags:</span>
                    {tags.map(t => (
                      <button
                        key={t.id}
                        onClick={() => {
                          setSmartImportBulkTags(prev => 
                            prev.includes(t.id) ? prev.filter(id => id !== t.id) : [...prev, t.id]
                          );
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors border ${
                          smartImportBulkTags.includes(t.id) 
                            ? 'bg-indigo-100 text-indigo-700 border-indigo-200' 
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {t.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="p-3 w-12 text-center">
                        <input 
                          type="checkbox" 
                          checked={smartImportSelectedIndices.size === smartImportParsedData.length && smartImportParsedData.length > 0}
                          onChange={(e) => {
                            if (e.target.checked) setSmartImportSelectedIndices(new Set(smartImportParsedData.map((_, idx) => idx)));
                            else setSmartImportSelectedIndices(new Set());
                          }}
                          className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300"
                        />
                      </th>
                      <th className="p-3 font-medium">Question Details</th>
                      <th className="p-3 font-medium">Type</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {smartImportParsedData.map((item, idx) => (
                      <tr key={idx} className={smartImportSelectedIndices.has(idx) ? 'bg-yellow-50' : ''}>
                        <td className="p-3 text-center align-top pt-4">
                          <input
                            type="checkbox"
                            checked={smartImportSelectedIndices.has(idx)}
                            onChange={(e) => {
                              const next = new Set(smartImportSelectedIndices);
                              if (e.target.checked) next.add(idx);
                              else next.delete(idx);
                              setSmartImportSelectedIndices(next);
                            }}
                            className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300"
                          />
                        </td>
                        <td className="p-3">
                          <div className="space-y-4">
                            <textarea
                              value={item.content?.text || ''}
                              onChange={(e) => {
                                const next = [...smartImportParsedData];
                                next[idx] = { ...item, content: { ...item.content, text: e.target.value } };
                                setSmartImportParsedData(next);
                              }}
                              className="w-full font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg p-3 resize-y outline-none focus:border-indigo-500 transition-colors"
                              rows={Math.max(2, (item.content?.text || '').split('\n').length)}
                            />
                            
                            <div className="mt-2 border border-slate-100 p-3 rounded-xl bg-white shadow-sm">
                              <label className="block text-xs font-bold text-slate-500 mb-2">{t('smartImport.addQuestionImage', 'Add image for question (Optional)')}</label>
                              <div className="flex flex-col gap-2">
                                <div className="flex items-center gap-2">
                                  <div className="relative flex-1">
                                    <ImageIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                    <input
                                      type="text"
                                      placeholder={t('smartImport.pasteImagePlaceholder', 'Paste (Ctrl+V) image or type URL...')}
                                      value={item.content?.imageUrl || ''}
                                      onChange={e => {
                                         const next = [...smartImportParsedData];
                                         next[idx] = { ...item, content: { ...item.content, text: item.content?.text || '', imageUrl: e.target.value } };
                                         setSmartImportParsedData(next);
                                      }}
                                      onPaste={e => handlePasteImage(e, url => {
                                         const next = [...smartImportParsedData];
                                         next[idx] = { ...item, content: { ...item.content, text: item.content?.text || '', imageUrl: url } };
                                         setSmartImportParsedData(next);
                                      })}
                                      className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-indigo-500 transition-colors"
                                    />
                                  </div>
                                </div>
                                {item.content?.imageUrl && (
                                  <div className="mt-2 p-2 border border-slate-200 rounded-xl bg-slate-50 inline-block w-fit">
                                    <img src={item.content.imageUrl} alt="Preview" className="max-h-32 object-contain rounded-lg border border-slate-200 bg-white shadow-sm" referrerPolicy="no-referrer" />
                                  </div>
                                )}
                              </div>
                            </div>
                            
                            {(item.type === QuestionType.SINGLE_CHOICE || item.type === QuestionType.MULTIPLE_CHOICE) && item.options && item.options.length > 0 && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                                {item.options.map((opt: any, optIdx: number) => {
                                  let isCorrect = false;
                                  if (item.type === QuestionType.SINGLE_CHOICE && item.correctAnswer === opt.id) isCorrect = true;
                                  if (item.type === QuestionType.MULTIPLE_CHOICE && Array.isArray(item.correctAnswer) && item.correctAnswer.includes(opt.id)) isCorrect = true;
                                  
                                  return (
                                    <div key={opt.id} className={`flex items-start gap-2 p-2 rounded-xl text-sm border shadow-sm transition-colors ${isCorrect ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-slate-100 bg-slate-50 text-slate-600'}`}>
                                      <button 
                                        type="button"
                                        onClick={() => {
                                          const next = [...smartImportParsedData];
                                          if (item.type === QuestionType.SINGLE_CHOICE) {
                                            next[idx] = { ...item, correctAnswer: opt.id };
                                          } else {
                                              let arr = Array.isArray(item.correctAnswer) ? [...item.correctAnswer] : [];
                                              if (arr.includes(opt.id)) arr = arr.filter(a => a !== opt.id);
                                              else arr.push(opt.id);
                                              next[idx] = { ...item, correctAnswer: arr };
                                          }
                                          setSmartImportParsedData(next);
                                        }}
                                        className={`mt-1 shrink-0 flex items-center justify-center rounded-sm w-4 h-4 border ${isCorrect ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 bg-white'}`}
                                      >
                                          {isCorrect && <Check className="w-3 h-3" />}
                                      </button>
                                      <div className="flex-1 min-w-0">
                                        <div className="font-bold text-xs text-slate-500 mb-1">Option {opt.id}</div>
                                        <textarea
                                          value={opt.text || ''}
                                          onChange={(e) => {
                                            const next = [...smartImportParsedData];
                                            const nextOpts = [...(item.options || [])];
                                            nextOpts[optIdx] = { ...opt, text: e.target.value };
                                            next[idx] = { ...item, options: nextOpts };
                                            setSmartImportParsedData(next);
                                          }}
                                          className="w-full bg-transparent border-none outline-none resize-none overflow-hidden"
                                          rows={Math.max(1, (opt.text || '').split('\n').length)}
                                        />
                                        <div className="mt-2 flex items-center gap-2">
                                          <div className="relative flex-1">
                                            <ImageIcon className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                                            <input
                                              type="url"
                                              value={opt.imageUrl || ''}
                                              onChange={e => {
                                                const next = [...smartImportParsedData];
                                                const nextOpts = [...(item.options || [])];
                                                nextOpts[optIdx] = { ...opt, imageUrl: e.target.value };
                                                next[idx] = { ...item, options: nextOpts };
                                                setSmartImportParsedData(next);
                                              }}
                                              onPaste={e => handlePasteImage(e, url => {
                                                const next = [...smartImportParsedData];
                                                const nextOpts = [...(item.options || [])];
                                                nextOpts[optIdx] = { ...opt, imageUrl: url };
                                                next[idx] = { ...item, options: nextOpts };
                                                setSmartImportParsedData(next);
                                              })}
                                              className="w-full pl-7 pr-3 py-1 bg-white/50 border border-slate-200 rounded-lg text-xs outline-none focus:border-indigo-500 transition-colors"
                                              placeholder={t('smartImport.imageUrlPlaceholder', 'Image URL or paste (Ctrl+V)')}
                                            />
                                          </div>
                                        </div>
                                        {opt.imageUrl && (
                                          <div className="relative mt-2 p-1 border border-slate-100 rounded-lg bg-white w-fit">
                                            <img src={opt.imageUrl} alt="Opt Preview" className="h-16 object-contain rounded border border-slate-100 shadow-sm" referrerPolicy="no-referrer" />
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                            
                            {item.type === QuestionType.TRUE_FALSE && (
                               <div className="flex gap-2">
                                  <button 
                                    onClick={() => {
                                      const next = [...smartImportParsedData];
                                      next[idx] = { ...item, correctAnswer: true };
                                      setSmartImportParsedData(next);
                                    }}
                                    className={`p-3 rounded-xl text-sm border shadow-sm transition-colors text-left font-bold ${item.correctAnswer === true || item.correctAnswer === 'true' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-slate-100 bg-slate-50 text-slate-600 hover:bg-slate-100'}`}>
                                    {(item.correctAnswer === true || item.correctAnswer === 'true') && <Check className="w-4 h-4 inline-block mr-1 text-emerald-500" />}
                                    {t('common.true', 'True')}
                                  </button>
                                  <button 
                                    onClick={() => {
                                      const next = [...smartImportParsedData];
                                      next[idx] = { ...item, correctAnswer: false };
                                      setSmartImportParsedData(next);
                                    }}
                                    className={`p-3 rounded-xl text-sm border shadow-sm transition-colors text-left font-bold ${item.correctAnswer === false || item.correctAnswer === 'false' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-slate-100 bg-slate-50 text-slate-600 hover:bg-slate-100'}`}>
                                    {(item.correctAnswer === false || item.correctAnswer === 'false') && <Check className="w-4 h-4 inline-block mr-1 text-emerald-500" />}
                                    {t('common.false', 'False')}
                                  </button>
                               </div>
                            )}

                            {item.type === QuestionType.FILL_BLANK && (
                               <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-sm">
                                  <div className="font-bold text-slate-500 mb-1">{t('question.acceptedAnswers', 'Accepted Answers')}:</div>
                                  <div className="flex flex-wrap gap-2">
                                    {Array.isArray(item.correctAnswer) ? item.correctAnswer.map((ans: string, i: number) => (
                                      <span key={i} className="px-3 py-1 bg-white border border-slate-200 rounded-lg shadow-sm text-slate-700">{ans}</span>
                                    )) : (
                                      <span className="px-3 py-1 bg-white border border-slate-200 rounded-lg shadow-sm text-slate-700">{String(item.correctAnswer)}</span>
                                    )}
                                  </div>
                                </div>
                            )}

                            {item.explanation !== undefined && (
                              <div className={`mt-4 p-4 rounded-xl border flex flex-col gap-4 text-sm ${item.isGeminiAnswer ? 'bg-purple-50 border-purple-100' : 'bg-blue-50 border-blue-100'}`}>
                                <div className="flex gap-3">
                                  {item.isGeminiAnswer ? <Wand2 className="w-5 h-5 text-purple-600 shrink-0" /> : <FileText className="w-5 h-5 text-blue-600 shrink-0" />}
                                  <div className="flex-1">
                                    <p className={`font-bold mb-2 ${item.isGeminiAnswer ? 'text-purple-900' : 'text-blue-900'}`}>
                                      {item.isGeminiAnswer ? t('smartImport.geminiDeduced', 'Gemini AI deduced this answer') : t('smartImport.fromDocument', 'From Document')}
                                    </p>
                                    <textarea
                                      value={item.explanation || ''}
                                      onChange={e => {
                                         const next = [...smartImportParsedData];
                                         next[idx] = { ...item, explanation: e.target.value };
                                         setSmartImportParsedData(next);
                                      }}
                                      className={`w-full p-3 rounded-lg border outline-none transition-colors border-dashed bg-white/60 resize-y whitespace-pre-wrap ${item.isGeminiAnswer ? 'border-purple-300 focus:border-purple-600 text-purple-800' : 'border-blue-300 focus:border-blue-600 text-blue-800'}`}
                                      rows={2}
                                      placeholder={t('question.explanationPlaceholder', 'Explanation...')}
                                    />
                                  </div>
                                </div>

                                {item.hints && item.hints.length > 0 && (
                                  <div className="pt-3 border-t border-slate-200/50 space-y-3">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1.5 px-1">
                                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                                      {t('smartImport.extractedHints', 'Extracted Hints')}
                                    </p>
                                    <div className="space-y-2">
                                      {item.hints.map((hint: string, hIdx: number) => (
                                        <div key={hIdx} className="flex gap-3 items-start group/hint">
                                          <span className="text-[10px] font-bold text-slate-300 mt-1 min-w-[12px]">{hIdx + 1}</span>
                                          <textarea
                                            value={hint || ''}
                                            onChange={e => {
                                              const next = [...smartImportParsedData];
                                              const nextHints = [...(item.hints || [])];
                                              nextHints[hIdx] = e.target.value;
                                              next[idx] = { ...item, hints: nextHints };
                                              setSmartImportParsedData(next);
                                            }}
                                            className="flex-1 p-2 bg-white/40 border border-transparent hover:border-indigo-100 focus:border-indigo-300 focus:bg-white rounded-lg text-xs text-slate-600 outline-none transition-all resize-none overflow-hidden"
                                            rows={1}
                                            onKeyDown={e => {
                                              // Auto-resize
                                              const target = e.target as HTMLTextAreaElement;
                                              target.style.height = 'auto';
                                              target.style.height = `${target.scrollHeight}px`;
                                            }}
                                          />
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="p-3 align-top pt-4">
                          <span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 font-bold text-xs whitespace-nowrap shadow-sm border border-slate-200">
                            {item.type?.replace('_', ' ')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            </div>
          )}
        </div>
      </motion.div>

      <AnimatePresence>
        {confirmDialog.isOpen && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setConfirmDialog(d => ({ ...d, isOpen: false }))} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-sm bg-white rounded-2xl shadow-2xl p-6">
              <h3 className="text-xl font-bold text-slate-800 mb-2">{confirmDialog.title}</h3>
              <p className="text-slate-600 mb-6">{confirmDialog.message}</p>
              <div className="flex gap-3">
                <button onClick={() => setConfirmDialog(d => ({ ...d, isOpen: false }))} className="flex-1 py-2.5 px-4 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer">
                  Cancel
                </button>
                <button onClick={() => { confirmDialog.onConfirm(); setConfirmDialog(d => ({ ...d, isOpen: false })); }} className="flex-1 py-2.5 px-4 rounded-xl font-bold text-white bg-red-600 hover:bg-red-700 transition-colors shadow-lg shadow-red-500/20 cursor-pointer">
                  Confirm
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
