import React, { useState, useMemo, useEffect } from 'react';
import { X, Sparkles, BrainCircuit, Activity, Calculator, ChevronRight, CheckCircle, AlertCircle, Info, PieChart, Layers, ListChecks, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { QuestionCategory, QuestionLevel, QuestionSkill, TestBlueprintRule } from '../../types';
import { buildHierarchicalList } from '../../lib/utils';
import { useTranslation } from 'react-i18next';

// Helper to get all descendant IDs including self
const getAllDescendantIds = <T extends { id: string; parentId?: string | null }>(items: T[], targetId: string): string[] => {
  const ids = [targetId];
  const children = items.filter(i => i.parentId === targetId);
  children.forEach(child => {
    ids.push(...getAllDescendantIds(items, child.id));
  });
  return ids;
};

// UUID generator for rules
const generateId = () => Math.random().toString(36).substring(2, 10);

interface Props {
  categories: QuestionCategory[];
  levels: QuestionLevel[];
  skills: QuestionSkill[];
  onClose: () => void;
  onSave: (data: { name: string; description: string; rules: TestBlueprintRule[] }) => Promise<void>;
}

export function SmartBlueprintModal({ categories, levels, skills, onClose, onSave }: Props) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [totalQuestions, setTotalQuestions] = useState(20);
  
  // Selection states
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<Set<string>>(new Set());
  const [selectedSkillIds, setSelectedSkillIds] = useState<Set<string>>(new Set());
  const [selectedLevelIds, setSelectedLevelIds] = useState<Set<string>>(new Set());
  
  // Search states for filters
  const [catSearch, setCatSearch] = useState('');
  const [skillSearch, setSkillSearch] = useState('');

  const [viewMode, setViewMode] = useState<'config' | 'preview'>('config');
  const [isSaving, setIsSaving] = useState(false);
  const [previewRules, setPreviewRules] = useState<TestBlueprintRule[]>([]);

  const hierarchicalCategories = useMemo(() => buildHierarchicalList(categories), [categories]);
  const hierarchicalSkills = useMemo(() => buildHierarchicalList(skills), [skills]);

  // Filtered lists for search
  const filteredCategories = useMemo(() => {
    if (!catSearch.trim()) return hierarchicalCategories;
    const q = catSearch.toLowerCase();
    return hierarchicalCategories.filter(c => c.name.toLowerCase().includes(q));
  }, [hierarchicalCategories, catSearch]);

  const filteredSkills = useMemo(() => {
    if (!skillSearch.trim()) return hierarchicalSkills;
    const q = skillSearch.toLowerCase();
    return hierarchicalSkills.filter(s => s.name.toLowerCase().includes(q));
  }, [hierarchicalSkills, skillSearch]);

  const generateMatrix = () => {
    if (selectedCategoryIds.size === 0 && selectedSkillIds.size === 0) return;
    
    const rules: TestBlueprintRule[] = [];
    const baseUnits: { categoryId?: string, skillId?: string }[] = [];

    // Include both skills and categories as base units for distribution (skills first as requested)
    selectedSkillIds.forEach(id => baseUnits.push({ skillId: id }));
    selectedCategoryIds.forEach(id => baseUnits.push({ categoryId: id }));

    if (baseUnits.length === 0) return;

    const perUnit = Math.floor(totalQuestions / baseUnits.length);
    const remainder = totalQuestions % baseUnits.length;
    const activeLevels = Array.from(selectedLevelIds);
    
    baseUnits.forEach((unit, idx) => {
      let qty = perUnit + (idx < remainder ? 1 : 0);
      if (qty <= 0) return;

      if (activeLevels.length > 0) {
        const perLvl = Math.floor(qty / activeLevels.length);
        const lvlRemainder = qty % activeLevels.length;

        activeLevels.forEach((lid, lidx) => {
          const lQty = perLvl + (lidx < lvlRemainder ? 1 : 0);
          if (lQty > 0) {
            rules.push({
              id: generateId(),
              categoryId: unit.categoryId || null,
              skillId: unit.skillId || null,
              levelId: lid,
              quantity: lQty
            });
          }
        });
      } else {
        // No specific level selected -> Default to any level
        rules.push({
          id: generateId(),
          categoryId: unit.categoryId || null,
          skillId: unit.skillId || null,
          levelId: null,
          quantity: qty
        });
      }
    });

    setPreviewRules(rules);
    setViewMode('preview');
  };

  const handleSaveMatrixFinal = async () => {
    if (!name.trim() || previewRules.length === 0) return;
    setIsSaving(true);
    try {
      await onSave({
        name,
        description,
        rules: previewRules
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateRuleQty = (id: string, qty: number) => {
    setPreviewRules(prev => prev.map(r => r.id === id ? { ...r, quantity: Math.max(1, qty) } : r));
  };

  const handleDeleteRule = (id: string) => {
    setPreviewRules(prev => prev.filter(r => r.id !== id));
  };

  const handleToggleCategory = (id: string) => {
    const descendantIds = getAllDescendantIds(categories, id);
    const next = new Set(selectedCategoryIds);
    const isSelecting = !next.has(id);

    if (isSelecting) {
      descendantIds.forEach(did => next.add(did));
    } else {
      descendantIds.forEach(did => next.delete(did));
    }
    setSelectedCategoryIds(next);
  };

  const handleToggleSkill = (id: string) => {
    const descendantIds = getAllDescendantIds(skills, id);
    const next = new Set(selectedSkillIds);
    const isSelecting = !next.has(id);

    if (isSelecting) {
      descendantIds.forEach(did => next.add(did));
    } else {
      descendantIds.forEach(did => next.delete(did));
    }
    setSelectedSkillIds(next);
  };

  const handleToggleLevel = (id: string) => {
    const next = new Set(selectedLevelIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedLevelIds(next);
  };

  const evaluation = useMemo(() => {
    const currentRules = previewRules; 
    if (currentRules.length === 0) return null;

    const total = currentRules.reduce((sum, r) => sum + r.quantity, 0);
    const catCount = new Set(currentRules.map(r => r.categoryId).filter(Boolean)).size;
    const skillCount = new Set(currentRules.map(r => r.skillId).filter(Boolean)).size;
    const levelCount = new Set(currentRules.map(r => r.levelId).filter(Boolean)).size;

    const skillDistribution: Record<string, number> = {};
    currentRules.forEach(r => {
      const key = r.skillId || 'unspecified';
      skillDistribution[key] = (skillDistribution[key] || 0) + r.quantity;
    });

    const maxSkillVal = Math.max(...Object.values(skillDistribution));
    const isHighlyConcentrated = maxSkillVal > total * 0.4 && Object.keys(skillDistribution).length > 2;

    return {
      total,
      catCount,
      skillCount,
      levelCount,
      isHighlyConcentrated,
      diversityScore: Math.min(100, (catCount * 20) + (skillCount * 10) + (levelCount * 10))
    };
  }, [previewRules]);

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative bg-white rounded-3xl shadow-2xl w-[95vw] h-[95vh] max-w-[1600px] flex flex-col z-10 overflow-hidden border border-white/20"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-indigo-50 to-white shrink-0">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-800">{t('blueprint.newSmart', 'New Blueprint Smart')}</h3>
                <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider">{t('blueprint.aiPowered', 'AI-Powered Matrix Configuration')}</p>
              </div>
            </div>

            <div className="hidden md:flex items-center bg-slate-100/50 rounded-xl p-1 border border-slate-200/50">
              <button 
                onClick={() => setViewMode('config')}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${viewMode === 'config' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${viewMode === 'config' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-600'}`}>1</div>
                {t('blueprint.setupScope', 'Setup Scope')}
              </button>
              <div className="w-4 h-px bg-slate-200 mx-1"></div>
              <button 
                onClick={() => {
                   if (selectedCategoryIds.size > 0 || selectedSkillIds.size > 0) {
                     generateMatrix();
                   }
                }}
                disabled={selectedCategoryIds.size === 0 && selectedSkillIds.size === 0}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${viewMode === 'preview' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700 disabled:opacity-50'}`}
              >
                <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${viewMode === 'preview' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-600'}`}>2</div>
                {t('blueprint.reviewMatrix', 'Review Matrix')}
              </button>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
          {/* Main Controls - Left Side */}
          <div className="flex-1 flex flex-col p-6 gap-6 overflow-hidden">
             {viewMode === 'config' ? (
               <>
                 {/* General Info */}
                 <section className="space-y-4 shrink-0">
                     <div className="flex items-center gap-2 mb-2">
                       <Layers className="w-5 h-5 text-indigo-600" />
                       <h4 className="font-bold text-slate-800">{t('blueprint.basicInformation', 'Basic Information')}</h4>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-600 ml-1">{t('blueprint.matrixName', 'Matrix Name *')}</label>
                        <input 
                          required 
                          value={name} 
                          onChange={e => setName(e.target.value)}
                          placeholder={t('blueprint.namePlaceholder', 'e.g. Midterm Template A')}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:bg-white focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-medium"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-600 ml-1">{t('blueprint.totalQuestions', 'Total Questions')}</label>
                        <div className="relative">
                          <input 
                            type="number" 
                            min={1} 
                            value={totalQuestions} 
                            onChange={e => setTotalQuestions(Number(e.target.value))}
                            className="w-full pl-3 pr-10 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:bg-white focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-bold text-indigo-600"
                          />
                          <Calculator className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-600 ml-1">{t('blueprint.description', 'Description')}</label>
                        <input 
                          type="text"
                          value={description} 
                          onChange={e => setDescription(e.target.value)}
                          placeholder={t('blueprint.descriptionPlaceholder', 'What is this used for?')}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:bg-white focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-medium"
                        />
                      </div>
                    </div>
                 </section>

                 {/* Selection Selectors */}
                 <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0">
                    {/* Categories */}
                    <div className="flex flex-col min-h-0">
                       <div className="flex items-center justify-between shrink-0 mb-3">
                         <span className="text-sm font-bold text-slate-800 flex items-center gap-2">
                           <Layers className="w-4 h-4 text-amber-500" /> {t('category.categories', 'Categories')}
                         </span>
                         <span className="text-[10px] font-bold text-slate-400">{selectedCategoryIds.size} {t('common.selected', 'Selected')}</span>
                       </div>
                       <div className="relative mb-3 shrink-0">
                         <input 
                            type="text" 
                            value={catSearch} 
                            onChange={e => setCatSearch(e.target.value)}
                            placeholder={t('category.searchCategories', 'Search categories...')}
                            className="w-full pl-9 pr-3 py-2 bg-slate-100 border-none rounded-xl text-xs outline-none focus:ring-2 focus:ring-amber-500/20"
                         />
                         <SearchIcon className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                       </div>
                       <div className="flex-1 bg-slate-50 rounded-2xl p-2 border border-slate-200 overflow-y-auto scrollbar-thin space-y-0.5">
                          {filteredCategories.map(c => (
                            <button 
                              key={c.id} 
                              onClick={() => handleToggleCategory(c.id)}
                              className={`w-full text-left px-3 py-2 rounded-xl text-sm transition-all flex items-center justify-between group ${selectedCategoryIds.has(c.id) ? 'bg-amber-500 text-white shadow-md shadow-amber-500/20' : 'hover:bg-amber-50 text-slate-600'}`}
                              style={{ paddingLeft: `${12 + (c.depth * 16)}px` }}
                            >
                              <div className="flex items-center gap-2 truncate">
                                {c.depth > 0 && (
                                  <span className={`text-[10px] font-bold ${selectedCategoryIds.has(c.id) ? 'text-amber-200' : 'text-slate-300'}`}>
                                    └
                                  </span>
                                )}
                                <span className={`truncate ${c.depth === 0 ? 'font-bold' : 'font-medium opacity-90'}`}>{c.name}</span>
                              </div>
                              {selectedCategoryIds.has(c.id) && <CheckCircle className="w-4 h-4 shrink-0" />}
                            </button>
                          ))}
                          {filteredCategories.length === 0 && <div className="text-center py-4 text-xs text-slate-400">{t('category.noCategoriesFound', 'No categories found')}</div>}
                       </div>
                    </div>

                    {/* Skills */}
                    <div className="flex flex-col min-h-0">
                       <div className="flex items-center justify-between shrink-0 mb-3">
                         <span className="text-sm font-bold text-slate-800 flex items-center gap-2">
                           <BrainCircuit className="w-4 h-4 text-indigo-500" /> {t('skill.skills', 'Skills')}
                         </span>
                         <span className="text-[10px] font-bold text-slate-400">{selectedSkillIds.size} {t('common.selected', 'Selected')}</span>
                       </div>
                       <div className="relative mb-3 shrink-0">
                         <input 
                            type="text" 
                            value={skillSearch} 
                            onChange={e => setSkillSearch(e.target.value)}
                            placeholder={t('skill.searchSkills', 'Search skills...')}
                            className="w-full pl-9 pr-3 py-2 bg-slate-100 border-none rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-500/20"
                         />
                         <SearchIcon className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                       </div>
                       <div className="flex-1 bg-slate-50 rounded-2xl p-2 border border-slate-200 overflow-y-auto scrollbar-thin space-y-0.5 font-sans">
                          {filteredSkills.map(s => (
                            <button 
                              key={s.id} 
                              onClick={() => handleToggleSkill(s.id)}
                              className={`w-full text-left px-3 py-2 rounded-xl text-sm transition-all flex items-center justify-between group ${selectedSkillIds.has(s.id) ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/20' : 'hover:bg-indigo-50 text-slate-600'}`}
                              style={{ paddingLeft: `${12 + (s.depth * 16)}px` }}
                            >
                              <div className="flex items-center gap-2 truncate">
                                {s.depth > 0 && (
                                  <span className={`text-[10px] font-bold ${selectedSkillIds.has(s.id) ? 'text-indigo-200' : 'text-slate-300'}`}>
                                    └
                                  </span>
                                )}
                                <span className={`truncate ${s.depth === 0 ? 'font-bold underline decoration-indigo-200 underline-offset-4' : 'font-medium opacity-90'}`}>{s.name}</span>
                              </div>
                              {selectedSkillIds.has(s.id) && <CheckCircle className="w-4 h-4 shrink-0" />}
                            </button>
                          ))}
                          {filteredSkills.length === 0 && <div className="text-center py-4 text-xs text-slate-400">{t('skill.noSkillsFound', 'No skills found')}</div>}
                       </div>
                    </div>

                    {/* Levels */}
                    <div className="flex flex-col min-h-0">
                       <div className="flex items-center justify-between shrink-0 mb-3">
                         <span className="text-sm font-bold text-slate-800 flex items-center gap-2">
                           <Activity className="w-4 h-4 text-emerald-500" /> {t('level.levels', 'Levels')}
                         </span>
                         <span className="text-[10px] font-bold text-slate-400">{selectedLevelIds.size} {t('common.selected', 'Selected')}</span>
                       </div>
                       <div className="h-[36px] shrink-0 mb-3 hidden lg:block"></div> {/* Spacer to align with search inputs */}
                       <div className="flex-1 bg-slate-50 rounded-2xl p-2 border border-slate-200 overflow-y-auto scrollbar-thin space-y-1">
                          {levels.map(l => (
                            <button 
                              key={l.id} 
                              onClick={() => handleToggleLevel(l.id)}
                              className={`w-full text-left px-3 py-2 rounded-xl text-sm transition-all flex items-center justify-between ${selectedLevelIds.has(l.id) ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20' : 'hover:bg-slate-200 text-slate-600'}`}
                            >
                              <span className="truncate">{l.name}</span>
                              {selectedLevelIds.has(l.id) && <CheckCircle className="w-4 h-4" />}
                            </button>
                          ))}
                          {levels.length === 0 && <div className="text-center py-4 text-xs text-slate-400">{t('level.noLevelsFound', 'No levels found')}</div>}
                       </div>
                    </div>
                 </section>
               </>
             ) : (
               <div className="flex-1 flex flex-col min-h-0 space-y-6">
                 <div className="flex items-center justify-between shrink-0">
                    <div>
                      <div className="flex items-center gap-3">
                        <h4 className="text-lg font-bold text-slate-800">{t('blueprint.reviewMatrixStructure', 'Review Matrix Structure')}</h4>
                        <span className="px-2.5 py-0.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-black border border-indigo-100">
                          {t('common.total', 'Total')}: {previewRules.reduce((sum, r) => sum + r.quantity, 0)} {t('blueprint.qs', 'Qs')}
                        </span>
                      </div>
                      <p className="text-sm text-slate-500 mt-1">{t('blueprint.fineTuneDistribution', 'Fine-tune the distribution before finalizing the blueprint.')}</p>
                    </div>
                 </div>

                 <div className="flex-1 overflow-y-auto scrollbar-thin space-y-3 pb-6">
                    {previewRules.map((rule, idx) => {
                       const cat = categories.find(c => c.id === rule.categoryId);
                       const skill = skills.find(s => s.id === rule.skillId);
                       const level = levels.find(l => l.id === rule.levelId);
                       
                       return (
                         <motion.div 
                           key={rule.id}
                           initial={{ opacity: 0, x: -10 }}
                           animate={{ opacity: 1, x: 0 }}
                           transition={{ delay: idx * 0.03 }}
                           className="flex flex-col sm:flex-row items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100 hover:border-indigo-200 hover:bg-white transition-all group shadow-sm hover:shadow-md"
                         >
                            <span className="text-xs font-black text-slate-300 w-6">{idx + 1}.</span>
                            
                            <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3">
                               <div className="bg-white px-3 py-2 rounded-xl border border-slate-200 text-center flex flex-col justify-center">
                                  <span className="text-[10px] text-slate-400 font-bold uppercase">{t('category.category', 'Category')}</span>
                                  <span className="text-xs font-bold text-slate-700 truncate">{cat?.name || t('category.anyCategory', 'Any Category')}</span>
                               </div>
                               <div className="bg-white px-3 py-2 rounded-xl border border-slate-200 text-center flex flex-col justify-center">
                                  <span className="text-[10px] text-slate-400 font-bold uppercase">{t('skill.skill', 'Skill')}</span>
                                  <span className="text-xs font-bold text-slate-700 truncate">{skill?.name || t('category.anySkill', 'Any Skill')}</span>
                               </div>
                               <div className="bg-white px-3 py-2 rounded-xl border border-slate-200 text-center flex flex-col justify-center">
                                  <span className="text-[10px] text-slate-400 font-bold uppercase">{t('level.level', 'Level')}</span>
                                  <span className="text-xs font-bold text-slate-700 truncate">{level?.name || t('category.anyLevel', 'Any Level')}</span>
                               </div>
                            </div>

                            <div className="flex items-center gap-3">
                               <span className="text-xs font-bold text-slate-500 uppercase">{t('common.qty', 'Qty')}:</span>
                               <input 
                                 type="number" 
                                 min={1} 
                                 value={rule.quantity}
                                 onChange={(e) => handleUpdateRuleQty(rule.id, Number(e.target.value))}
                                 className="w-16 px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-center font-bold text-indigo-600 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                               />
                               <button 
                                 onClick={() => handleDeleteRule(rule.id)}
                                 className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                               >
                                 <Trash2 className="w-4 h-4" />
                               </button>
                            </div>
                         </motion.div>
                       );
                    })}
                    {previewRules.length === 0 && (
                      <div className="text-center py-12 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200">
                         <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm">
                            <AlertCircle className="w-8 h-8 text-slate-300" />
                         </div>
                         <p className="text-slate-400 font-medium">{t('blueprint.noRulesGenerated', 'No rules generated. Please go back and select criteria.')}</p>
                      </div>
                    )}
                 </div>
               </div>
             )}
          </div>

          {/* Visualization / Evaluation - Right Side */}
          <div className="w-full md:w-[350px] bg-slate-50 border-l border-slate-100 flex flex-col p-6 overflow-y-auto scrollbar-thin">
             <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <PieChart className="w-5 h-5 text-indigo-600" />
                  <h4 className="font-bold text-slate-800 uppercase tracking-widest text-xs">{t('blueprint.structureEvaluation', 'Structure Evaluation')}</h4>
                </div>
                {viewMode === 'preview' && (
                  <span className="text-[10px] font-black bg-emerald-100 text-emerald-600 px-2 py-0.5 rounded-full">{t('blueprint.active', 'ACTIVE')}</span>
                )}
             </div>

             {evaluation ? (
               <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
                  {/* Diversity Score */}
                  <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 text-center space-y-3">
                     <div className="text-xs font-bold text-slate-400 uppercase">{t('blueprint.coverageScore', 'Coverage Score')}</div>
                     <div className="relative inline-flex items-center justify-center">
                        <svg className="w-24 h-24 transform -rotate-90">
                           <circle cx="48" cy="48" r="40" className="stroke-slate-100 fill-none" strokeWidth="8" />
                           <circle 
                              cx="48" cy="48" r="40" 
                              className="stroke-indigo-500 fill-none transition-all duration-1000 ease-out" 
                              strokeWidth="8" 
                              strokeDasharray={251.2} 
                              strokeDashoffset={251.2 - (251.2 * evaluation.diversityScore / 100)} 
                              strokeLinecap="round"
                           />
                        </svg>
                        <span className="absolute text-2xl font-black text-slate-800">{evaluation.diversityScore}%</span>
                     </div>
                  </div>

                  {/* Summary Counts */}
                  <div className="space-y-3">
                     <EvaluationMetric icon={<Layers className="w-4 h-4 text-amber-500"/>} label={t('category.categories', 'Categories')} value={evaluation.catCount} />
                     <EvaluationMetric icon={<BrainCircuit className="w-4 h-4 text-indigo-500"/>} label={t('blueprint.skillsIncluded', 'Skills Included')} value={evaluation.skillCount} />
                     <EvaluationMetric icon={<Activity className="w-4 h-4 text-emerald-500"/>} label={t('blueprint.levelsCoverage', 'Levels Coverage')} value={evaluation.levelCount} />
                     <EvaluationMetric icon={<ListChecks className="w-4 h-4 text-blue-500"/>} label={t('blueprint.generatedRules', 'Generated Rules')} value={previewRules.length} />
                  </div>

                  {/* Insights Section */}
                  <div className="bg-indigo-50/50 p-5 rounded-3xl border border-indigo-100 space-y-4">
                     <div className="flex items-center gap-2 text-indigo-700">
                        <Info className="w-4 h-4" />
                        <span className="text-xs font-bold uppercase">{t('blueprint.smartInsights', 'Smart Insights')}</span>
                     </div>
                     <div className="space-y-3">
                        {evaluation.total > 0 ? (
                           <>
                              <InsightItem 
                                 icon={<CheckCircle className="w-4 h-4 text-emerald-500"/>}
                                 text={t('blueprint.insightTotalItems', 'Matrix will generate {{total}} total items based on your balance rules.', { total: evaluation.total })}
                              />
                              {evaluation.isHighlyConcentrated ? (
                                 <InsightItem 
                                    icon={<AlertCircle className="w-4 h-4 text-amber-500"/>}
                                    text={t('blueprint.insightHighConcentration', 'Some skills have high question concentration. Consider expanding your selection for better coverage.')}
                                 />
                              ) : (
                                 <InsightItem 
                                    icon={<Sparkles className="w-4 h-4 text-indigo-500"/>}
                                    text={t('blueprint.insightBalanced', 'Balanced distribution detected across selected skill points.')}
                                 />
                              )}
                              {evaluation.levelCount === 0 && (
                                 <InsightItem 
                                    icon={<Info className="w-4 h-4 text-slate-400"/>}
                                    text={t('blueprint.insightNoLevels', 'No specific levels selected. Questions will be pulled from any available difficulty level.')}
                                 />
                              )}
                           </>
                        ) : (
                           <p className="text-xs text-slate-500 italic">{t('blueprint.selectCriteriaToGenerate', 'Select criteria to generate evaluation...')}</p>
                        )}
                     </div>
                  </div>
               </div>
             ) : (
               <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-4 opacity-50">
                  <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center">
                    <Activity className="w-8 h-8 text-slate-300" />
                  </div>
                  <p className="text-sm font-medium text-slate-400">{t('blueprint.selectCategoriesAnalyze', 'Select categories or skills to analyze the blueprint structure')}</p>
               </div>
             )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-white flex items-center justify-between shrink-0">
           <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{t('blueprint.selectedScope', 'Selected Scope:')}</span>
              <div className="flex items-center gap-1.5">
                 <span className="px-2 py-1 bg-amber-50 text-amber-600 rounded-md text-[10px] font-black border border-amber-100">{selectedCategoryIds.size} {t('common.cat', 'Cat')}</span>
                 <span className="px-2 py-1 bg-indigo-50 text-indigo-600 rounded-md text-[10px] font-black border border-indigo-100">{selectedSkillIds.size} {t('common.skill', 'Skill')}</span>
                 <span className="px-2 py-1 bg-emerald-50 text-emerald-600 rounded-md text-[10px] font-black border border-emerald-100">{selectedLevelIds.size} {t('common.lvl', 'Lvl')}</span>
              </div>
           </div>
           
           <div className="flex gap-3">
              <button 
                onClick={onClose}
                className="px-6 py-2.5 text-slate-500 hover:bg-slate-100 font-bold rounded-xl transition-colors"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              
              {viewMode === 'config' ? (
                <button 
                  disabled={!name.trim() || (selectedCategoryIds.size === 0 && selectedSkillIds.size === 0)}
                  onClick={generateMatrix}
                  className="px-8 py-2.5 bg-indigo-600 text-white font-bold rounded-xl shadow-lg shadow-indigo-500/20 hover:bg-indigo-700 disabled:opacity-50 disabled:shadow-none transition-all flex items-center gap-2"
                >
                  {t('blueprint.nextStep', 'Next Step')} <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <>
                  <button 
                    onClick={() => setViewMode('config')}
                    className="px-6 py-2.5 text-indigo-600 hover:bg-indigo-50 border border-indigo-100 font-bold rounded-xl transition-colors shrink-0 flex items-center gap-2"
                  >
                     <ChevronRight className="w-4 h-4 rotate-180" /> {t('common.back', 'Back')}
                  </button>
                  <button 
                    disabled={previewRules.length === 0 || isSaving}
                    onClick={handleSaveMatrixFinal}
                    className="px-8 py-2.5 bg-emerald-600 text-white font-bold rounded-xl shadow-lg shadow-emerald-500/20 hover:bg-emerald-700 disabled:opacity-50 disabled:shadow-none transition-all flex items-center gap-2 shrink-0"
                  >
                    {isSaving ? <Activity className="w-4 h-4 animate-spin" /> : <SaveIcon className="w-4 h-4" />}
                    {t('blueprint.confirmSaveBlueprint', 'Confirm & Save Blueprint')}
                  </button>
                </>
              )}
           </div>
        </div>
      </motion.div>
    </div>
  );
}

function SearchIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg 
      {...props} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
    >
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function SaveIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg 
      {...props} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
    >
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
      <polyline points="17 21 17 13 7 13 7 21" />
      <polyline points="7 3 7 8 15 8" />
    </svg>
  );
}

function EvaluationMetric({ icon, label, value }: { icon: React.ReactNode, label: string, value: number }) {
  return (
    <div className="flex items-center justify-between p-3 bg-white border border-slate-100 rounded-2xl shadow-sm">
      <div className="flex items-center gap-3">
         <div className="p-2 bg-slate-50 rounded-xl">{icon}</div>
         <span className="text-sm font-bold text-slate-600">{label}</span>
      </div>
      <span className="text-base font-black text-slate-800">{value}</span>
    </div>
  );
}

function InsightItem({ icon, text }: { icon: React.ReactNode, text: string }) {
  return (
    <div className="flex items-start gap-3">
       <div className="mt-0.5 shrink-0">{icon}</div>
       <p className="text-[11px] leading-relaxed font-medium text-slate-600">{text}</p>
    </div>
  );
}
