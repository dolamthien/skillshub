import React, { useState } from 'react';
import { X, CheckCircle, Trash2, Edit2, ChevronRight, ChevronLeft, ChevronDown, Check, FileJson, AlertCircle, Wand2, Loader2, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../lib/firebase';
import { writeBatch, doc, collection, serverTimestamp } from 'firebase/firestore';
import { GoogleGenAI, Type } from "@google/genai";
import { useTranslation } from 'react-i18next';

interface SmartCategoryImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export interface DraftCategory {
  _id: string; // Temporary ID
  name: string;
  description: string;
  parentId: string | null;
  _expanded?: boolean; // UI state
}

export const SmartCategoryImportModal: React.FC<SmartCategoryImportModalProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  const { t } = useTranslation();
  const { activeClientId } = useAuth();
  const [step, setStep] = useState<1 | 2>(1);
  const [jsonText, setJsonText] = useState('');
  const [draftCategories, setDraftCategories] = useState<DraftCategory[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [isParsing, setIsParsing] = useState(false);

  // Edit inline
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');

  if (!isOpen) return null;

  const handleParse = async () => {
    if (!jsonText.trim()) {
      toast.error("Please enter some text or JSON data.");
      return;
    }

    setIsParsing(true);
    try {
      let items: any[] = [];
      let isDirectJson = false;
      
      try {
        const trimmed = jsonText.trim();
        if ((trimmed.startsWith('[') && trimmed.endsWith(']')) || 
            (trimmed.startsWith('{') && trimmed.endsWith('}'))) {
          const parsedData = JSON.parse(trimmed);
          if (parsedData) {
            items = Array.isArray(parsedData) ? parsedData : [parsedData];
            isDirectJson = true;
          }
        }
      } catch (e) {
        // Not a direct JSON, let AI handle it
      }

      if (!isDirectJson) {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        const response = await ai.models.generateContent({
          model: "gemini-2.0-flash",
          contents: [{ role: 'user', parts: [{ text: `Convert the following unstructured data or catalog into a highly structured JSON hierarchy. 
          Raw Data: "${jsonText}"` }] }],
          config: {
            temperature: 0.1,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  description: { type: Type.STRING },
                  children: { 
                    type: Type.ARRAY,
                    items: { type: Type.OBJECT, properties: { name: { type: Type.STRING }, description: { type: Type.STRING } } } 
                  }
                },
                required: ["name", "description"]
              }
            },
            systemInstruction: `You are an expert taxonomist. Your task is to organize categories into a logical hierarchy.
            OUTPUT FORMAT: A JSON array of objects.
            EACH OBJECT: { "name": string, "description": string, "children": [ ...recursive objects... ] }
            RULES:
            1. Use professional, clear, and concise names for categories.
            2. Provide meaningful descriptions.
            3. Organize items into layers (Parent -> Sub -> Deep Sub) if the input implies it.
            4. Return ONLY valid JSON.`
          }
        });

        let rawText = response.text || '[]';
        if (rawText.startsWith('```')) {
          rawText = rawText.replace(/^```(?:json)?\n?/i, '').replace(/\n?```$/i, '').trim();
        }
        
        let parsed;
        try {
          parsed = JSON.parse(rawText);
        } catch (err) {
          console.warn("JSON parse error, attempting fallback cleanup...", err);
          const start = rawText.indexOf('[');
          const end = rawText.lastIndexOf(']');
          if (start !== -1 && end !== -1) {
            parsed = JSON.parse(rawText.substring(start, end + 1));
          } else {
            throw err;
          }
        }
        
        items = Array.isArray(parsed) ? parsed : [parsed];
      }

      const flatList: DraftCategory[] = [];
      
      const traverse = (nodes: any[], parentId: string | null = null) => {
        for (const node of nodes) {
          if (!node || typeof node !== 'object') continue;
          const id = 'draft_' + Math.random().toString(36).substring(2, 11);
          
          flatList.push({
            _id: id,
            name: node.name || node.title || 'Untitled Category',
            description: node.description || node.desc || '',
            parentId: parentId,
            _expanded: true
          });

          const children = node.children || node.childs || node.subCategories || node.items;
          if (Array.isArray(children)) {
            traverse(children, id);
          }
        }
      };

      traverse(items);

      if (flatList.length === 0) {
        throw new Error("No categories could be extracted from the input.");
      }

      setDraftCategories(flatList);
      setStep(2);
      toast.success("AI parsed and structured the categories!");
    } catch (err: any) {
      console.error("AI Parse Error:", err);
      toast.error(`Parsing failed: ${err.message}`);
    } finally {
      setIsParsing(false);
    }
  };

  const handleRemove = (id: string) => {
    const idsToRemove = new Set<string>();
    const gatherChildren = (parentId: string) => {
      draftCategories.forEach(s => {
        if (s.parentId === parentId) {
          idsToRemove.add(s._id);
          gatherChildren(s._id);
        }
      });
    };
    idsToRemove.add(id);
    gatherChildren(id);

    setDraftCategories(draftCategories.filter(s => !idsToRemove.has(s._id)));
  };

  const handleSaveEdit = () => {
    setDraftCategories(draftCategories.map(s => {
      if (s._id === editingId) {
        return { ...s, name: editName, description: editDescription };
      }
      return s;
    }));
    setEditingId(null);
  };

  const executeImport = async () => {
    if (draftCategories.length === 0) return;
    if (draftCategories.length > 500) {
      alert("Firestore batch limit is 500 records. Please reduce the number of categories to import.");
      return;
    }
    setIsImporting(true);

    try {
      await importImpl();
      toast.success(`Successfully imported ${draftCategories.length} categories.`);
      onSuccess();
      onClose();
      setStep(1);
      setJsonText('');
      setDraftCategories([]);
    } catch (err: any) {
      toast.error('Import failed: ' + err.message);
    } finally {
      setIsImporting(false);
    }
  };

  const importImpl = async () => {
    const batch = writeBatch(db);
    const idMap = new Map<string, string>();
    const categoriesCol = collection(db, 'categories');

    draftCategories.forEach(s => {
      const newRef = doc(categoriesCol);
      idMap.set(s._id, newRef.id);
    });

    draftCategories.forEach(s => {
      const parentId = s.parentId && idMap.has(s.parentId) ? idMap.get(s.parentId) : null;
      let payload: any = {
        name: s.name,
        description: s.description || '',
        parentId: parentId || null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      if (activeClientId) {
        payload.clientId = activeClientId;
      }
      const newId = idMap.get(s._id)!;
      batch.set(doc(db, 'categories', newId), payload);
    });

    await batch.commit();
  };

  const buildTree = (items: DraftCategory[], parentId: string | null = null, depth = 0): (DraftCategory & { depth: number })[] => {
    let result: (DraftCategory & { depth: number })[] = [];
    items.filter(i => i.parentId === parentId).forEach(item => {
      result.push({ ...item, depth });
      if (item._expanded) {
        result = result.concat(buildTree(items, item._id, depth + 1));
      }
    });
    return result;
  };

  const displayList = buildTree(draftCategories);

  const toggleExpand = (id: string) => {
    setDraftCategories(draftCategories.map(s => s._id === id ? { ...s, _expanded: !s._expanded } : s));
  };

  const hasChildren = (id: string) => draftCategories.some(s => s.parentId === id);

  const handleToggleAll = () => {
    const allExpanded = draftCategories.every(s => !hasChildren(s._id) || s._expanded);
    setDraftCategories(draftCategories.map(s => ({ ...s, _expanded: !allExpanded })));
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        {/* Header optimized for height */}
        <div className="flex justify-between items-center px-6 py-2 border-b border-slate-100 bg-white sticky top-0 z-10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-indigo-50 rounded-lg flex items-center justify-center shrink-0">
              <Wand2 className="w-4 h-4 text-indigo-600" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 border-r border-slate-200 pr-4 h-8 flex items-center">{t('smartImport.title', 'Smart Import')}</h3>
          </div>

          <div className="flex items-center gap-6">
            <StepIndicator step={1} currentStep={step} label={t('smartImport.stepInput', 'Input')} />
            <div className="w-6 h-px bg-slate-200" />
            <StepIndicator step={2} currentStep={step} label={t('smartImport.stepConfirm', 'Confirm')} />
          </div>

          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 md:px-8 md:py-4 bg-white">
          {step === 1 ? (
            <div className="max-w-4xl mx-auto flex flex-col h-full space-y-4">
              <div className="text-center space-y-2 shrink-0">
                <div className="inline-flex items-center justify-center w-12 h-12 bg-indigo-50 rounded-2xl text-indigo-600 mb-1 shadow-sm border border-indigo-100/50">
                  <Sparkles className="w-6 h-6 animate-pulse" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">{t('smartImport.aiCategoryArchitect', 'AI Category Architect')}</h2>
                <p className="text-slate-500 text-sm max-w-md mx-auto leading-relaxed">
                  {t('smartImport.aiCategoryArchitectDesc', 'Dán nội dung thô hoặc danh sách. AI sẽ phân tích và tổ chức thành cây danh mục chuẩn cho bạn.')}
                </p>
              </div>

              <div className="flex flex-col md:flex-row flex-1 min-h-0 gap-4 space-y-4 md:space-y-0">
                <div className="w-full md:w-1/3 flex flex-col space-y-3">
                  <div className="flex items-center gap-2 px-1 shrink-0">
                    <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full" />
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">{t('smartImport.patternInput', 'Pattern Input')}</label>
                  </div>
                  <div className="relative flex-1 flex flex-col min-h-[150px] md:min-h-[300px]">
                    <div className="absolute inset-0 bg-slate-50 border border-slate-200 rounded-2xl"></div>
                    <textarea
                      readOnly
                      className="relative flex-1 w-full bg-transparent p-5 text-sm font-mono text-slate-500 resize-none outline-none"
                      value={'Ex:\n- Tech (Software, IT)\n- Marketing (SEO, Content)\n- Sales (B2B, B2C)\n\nOR\n[\n  {\n    "name": "Tech",\n    "description": "...",\n    "childs": []\n  }\n]'}
                    />
                  </div>
                </div>

                <div className="w-full md:w-2/3 flex flex-col space-y-3">
                  <div className="flex justify-between items-center px-1 shrink-0">
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full" />
                      <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">{t('smartImport.knowledgeInput', 'Knowledge Input')}</label>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono uppercase tracking-widest bg-slate-50 px-2 py-0.5 rounded border border-slate-100 italic hidden sm:block">
                      {t('smartImport.supportFormat', 'Support: Raw Text / PDF / JSON')}
                    </span>
                  </div>
                  
                  <div className="relative group flex-1 flex flex-col min-h-[300px]">
                    <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500/10 to-blue-500/10 rounded-2xl blur opacity-25 group-focus-within:opacity-100 transition duration-1000 group-focus-within:duration-200"></div>
                    <textarea
                      className="relative flex-1 w-full p-5 text-sm font-mono border border-slate-200 rounded-2xl focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all resize-none outline-none shadow-sm bg-white"
                      placeholder={t('smartImport.pasteRawData', 'Paste your raw data here...')}
                      value={jsonText}
                      onChange={(e) => setJsonText(e.target.value)}
                    />
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-center gap-8 text-[11px] text-slate-400 font-bold pt-1 shrink-0 uppercase tracking-wider">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5 text-indigo-500" />
                    {t('smartImport.hierarchyDetection', 'Hierarchy Detection')}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5 text-indigo-500" />
                    {t('smartImport.aiDescriptions', 'AI Descriptions')}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5 text-indigo-500" />
                    {t('smartImport.logicalTaxonomy', 'Logical Taxonomy')}
                  </div>
                </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm flex flex-col h-full min-h-0">
              <div className="flex-1 overflow-auto bg-white relative">
                <table className="w-full text-left border-collapse border-separate border-spacing-0">
                  <thead className="sticky top-0 z-10 bg-slate-50/90 backdrop-blur-sm">
                    <tr className="text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-2.5 font-bold w-[90px] border-b border-slate-200">
                        <button 
                          onClick={handleToggleAll} 
                          title="Toggle All"
                          className="flex items-center gap-1 hover:text-slate-800 transition-colors"
                        >
                          <ChevronDown className="w-4 h-4 text-slate-500" />
                          <span>Toggle</span>
                        </button>
                      </th>
                      <th className="px-4 py-2.5 font-bold border-b border-slate-200">Category Name</th>
                      <th className="px-4 py-2.5 font-bold border-b border-slate-200">Description</th>
                      <th className="px-4 py-2.5 font-bold text-right w-[100px] border-b border-slate-200">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {draftCategories.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-slate-500 italic">
                          No categories to import.
                        </td>
                      </tr>
                    ) : (
                      displayList.map((node, index) => {
                        const isEditing = editingId === node._id;
                        const hasChild = hasChildren(node._id);
                        
                        return (
                          <tr key={node._id} className={`group transition-colors ${index % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'} hover:bg-indigo-50/30`}>
                            <td className="px-4 py-2" style={{ paddingLeft: `${(node.depth * 24) + 16}px` }}>
                              {hasChild ? (
                                <button onClick={() => toggleExpand(node._id)} className="p-1 hover:bg-slate-200 rounded cursor-pointer transition-colors">
                                  {node._expanded ? <ChevronDown className="w-4 h-4 text-slate-500" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
                                </button>
                              ) : (
                                <span className="inline-block w-6 text-slate-300 text-center text-xs">└</span>
                              )}
                            </td>
                            <td className="px-4 py-2">
                              {isEditing ? (
                                <input 
                                  autoFocus
                                  className="w-full text-sm border-b-2 border-indigo-500 focus:outline-none bg-indigo-50/50 px-2 py-1 rounded-t"
                                  value={editName}
                                  onChange={e => setEditName(e.target.value)}
                                />
                              ) : (
                                <span className="font-semibold text-slate-800 text-sm">{node.name}</span>
                              )}
                            </td>
                            <td className="px-4 py-2 text-sm text-slate-500 truncate max-w-[300px]">
                              {isEditing ? (
                                <input 
                                  className="w-full text-sm border-b-2 border-indigo-500 focus:outline-none bg-indigo-50/50 px-2 py-1 rounded-t"
                                  value={editDescription}
                                  onChange={e => setEditDescription(e.target.value)}
                                />
                              ) : (
                                <span title={node.description}>{node.description || <span className="text-slate-300 italic text-xs">No description</span>}</span>
                              )}
                            </td>
                            <td className="px-4 py-2 text-right">
                              {isEditing ? (
                                <div className="flex gap-1.5 justify-end">
                                  <button onClick={handleSaveEdit} className="text-green-600 hover:bg-green-50 p-1.5 rounded-lg transition-colors border border-green-100 shadow-sm" title="Save">
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                  <button onClick={() => setEditingId(null)} className="text-slate-400 hover:bg-slate-100 p-1.5 rounded-lg transition-colors border border-slate-100 shadow-sm" title="Cancel">
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex gap-1 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button 
                                    onClick={() => {
                                      setEditingId(node._id);
                                      setEditName(node.name);
                                      setEditDescription(node.description || '');
                                    }}
                                    className="text-indigo-600 hover:bg-indigo-50 p-1.5 rounded-lg transition-colors border border-indigo-50 shadow-sm" title="Edit"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button 
                                    onClick={() => handleRemove(node._id)}
                                    className="text-red-500 hover:bg-red-50 p-1.5 rounded-lg transition-colors border border-red-50 shadow-sm" title="Delete"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer optimized for height */}
        <div className="flex items-center justify-between px-6 py-2.5 bg-slate-50 border-t border-slate-100 shrink-0">
          {step === 2 ? (
            <button 
              type="button"
              onClick={() => setStep(1)}
              className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-200 bg-white border border-slate-200 rounded-xl transition-all shadow-sm active:scale-95"
            >
              <ChevronLeft className="w-4 h-4" />
              {t('common.back', 'Back')}
            </button>
          ) : <div />}
          
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-200 bg-white border border-slate-200 rounded-xl transition-all shadow-sm active:scale-95"
              disabled={isImporting || isParsing}
            >
              {t('common.cancel', 'Cancel')}
            </button>
            
            {step === 1 ? (
              <button
                type="button"
                onClick={handleParse}
                disabled={isParsing || !jsonText.trim()}
                className="px-8 py-2 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 rounded-xl shadow-lg shadow-indigo-500/20 transition-all active:scale-95 flex items-center gap-2"
              >
                {isParsing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t('smartImport.architectAnalyzing', 'Architect Analyzing...')}
                  </>
                ) : (
                  <>
                    {t('smartImport.analyzeAndStructure', 'Analyze & Structure')}
                    <Sparkles className="w-4 h-4" />
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={executeImport}
                disabled={isImporting || draftCategories.length === 0}
                className="flex items-center gap-2 px-8 py-2 text-sm font-bold text-white bg-green-600 hover:bg-green-700 rounded-xl shadow-lg shadow-green-500/20 transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none"
              >
                {isImporting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t('smartImport.importing', 'Importing...')}
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    {t('smartImport.finalizeImport', 'Finalize Import')} ({draftCategories.length})
                  </>
                )}
              </button>
            )}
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
    <div className="flex items-center gap-2">
      <div 
        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold transition-all border-2 ${
          isDone ? 'bg-green-600 border-green-600 text-white' : 
          isActive ? 'bg-white border-indigo-600 text-indigo-600 ring-4 ring-indigo-500/5' : 
          'bg-white border-slate-200 text-slate-400'
        }`}
      >
        {isDone ? <Check className="w-3 h-3" /> : step}
      </div>
      <span className={`text-[10px] font-bold uppercase tracking-[0.1em] ${isActive ? 'text-indigo-600' : 'text-slate-400'}`}>
        {label}
      </span>
    </div>
  );
};
