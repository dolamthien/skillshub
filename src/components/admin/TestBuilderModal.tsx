import toast from 'react-hot-toast';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { TestService } from '../../services/testService';
import { Question, QuestionCategory, QuestionLevel, QuestionSkill, QuestionTag, Test, TestBlueprint, QuestionType } from '../../types';
import { Save, X, LayoutDashboard, Calculator, ChevronRight, Shuffle, AlertCircle, Info, CheckCircle, RefreshCw, ArrowRight } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { buildHierarchicalList } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../../contexts/AuthContext';
import { useTranslation } from 'react-i18next';

interface Props {
  isOpen: boolean;
  questions: Question[];
  categories: QuestionCategory[];
  levels: QuestionLevel[];
  skills: QuestionSkill[];
  tags: QuestionTag[];
  initialBlueprint?: TestBlueprint | null;
  editingTest?: Test | null;
  onClose: () => void;
  onSaveSuccess?: () => void;
}

import { SearchableSelect } from '../ui/SearchableSelect';

export function TestBuilderModal({ isOpen, questions, categories, levels, skills, tags, initialBlueprint, editingTest, onClose, onSaveSuccess }: Props) {
  const { activeClientId } = useAuth();
  const { t } = useTranslation();
  
  const [title, setTitle] = useState(editingTest?.title || '');
  const [duration, setDuration] = useState(editingTest?.durationMinutes || 30);
  const [description, setDescription] = useState(editingTest?.description || '');
  const [passingScore, setPassingScore] = useState<number | null>(editingTest?.passingScore || 60);
  const [shuffleQuestions, setShuffleQuestions] = useState(editingTest?.shuffleQuestions ?? true);
  const [shuffleOptions, setShuffleOptions] = useState(editingTest?.shuffleOptions ?? true);
  const [showResultsAfter, setShowResultsAfter] = useState(editingTest?.showResultsAfter === 'immediately');
  const [testMode, setTestMode] = useState<'exam' | 'practice'>(editingTest?.testMode || 'exam');
  const [status, setStatus] = useState<'draft' | 'published'>(editingTest?.status || 'draft');
  const [allowHints, setAllowHints] = useState(editingTest?.allowHints ?? false);
  const [showExplanation, setShowExplanation] = useState(editingTest?.showExplanation ?? true);

  const [categoryId, setCategoryId] = useState<string | null>(editingTest?.categoryId || null);
  const [startDate, setStartDate] = useState<string>(editingTest?.startDate ? new Date(editingTest.startDate).toISOString().slice(0, 16) : '');
  const [endDate, setEndDate] = useState<string>(editingTest?.endDate ? new Date(editingTest.endDate).toISOString().slice(0, 16) : '');

  const [selectedQuestionIds, setSelectedQuestionIds] = useState<Set<string>>(new Set(editingTest?.questionIds || []));
  const [mode, setMode] = useState<'manual' | 'auto'>(initialBlueprint ? 'auto' : 'manual');
  
  // Auto mode states
  const [hasGenerated, setHasGenerated] = useState(false);
  const [blueprint, setBlueprint] = useState<TestBlueprint | null>(initialBlueprint || null);
  const [generateError, setGenerateError] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);

  // Manual mode states
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [skillFilter, setSkillFilter] = useState('');
  const [levelFilter, setLevelFilter] = useState('');

  const [mobileTab, setMobileTab] = useState<'config' | 'questions'>('config');

  useEffect(() => {
    if (isOpen) {
      setTitle(editingTest?.title || '');
      setDuration(editingTest?.durationMinutes || 30);
      setDescription(editingTest?.description || '');
      setPassingScore(editingTest?.passingScore || 60);
      setShuffleQuestions(editingTest?.shuffleQuestions ?? true);
      setShuffleOptions(editingTest?.shuffleOptions ?? true);
      setShowResultsAfter(editingTest?.showResultsAfter === 'immediately');
      setTestMode(editingTest?.testMode || 'exam');
      setStatus(editingTest?.status || 'draft');
      setAllowHints(editingTest?.allowHints ?? false);
      setShowExplanation(editingTest?.showExplanation ?? true);
      setCategoryId(editingTest?.categoryId || null);
      setStartDate(editingTest?.startDate ? new Date(editingTest.startDate).toISOString().slice(0, 16) : '');
      setEndDate(editingTest?.endDate ? new Date(editingTest.endDate).toISOString().slice(0, 16) : '');
      setSelectedQuestionIds(new Set(editingTest?.questionIds || []));
      setMode(initialBlueprint ? 'auto' : 'manual');
      setBlueprint(initialBlueprint || null);
      setHasGenerated(false);
      setGenerateError('');
      setShowSuccess(false);
    }
  }, [isOpen, editingTest, initialBlueprint]);

  // Filtered for manual mode
  const filteredQuestions = useMemo(() => {
    return questions.filter(q => {
      if (searchTerm && !q.content.text?.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      if (categoryFilter && q.categoryId !== categoryFilter) return false;
      if (skillFilter && (!q.skills || !q.skills.includes(skillFilter))) return false;
      const qLvl = levels.find(l => l.id === q.levelId || (l.value && l.value === q.levelId));
      const qLvlMatch = qLvl ? (qLvl.value || qLvl.id) : q.levelId;
      if (levelFilter && qLvlMatch !== levelFilter) return false;
      return true;
    });
  }, [questions, searchTerm, categoryFilter, skillFilter, levelFilter, levels]);

  const toggleQuestionSelection = (qId: string) => {
    const next = new Set(selectedQuestionIds);
    if (next.has(qId)) next.delete(qId);
    else next.add(qId);
    setSelectedQuestionIds(next);
  };

  const selectAllFiltered = () => {
    const next = new Set(selectedQuestionIds);
    filteredQuestions.forEach(q => next.add(q.id));
    setSelectedQuestionIds(next);
  };

  const generateFromBlueprint = () => {
    if (!blueprint) return;
    setGenerateError('');
    const matchedQuestions = questions;
    const generated = new Set<string>();
    
    let errorMessages: string[] = [];
    let availableBuffer = [...matchedQuestions];

    for (const rule of blueprint.rules) {
      // Find matching items
      const matches = availableBuffer.filter(q => {
        if (rule.categoryId && q.categoryId !== rule.categoryId) return false;
        const qLvl = levels.find(l => l.id === q.levelId || (l.value && l.value === q.levelId));
        const qLvlMatch = qLvl ? (qLvl.value || qLvl.id) : q.levelId;
        if (rule.levelId && qLvlMatch !== rule.levelId) return false;
        if (rule.skillId && (!q.skills || !q.skills.includes(rule.skillId))) return false;
        if (rule.tagId && (!q.tags || !q.tags.includes(rule.tagId))) return false;
        return true;
      });

      if (matches.length < rule.quantity) {
        const catName = categories.find(c => c.id === rule.categoryId)?.name;
        const lvlName = levels.find(l => l.id === rule.levelId)?.name;
        const skillName = skills.find(s => s.id === rule.skillId)?.name;
        const parts = [];
        if (catName) parts.push(`Cat: ${catName}`);
        if (skillName) parts.push(`Skill: ${skillName}`);
        if (lvlName) parts.push(`Lvl: ${lvlName}`);
        const criteria = parts.length > 0 ? parts.join(', ') : 'Any';
        errorMessages.push(`Missing ${rule.quantity - matches.length} questions for: ${criteria}`);
      }

      // randomly pick up to 'rule.quantity' items
      const shuffled = [...matches].sort(() => Math.random() - 0.5);
      const picked = shuffled.slice(0, rule.quantity);
      picked.forEach(p => {
        generated.add(p.id);
        // remove picked from buffer so we don't pick them again for another rule
        availableBuffer = availableBuffer.filter(b => b.id !== p.id);
      });
    }

    setSelectedQuestionIds(generated);
    if (errorMessages.length > 0) {
      setGenerateError(errorMessages.join('\n'));
    } else {
      setGenerateError('');
    }
    setHasGenerated(true);
  };

  useEffect(() => {
    if (isOpen && initialBlueprint) {
      // auto generate on load if blueprint passed
      setTitle(`Generated Test: ${initialBlueprint.name}`);
      generateFromBlueprint();
    }
  }, [isOpen, initialBlueprint]);

  const handleSave = async () => {
    if (!title.trim() || selectedQuestionIds.size === 0) return;
    
    try {
      const data: any = {
        title,
        categoryId,
        startDate: startDate ? new Date(startDate).toISOString() : null,
        endDate: endDate ? new Date(endDate).toISOString() : null,
        durationMinutes: duration,
        description,
        passingScore,
        shuffleQuestions,
        shuffleOptions,
        showResultsAfter: showResultsAfter ? 'immediately' : 'manual',
        testMode,
        status,
        allowHints,
        showExplanation,
        questionIds: Array.from(selectedQuestionIds),
      };
      // Stripping undefined values just in case
      Object.keys(data).forEach(key => data[key] === undefined && delete data[key]);
      
      if (activeClientId) data.clientId = activeClientId;

      await TestService.saveTest(editingTest?.id || null, data);
      setShowSuccess(true);
      if (onSaveSuccess) onSaveSuccess();
    } catch (error: any) {
      console.error(error);
      toast.error('Error saving test: ' + (error?.message || 'Unknown error. Check console.'));
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          className="fixed inset-0 z-[150] bg-slate-50 flex flex-col overflow-hidden"
        >
          {/* Header */}
          <header className="bg-white border-b border-slate-200 h-14 md:h-16 px-4 md:px-6 flex items-center justify-between shrink-0 z-10">
            <h1 className="text-lg md:text-xl font-bold text-slate-800 truncate pr-4">
              {editingTest ? (
                <span className="flex items-center gap-2">
                  <span className="hidden sm:inline">{t('test.editTest', 'Edit Assessment')}</span>
                  <span className="sm:hidden">{t('test.edit', 'Edit')}</span>
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <span className="hidden sm:inline">{t('test.newTestBuilder', 'New Assessment Builder')}</span>
                  <span className="sm:hidden">{t('test.newBuilder', 'New Builder')}</span>
                </span>
              )}
            </h1>
            <div className="flex items-center gap-2 md:gap-4 text-xs md:text-sm font-medium text-slate-500">
              <div className="whitespace-nowrap">
                <span className="hidden xs:inline">{t('test.selected', 'Selected:')} </span>
                <span className="text-blue-600 font-bold">{selectedQuestionIds.size}</span>
                <span className="hidden xs:inline"> {t('test.qs', 'Qs')}</span>
              </div>
              <button 
                onClick={handleSave}
                disabled={!title.trim() || selectedQuestionIds.size === 0}
                className="flex items-center gap-2 px-3 sm:px-5 py-2 sm:py-2.5 bg-blue-600 text-white rounded-xl shadow-lg shadow-blue-500/20 hover:bg-blue-700 disabled:opacity-50 transition-all font-bold"
                title={editingTest ? t('test.updateTest', 'Update Test') : t('test.saveTest', 'Save Test')}
              >
                <Save className="w-4 h-4" /> 
                <span className="hidden sm:inline">{editingTest ? t('test.updateTest', 'Update Test') : t('test.saveTest', 'Save Test')}</span>
              </button>
              <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 transition-colors" title={t('common.close', 'Close')}>
                <X className="w-5 h-5" />
              </button>
            </div>
          </header>

          {/* Mobile Tabs */}
          <div className="md:hidden flex border-b border-slate-200 bg-white shrink-0">
             <button onClick={() => setMobileTab('config')} className={`flex-1 py-3.5 text-[13px] sm:text-sm font-bold border-b-2 transition-colors ${mobileTab === 'config' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}>{t('test.configuration', 'Configuration')}</button>
             <button onClick={() => setMobileTab('questions')} className={`flex-1 py-3.5 text-[13px] sm:text-sm font-bold border-b-2 transition-colors ${mobileTab === 'questions' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}>{t('test.questions', 'Questions')} ({selectedQuestionIds.size})</button>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden flex flex-col md:flex-row">
            {/* Left config pane */}
            <div className={`w-full md:w-[320px] lg:w-[400px] bg-slate-50/50 md:bg-white border-r border-slate-200 overflow-y-auto p-3 sm:p-4 md:p-6 space-y-4 md:space-y-6 ${mobileTab === 'config' ? 'flex-1' : 'hidden'} md:block md:flex-none md:shrink-0`}>
              
              {/* Basic Info Card */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('test.basicDetail', 'Basic Detail')}</h3>
                
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">{t('test.testTitle', 'Test Title')} *</label>
                  <input required value={title} onChange={e => setTitle(e.target.value)} className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:border-blue-500 outline-none text-[13px] sm:text-sm bg-slate-50 focus:bg-white transition-colors" placeholder={t('test.testTitlePlaceholder', 'e.g., Target Exam')} />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">{t('common.categoryOpt', 'Category (Optional)')}</label>
                  <SearchableSelect 
                    className="w-full"
                    value={categoryId || ""}
                    onChange={(val) => setCategoryId(val === "" ? null : val)}
                    placeholder={t('category.noCategory', 'No Category')}
                    options={[
                      { id: "", label: t('category.noCategory', 'No Category'), isDefault: true },
                      ...buildHierarchicalList(categories).map(c => ({ 
                        id: c.id, 
                        label: c.name, 
                        prefix: '\u00A0'.repeat(c.depth * 4) 
                      }))
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">{t('test.description', 'Description')}</label>
                  <textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:border-blue-500 outline-none resize-none text-[13px] sm:text-sm bg-slate-50 focus:bg-white transition-colors" placeholder={t('test.descriptionPlaceholder', 'Optional details...')} />
                </div>
              </div>

              {/* Timing & Grading Card */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('test.timingAndGrading', 'Timing & Grading')}</h3>
                
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5 truncate" title={t('test.durationMin', 'Duration (mins) *')}>{t('test.durationMin', 'Duration (m) *')}</label>
                    <input type="number" min={1} required value={Number.isNaN(duration) ? '' : duration} onChange={e => {
                      const val = parseInt(e.target.value);
                      setDuration(isNaN(val) ? 0 : val);
                    }} className="w-full px-3 sm:px-3.5 py-2 border border-slate-200 rounded-xl focus:border-blue-500 outline-none text-[13px] sm:text-sm bg-slate-50 focus:bg-white transition-colors" />
                  </div>
                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5 truncate" title={t('test.passingScore', 'Passing Score %')}>{t('test.passingScore', 'Passing Score %')}</label>
                    <input type="number" min={1} max={100} value={passingScore ?? ''} onChange={e => {
                      const val = parseInt(e.target.value);
                      setPassingScore(isNaN(val) ? null : val);
                    }} className="w-full px-3 sm:px-3.5 py-2 border border-slate-200 rounded-xl focus:border-blue-500 outline-none text-[13px] sm:text-sm bg-slate-50 focus:bg-white transition-colors" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5 truncate" title={t('test.startTimeOpt', 'Start Time (Optional)')}>{t('test.startTimeOpt', 'Start Time (Opt)')}</label>
                    <input type="datetime-local" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full px-2 sm:px-3.5 py-2 border border-slate-200 rounded-xl focus:border-blue-500 outline-none text-[13px] sm:text-sm tracking-tighter sm:tracking-normal bg-slate-50 focus:bg-white transition-colors" />
                  </div>
                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5 truncate" title={t('test.endTimeOpt', 'End Time (Optional)')}>{t('test.endTimeOpt', 'End Time (Opt)')}</label>
                    <input type="datetime-local" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full px-2 sm:px-3.5 py-2 border border-slate-200 rounded-xl focus:border-blue-500 outline-none text-[13px] sm:text-sm tracking-tighter sm:tracking-normal bg-slate-50 focus:bg-white transition-colors" />
                  </div>
                </div>
              </div>

              {/* Status & Mode */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('test.testConfig', 'Test Config')}</h3>
                
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">{t('test.status', 'Status')}</label>
                    <div className="flex bg-slate-100 p-1 rounded-xl">
                       <button onClick={() => setStatus('draft')} className={`flex-1 py-1.5 px-2 rounded-lg text-[12px] sm:text-[13px] font-bold transition-all ${status==='draft' ? 'bg-white shadow-sm text-amber-700' : 'text-slate-500 hover:text-slate-700'}`}>{t('question.draft', 'Draft')}</button>
                       <button onClick={() => setStatus('published')} className={`flex-1 py-1.5 px-2 rounded-lg text-[12px] sm:text-[13px] font-bold transition-all ${status==='published' ? 'bg-white shadow-sm text-emerald-700' : 'text-slate-500 hover:text-slate-700'}`}>{t('question.published', 'Published')}</button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">{t('test.testMode', 'Test Mode')}</label>
                    <div className="flex bg-slate-100 p-1 rounded-xl">
                       <button onClick={() => setTestMode('exam')} className={`flex-1 py-1.5 px-2 rounded-lg text-[12px] sm:text-[13px] font-bold transition-all ${testMode==='exam' ? 'bg-white shadow-sm text-blue-700' : 'text-slate-500 hover:text-slate-700'}`}>{t('test.exam', 'Exam')}</button>
                       <button onClick={() => setTestMode('practice')} className={`flex-1 py-1.5 px-2 rounded-lg text-[12px] sm:text-[13px] font-bold transition-all ${testMode==='practice' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>{t('test.practice', 'Practice')}</button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Options */}
              <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-0.5 sm:space-y-1">
                 <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-1">{t('test.options', 'Options')}</h3>
                 
                 <label className="flex items-center gap-2 sm:gap-3 p-1.5 sm:p-2 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors group">
                   <div className="relative flex items-center justify-center shrink-0">
                     <input type="checkbox" checked={shuffleQuestions} onChange={e => setShuffleQuestions(e.target.checked)} className="peer w-4 h-4 sm:w-4.5 sm:h-4.5 cursor-pointer appearance-none rounded border-2 border-slate-300 checked:bg-blue-600 checked:border-blue-600 transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:ring-offset-1" />
                     <svg className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white absolute pointer-events-none opacity-0 peer-checked:opacity-100 transition-opacity" viewBox="0 0 14 14" fill="none"><path d="M3 8L6 11L11 3.5" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" stroke="currentColor" /></svg>
                   </div>
                   <span className="text-[13px] sm:text-[14px] text-slate-700 font-medium group-hover:text-slate-900 transition-colors">{t('test.shuffleQuestions', 'Shuffle questions')}</span>
                 </label>
                 
                 <label className="flex items-center gap-2 sm:gap-3 p-1.5 sm:p-2 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors group">
                   <div className="relative flex items-center justify-center shrink-0">
                     <input type="checkbox" checked={shuffleOptions} onChange={e => setShuffleOptions(e.target.checked)} className="peer w-4 h-4 sm:w-4.5 sm:h-4.5 cursor-pointer appearance-none rounded border-2 border-slate-300 checked:bg-blue-600 checked:border-blue-600 transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:ring-offset-1" />
                     <svg className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white absolute pointer-events-none opacity-0 peer-checked:opacity-100 transition-opacity" viewBox="0 0 14 14" fill="none"><path d="M3 8L6 11L11 3.5" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" stroke="currentColor" /></svg>
                   </div>
                   <span className="text-[13px] sm:text-[14px] text-slate-700 font-medium group-hover:text-slate-900 transition-colors">{t('test.shuffleOptions', 'Shuffle options')}</span>
                 </label>

                 <label className="flex items-center gap-2 sm:gap-3 p-1.5 sm:p-2 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors group">
                   <div className="relative flex items-center justify-center shrink-0">
                     <input type="checkbox" checked={showResultsAfter} onChange={e => setShowResultsAfter(e.target.checked)} className="peer w-4 h-4 sm:w-4.5 sm:h-4.5 cursor-pointer appearance-none rounded border-2 border-slate-300 checked:bg-blue-600 checked:border-blue-600 transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:ring-offset-1" />
                     <svg className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white absolute pointer-events-none opacity-0 peer-checked:opacity-100 transition-opacity" viewBox="0 0 14 14" fill="none"><path d="M3 8L6 11L11 3.5" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" stroke="currentColor" /></svg>
                   </div>
                   <span className="text-[13px] sm:text-[14px] text-slate-700 font-medium group-hover:text-slate-900 transition-colors">{t('test.showResultsImmediately', 'Show results immediately')}</span>
                 </label>

                 <label className="flex items-center gap-2 sm:gap-3 p-1.5 sm:p-2 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors group">
                   <div className="relative flex items-center justify-center shrink-0">
                     <input type="checkbox" checked={allowHints} onChange={e => setAllowHints(e.target.checked)} className="peer w-4 h-4 sm:w-4.5 sm:h-4.5 cursor-pointer appearance-none rounded border-2 border-slate-300 checked:bg-blue-600 checked:border-blue-600 transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:ring-offset-1" />
                     <svg className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white absolute pointer-events-none opacity-0 peer-checked:opacity-100 transition-opacity" viewBox="0 0 14 14" fill="none"><path d="M3 8L6 11L11 3.5" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" stroke="currentColor" /></svg>
                   </div>
                   <span className="text-[13px] sm:text-[14px] text-slate-700 font-medium group-hover:text-slate-900 transition-colors">{t('test.allowHints', 'Allow hints during test')}</span>
                 </label>

                 <label className="flex items-center gap-2 sm:gap-3 p-1.5 sm:p-2 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors group">
                   <div className="relative flex items-center justify-center shrink-0">
                     <input type="checkbox" checked={showExplanation} onChange={e => setShowExplanation(e.target.checked)} className="peer w-4 h-4 sm:w-4.5 sm:h-4.5 cursor-pointer appearance-none rounded border-2 border-slate-300 checked:bg-blue-600 checked:border-blue-600 transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:ring-offset-1" />
                     <svg className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white absolute pointer-events-none opacity-0 peer-checked:opacity-100 transition-opacity" viewBox="0 0 14 14" fill="none"><path d="M3 8L6 11L11 3.5" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" stroke="currentColor" /></svg>
                   </div>
                   <span className="text-[13px] sm:text-[14px] text-slate-700 font-medium group-hover:text-slate-900 transition-colors">{t('test.showExplanation', 'Show explanation in results')}</span>
                 </label>
              </div>

              <div className="md:hidden pt-3 pb-2 mt-2">
                <button type="button" onClick={() => setMobileTab('questions')} className="w-full py-2.5 sm:py-3 text-[13px] sm:text-sm bg-slate-800 text-white rounded-xl font-bold shadow-md shadow-slate-500/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2">
                  {t('test.selectQuestions', 'Select Questions')} <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              </div>
            </div>

            {/* Right Questions Pane */}
            <div className={`w-full md:flex-1 h-full bg-slate-50/50 md:bg-slate-50 overflow-hidden flex flex-col p-2.5 sm:p-4 md:p-6 ${mobileTab === 'questions' ? 'flex' : 'hidden'} md:flex`}>
              <div className="flex items-center gap-1 sm:gap-2 p-1 bg-slate-200/50 rounded-xl w-full sm:w-max mb-3 sm:mb-6 overflow-hidden shrink-0 justify-center sm:justify-start">
                <button onClick={() => setMode('manual')} className={`flex-1 sm:flex-none px-3 py-1.5 sm:px-4 sm:py-2 text-[12px] sm:text-[13px] font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 sm:gap-2 ${mode === 'manual' ? 'bg-white text-slate-800 shadow-sm scale-100' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50 scale-[0.98]'}`}>
                  <LayoutDashboard className="w-3.5 h-3.5" /> {t('test.manualSelection', 'Manual Selection')}
                </button>
                <button onClick={() => setMode('auto')} className={`flex-1 sm:flex-none px-3 py-1.5 sm:px-4 sm:py-2 text-[12px] sm:text-[13px] font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 sm:gap-2 ${mode === 'auto' ? 'bg-white text-slate-800 shadow-sm scale-100' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50 scale-[0.98]'}`}>
                  <Calculator className="w-3.5 h-3.5" /> {t('test.autoGenerate', 'Auto Generate')}
                </button>
              </div>

              <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col min-h-0">
                {mode === 'manual' ? (
                  <>
                     <div className="p-2.5 sm:p-4 border-b border-slate-100 flex flex-col xl:flex-row gap-2.5 sm:gap-4 items-start xl:items-center justify-between shrink-0 bg-slate-50/30">
                        <div className="grid grid-cols-2 lg:flex lg:flex-wrap items-center gap-2 w-full xl:flex-1">
                          <input type="text" placeholder={t('common.search', 'Search...')} value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full lg:w-64 px-3 py-1.5 sm:py-2 border border-slate-200 rounded-xl focus:border-blue-500 outline-none text-[13px] sm:text-sm bg-white transition-colors min-h-[36px]" />
                          <SearchableSelect 
                             className="w-full lg:w-40"
                             value={categoryFilter}
                             onChange={setCategoryFilter}
                             placeholder={t('category.categories', 'Categories')}
                             options={[
                               { id: '', label: t('category.categories', 'Categories'), isDefault: true },
                               ...buildHierarchicalList(categories).map(c => ({ id: c.id, label: c.name, prefix: '\u00A0'.repeat(c.depth * 4) }))
                             ]}
                          />
                          <SearchableSelect 
                             className="w-full lg:w-40"
                             value={skillFilter}
                             onChange={setSkillFilter}
                             placeholder={t('skill.skills', 'Skills')}
                             options={[
                               { id: '', label: t('skill.skills', 'Skills'), isDefault: true },
                               ...buildHierarchicalList(skills).map(s => ({ id: s.id, label: s.name, prefix: '\u00A0'.repeat(s.depth * 4) }))
                             ]}
                          />
                          <div className="w-full">
                            <Select value={levelFilter || "all"} onValueChange={(val) => setLevelFilter(val === "all" ? "" : val)}>
                               <SelectTrigger className="w-full lg:w-40 bg-white min-h-[36px] border-slate-200 focus:bg-white text-[13px] sm:text-sm font-medium rounded-xl">
                                 <SelectValue placeholder={t('level.levels', 'Levels')} />
                               </SelectTrigger>
                               <SelectContent className="z-[200]">
                                 <SelectItem value="all">{t('level.levels', 'Levels')}</SelectItem>
                                 {levels.map(l => <SelectItem key={l.id} value={l.value || l.id}>{l.name}{l.value ? ` (${l.value})` : ''}</SelectItem>)}
                               </SelectContent>
                            </Select>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 sm:gap-3 shrink-0 w-full xl:w-auto mt-1 xl:mt-0 pt-2 border-t border-slate-100 xl:pt-0 xl:border-0 justify-between xl:justify-start">
                          <button onClick={selectAllFiltered} className="text-[12px] sm:text-[13px] font-bold text-blue-600 hover:bg-blue-50 px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap">{t('test.selectFiltered', 'Select Filtered')} ({filteredQuestions.length})</button>
                          <button onClick={() => setSelectedQuestionIds(new Set())} className="text-[12px] sm:text-[13px] font-bold text-slate-500 hover:bg-slate-100 px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap">{t('common.clearAll', 'Clear All')}</button>
                        </div>
                     </div>
                     <div className="flex-1 overflow-y-auto p-2.5 sm:p-4 md:p-6 bg-slate-50/50">
                       <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5 sm:gap-4">
                          {filteredQuestions.map(q => {
                            const isSelected = selectedQuestionIds.has(q.id);
                            return (
                              <div 
                                key={q.id} 
                                onClick={() => toggleQuestionSelection(q.id)}
                                className={`p-3 sm:p-4 rounded-xl border transition-all cursor-pointer flex justify-between gap-3 sm:gap-4 group ${isSelected ? 'bg-blue-50/60 border-blue-400 shadow-sm' : 'bg-white border-slate-200 hover:border-blue-300 hover:shadow-sm'}`}
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="text-[13px] sm:text-sm text-slate-800 font-medium line-clamp-3 sm:line-clamp-2 leading-snug sm:leading-relaxed">{q.content.text || t('test.noText', 'No text')}</p>
                                  <div className="flex flex-col items-start gap-1.5 sm:gap-2 mt-2 sm:mt-3">
                                    {q.categoryId && (
                                      <span className="px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-bold tracking-wider uppercase rounded bg-blue-50 text-blue-600 inline-block text-left">
                                        {t('common.cat', 'Cat:')} {categories.find(c => c.id === q.categoryId)?.name || t('common.unknown', 'Unknown')}
                                      </span>
                                    )}
                                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                                      <span className="px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-bold tracking-wider uppercase rounded bg-purple-50 text-purple-600 border border-purple-100">{q.type.replace('_', ' ')}</span>
                                      {q.levelId && (
                                        <span className="px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-bold tracking-wider uppercase rounded bg-emerald-50 text-emerald-600 border border-emerald-100">
                                          {t('common.lvl', 'Lvl:')} {levels.find(l => l.id === q.levelId || (l.value && l.value === q.levelId))?.name || t('common.unknown', 'Unknown')}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <div className="pt-0.5 shrink-0 flex items-start">
                                   <div className={`w-4 h-4 sm:w-5 sm:h-5 rounded flex items-center justify-center border transition-colors ${isSelected ? 'bg-blue-500 border-blue-500 text-white' : 'bg-slate-100 border-slate-300 group-hover:border-blue-400'}`}>
                                     {isSelected && <CheckCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5" />}
                                   </div>
                                </div>
                              </div>
                          )})}
                          {filteredQuestions.length === 0 && <div className="col-span-full py-12 text-center text-slate-500 text-sm">{t('test.noQuestionsMatch', 'No questions found matching criteria.')}</div>}
                       </div>
                     </div>
                  </>
                ) : (
                  <div className="flex-1 overflow-y-auto p-2.5 sm:p-4 md:p-8 flex flex-col items-center bg-white sm:bg-slate-50/50">
                     <div className="w-full max-w-2xl bg-white sm:border border-slate-200 sm:rounded-2xl sm:shadow-sm p-3 sm:p-8 space-y-5 sm:space-y-8">
                        <div className="text-center mt-2 sm:mt-0">
                           <div className="w-10 h-10 sm:w-16 sm:h-16 bg-blue-50 text-blue-600 flex items-center justify-center rounded-2xl mx-auto mb-3 sm:mb-4">
                             <Shuffle className="w-5 h-5 sm:w-8 sm:h-8" />
                           </div>
                           <h2 className="text-[17px] sm:text-2xl font-bold text-slate-800">{t('test.autoGenerateMatrix', 'Auto Generate Matrix')}</h2>
                           <p className="text-slate-500 mt-2 text-[13px] sm:text-sm leading-relaxed max-w-md mx-auto px-2">
                             {t('test.autoGenerateDesc', 'Select a predefined Test Blueprint (Matrix) to instantly assemble an exam based on levels, categories, skills, and tags.')}
                           </p>
                        </div>

                        <div className="space-y-4">
                           {blueprint ? (
                             <div className="p-4 sm:p-5 bg-blue-50 border border-blue-100 rounded-xl">
                                <div className="flex items-center justify-between mb-4">
                                   <div>
                                     <h3 className="font-bold text-blue-900 text-[14px] sm:text-base">{blueprint.name}</h3>
                                     <p className="text-[12px] sm:text-sm text-blue-700/70">{blueprint.rules.length} {t('test.rulesDefined', 'Rules defined')}</p>
                                   </div>
                                   <button onClick={() => { setBlueprint(null); setHasGenerated(false); }} className="text-[12px] sm:text-xs font-bold text-blue-600 hover:bg-blue-100 px-2.5 py-1.5 sm:px-3 sm:py-1.5 rounded-lg transition-colors">{t('common.change', 'Change')}</button>
                                </div>
                                
                                {generateError && (
                                  <div className="mb-4 p-3 sm:p-4 bg-red-50 text-red-600 rounded-xl text-[12px] sm:text-sm flex items-start gap-2.5 sm:gap-3 border border-red-100">
                                    <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-0.5" />
                                    <div className="flex flex-col">
                                       <span className="font-bold mb-1 block">{t('test.couldNotSatisfy', 'Could not fully satisfy blueprint:')}</span>
                                       <ul className="list-disc pl-3 sm:pl-4 space-y-0.5 sm:space-y-1">
                                         {generateError.split('\n').map((err, i) => (
                                           <li key={i}>{err}</li>
                                         ))}
                                       </ul>
                                    </div>
                                  </div>
                                )}

                                <button onClick={generateFromBlueprint} className="w-full py-2.5 sm:py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-500/20 transition-all flex items-center justify-center gap-2 text-[13px] sm:text-sm">
                                  <RefreshCw className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> {t('test.rerollGeneration', 'Re-Roll Generation')}
                                </button>
                             </div>
                           ) : (
                              <div>
                                <label className="block text-[13px] sm:text-sm font-bold text-slate-700 mb-2 px-1">{t('test.selectBlueprintMatrix', 'Select a Test Blueprint Matrix')}</label>
                                <BlueprintSelector onSelect={(b) => setBlueprint(b)} activeClientId={activeClientId} />
                              </div>
                           )}

                           {selectedQuestionIds.size > 0 && mode === 'auto' && hasGenerated && (
                             <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-xl flex items-start gap-3">
                                <Info className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                                <div>
                                   <h4 className="font-bold text-emerald-900">{t('test.successfullyAssembled', 'Successfully assembled!')}</h4>
                                   <p className="text-sm text-emerald-700 mt-1">
                                     {selectedQuestionIds.size} {t('test.questionsSelectedDesc', 'questions have been randomly selected fulfilling the rules matrix. You can switch to "Manual Selection" to review/adjust or click "Save Test" directly.')}
                                   </p>
                                </div>
                             </div>
                           )}
                        </div>
                     </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          {showSuccess && (
            <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 text-center"
              >
                <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold text-slate-800 mb-2">{t('common.success', 'Success!')}</h3>
                <p className="text-slate-500 mb-6">
                  {t('test.saveSuccessP1', 'Assessment')} <span className="font-semibold text-slate-700">{title}</span> {t('test.saveSuccessP2', 'was successfully saved.')}
                </p>
                <button
                  onClick={() => {
                    setShowSuccess(false);
                    onClose();
                  }}
                  className="w-full h-11 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-500/20"
                >
                  {t('test.returnToList', 'Return to list')}
                </button>
              </motion.div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function BlueprintSelector({ onSelect, activeClientId }: { onSelect: (b: TestBlueprint) => void, activeClientId?: string | null }) {
  const [blueprints, setBlueprints] = useState<TestBlueprint[]>([]);
  const { t } = useTranslation();
  
  useEffect(() => {
    TestService.fetchBlueprints(activeClientId || null).then(bs => {
      setBlueprints(bs);
    }).catch(err => {
      console.error(err);
    });
  }, [activeClientId]);

  return (
    <div className="space-y-2 sm:space-y-3 mt-2 sm:mt-4">
      {blueprints.length === 0 ? (
        <div className="text-[13px] sm:text-sm text-slate-500 p-4 border border-slate-200 rounded-xl text-center shadow-sm">{t('test.noBlueprintsFound', 'No blueprints configured yet.')}</div>
      ) : blueprints.map(b => (
        <div key={b.id} onClick={() => onSelect(b)} className="p-3.5 sm:p-4 bg-white border border-slate-200 rounded-xl hover:border-blue-400 cursor-pointer transition-all flex items-center justify-between group shadow-sm hover:shadow-md">
           <div>
             <div className="font-bold text-slate-800 text-[14px] sm:text-base leading-snug">{b.name}</div>
             <div className="text-[12px] sm:text-sm text-slate-500 mt-0.5">{b.rules.length} {t('test.constraintsPattern', 'constraints pattern')}</div>
           </div>
           <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-slate-300 group-hover:text-blue-500 transition-colors" />
        </div>
      ))}
    </div>
  );
}
