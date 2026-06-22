import React, { useState, useEffect, useMemo } from 'react';
import { auth } from '../../lib/firebase';
import { QuestionService } from '../../services/questionService';
import { Question, QuestionType, QuestionOption, QuestionCategory, QuestionTag, QuestionLevel, QuestionSkill } from '../../types';
import { QuestionRegistry } from '../../lib/questions/registry';
import { X, Save, Image as ImageIcon, FileText, CheckCircle, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Loader2, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import ReactSelect from 'react-select';
import { buildHierarchicalList, cn } from '../../lib/utils';
import { normalizeQuestion } from '../../lib/utils';
import { useAuth } from '../../contexts/AuthContext';
import { useTranslation } from 'react-i18next';

interface QuestionFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingItem: Question | null;
  categories: QuestionCategory[];
  levels: QuestionLevel[];
  tags: QuestionTag[];
  skills: QuestionSkill[];
  onSaveSuccess: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
  onFirst?: () => void;
  onLast?: () => void;
  hasPrevious?: boolean;
  hasNext?: boolean;
  currentIndex?: number;
  totalCount?: number;
}

export const QuestionFormModal: React.FC<QuestionFormModalProps> = ({
  isOpen,
  onClose,
  editingItem,
  categories,
  levels,
  tags,
  skills,
  onSaveSuccess,
  onPrevious,
  onNext,
  onFirst,
  onLast,
  hasPrevious,
  hasNext,
  currentIndex,
  totalCount
}) => {
  const { t } = useTranslation();
  const { activeClientId } = useAuth();
  
  const [qType, setQType] = useState<QuestionType>(QuestionType.SINGLE_CHOICE);
  const [qText, setQText] = useState('');
  const [qImageUrl, setQImageUrl] = useState('');
  const [qExplanation, setQExplanation] = useState('');
  const [qCategoryId, setQCategoryId] = useState<string | null>(null);
  const [qTags, setQTags] = useState<string[]>([]);
  const [qLevelId, setQLevelId] = useState<string | null>(null);
  const [qRandomize, setQRandomize] = useState(false);
  const [qStatus, setQStatus] = useState<'draft' | 'published'>('published');
  const [qPoints, setQPoints] = useState<number>(1);
  const [qTimeLimit, setQTimeLimit] = useState<number | null>(null);
  const [qMaxAttempts, setQMaxAttempts] = useState<number | null>(null);
  const [qSkills, setQSkills] = useState<string[]>([]);
  const [qHints, setQHints] = useState<string[]>([]);
  const [qOptions, setQOptions] = useState<QuestionOption[]>([
    { id: '1', text: '', imageUrl: '' },
    { id: '2', text: '', imageUrl: '' }
  ]);
  const [qCorrect, setQCorrect] = useState<any>(0);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFormError(null);
      if (editingItem) {
        const q = normalizeQuestion(editingItem);
        setQType(q.type);
        setQText(q.content.text || '');
        setQImageUrl(q.content.imageUrl || '');
        setQExplanation(q.explanation || '');
        setQCategoryId(q.categoryId || null);
        setQTags(q.tags || []);
        setQLevelId(q.levelId || null);
        setQRandomize(q.randomizeOptions || false);
        setQStatus(q.status || 'published');
        setQPoints(Number(q.points) || 1);
        setQTimeLimit(q.timeLimit || null);
        setQMaxAttempts(q.maxAttempts || null);
        setQSkills(q.skills || []);
        setQHints(q.hints || []);
        setQOptions(q.options || [
          { id: '1', text: '', imageUrl: '' },
          { id: '2', text: '', imageUrl: '' }
        ]);
        setQCorrect(q.correctAnswer);
      } else {
        // Reset form
        setQType(QuestionType.SINGLE_CHOICE);
        setQText('');
        setQImageUrl('');
        setQExplanation('');
        setQCategoryId(null);
        setQLevelId(null);
        setQTags([]);
        setQRandomize(false);
        setQStatus('published');
        setQPoints(1);
        setQTimeLimit(null);
        setQMaxAttempts(null);
        setQSkills([]);
        setQHints([]);
        setQOptions([
          { id: '1', text: '', imageUrl: '' },
          { id: '2', text: '', imageUrl: '' }
        ]);
        setQCorrect(0);
      }
    }
  }, [isOpen, editingItem]);

  const filteredLevels = useMemo(() => levels.filter(l => !l.clientId || !activeClientId || l.clientId === activeClientId || (editingItem && l.id === editingItem.levelId)), [levels, activeClientId, editingItem]);
  const filteredCategories = useMemo(() => categories.filter(c => !c.clientId || !activeClientId || c.clientId === activeClientId || (editingItem && c.id === editingItem.categoryId)), [categories, activeClientId, editingItem]);
  const filteredTags = useMemo(() => tags.filter(t => !t.clientId || !activeClientId || t.clientId === activeClientId || (editingItem && editingItem.tags?.includes(t.id))), [tags, activeClientId, editingItem]);
  const filteredSkills = useMemo(() => skills.filter(s => !s.clientId || !activeClientId || s.clientId === activeClientId || (editingItem && editingItem.skills?.includes(s.id))), [skills, activeClientId, editingItem]);

  // Set default level to 3 star when creating new
  useEffect(() => {
    if (isOpen && !editingItem && filteredLevels.length > 0 && !qLevelId) {
      const defaultLevel = filteredLevels.find(l => {
        if (!l.name) return false;
        const nameLower = l.name.toLowerCase();
        const starCount = (l.name.match(/[★⭐*]/g) || []).length;
        return starCount === 3 || 
               nameLower.includes('3 star') || 
               nameLower.includes('3 sao') || 
               nameLower.includes('3') ||
               nameLower.includes('hard') ||
               nameLower.includes('khó');
      }) || filteredLevels[Math.min(2, filteredLevels.length - 1)] || filteredLevels[0];
      setQLevelId(defaultLevel ? defaultLevel.id : null);
    }
  }, [isOpen, editingItem, filteredLevels, qLevelId]);

  useEffect(() => {
    // Preserve current answer if possible, otherwise initialize defaults
    if (qType === QuestionType.TRUE_FALSE) {
      if (typeof qCorrect !== 'boolean') setQCorrect(true);
    } else if (qType === QuestionType.MULTIPLE_CHOICE) {
      if (!Array.isArray(qCorrect)) {
        if (qCorrect !== undefined && qCorrect !== null) {
          setQCorrect([qCorrect]);
        } else {
          setQCorrect([0]);
        }
      }
    } else if (qType === QuestionType.FILL_BLANK) {
      if (typeof qCorrect !== 'string' && typeof qCorrect !== 'number') setQCorrect('');
    } else if (qType === QuestionType.SINGLE_CHOICE) {
      if (typeof qCorrect !== 'number' && typeof qCorrect !== 'string') setQCorrect(0);
    }
  }, [qType]);

  const handlePasteImage = (e: React.ClipboardEvent, setter: (url: string) => void) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile();
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            const url = event.target?.result as string;
            if (url) setter(url);
          };
          reader.readAsDataURL(file);
        }
      }
    }
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    
    const textStr = (qText || '').trim();
    const imageStr = (qImageUrl || '').trim();

    if (!textStr && !imageStr) {
      setFormError(t('question.errorNoContent', 'Vui lòng nhập nội dung câu hỏi hoặc hình ảnh.'));
      return;
    }

    if (!qCategoryId || qCategoryId === 'none') {
      setFormError(t('question.errorNoCategory', 'Vui lòng chọn Category.'));
      return;
    }

    if (!qLevelId || qLevelId === 'none') {
      setFormError(t('question.errorNoLevel', 'Vui lòng chọn Difficulty Level.'));
      return;
    }

    setIsSaving(true);
    const plugin = QuestionRegistry.getPlugin(qType);
    let options = qOptions;
    let correctAnswer = qCorrect;
    
    if (plugin && plugin.getCleanDataBeforeSave) {
      const cleanData = plugin.getCleanDataBeforeSave({ qOptions, qCorrect });
      options = cleanData.options || [];
      correctAnswer = cleanData.correctAnswer;
    }

    const data: any = {
      type: qType,
      content: {
        text: textStr,
        imageUrl: imageStr || null,
      },
      options: options.length > 0 ? options : null,
      correctAnswer: correctAnswer !== undefined && correctAnswer !== null ? correctAnswer : (QuestionRegistry.getPlugin(qType)?.getDefaultCorrectAnswer() ?? null),
      explanation: (qExplanation || '').trim() || null,
      categoryId: qCategoryId || null,
      tags: qTags || [],
      levelId: qLevelId || null,
      randomizeOptions: !!qRandomize,
      status: qStatus || 'published',
      points: Number(qPoints) >= 0 ? Number(qPoints) : 1,
      timeLimit: qTimeLimit ? Number(qTimeLimit) : null,
      maxAttempts: qMaxAttempts ? Number(qMaxAttempts) : null,
      skills: qSkills || [],
      hints: (qHints || []).filter((h: string) => h.trim() !== ''),
    };

    if (options.length === 0 && (qType === QuestionType.SINGLE_CHOICE || qType === QuestionType.MULTIPLE_CHOICE)) {
        setFormError(t('question.errorNoOption', 'Please add at least one option.'));
        setIsSaving(false);
        return;
    }

    if (qType === QuestionType.MULTIPLE_CHOICE && (!Array.isArray(correctAnswer) || correctAnswer.length < 2)) {
        setFormError(t('question.errorMultipleChoice', 'Please select at least 2 correct answers for Multiple Choice questions.'));
        setIsSaving(false);
        return;
    }

    try {
      if (activeClientId) {
        data.clientId = activeClientId;
      }
      await QuestionService.saveQuestion(editingItem?.id || null, data);
      onSaveSuccess();
      onClose();
    } catch (err: any) {
      console.error('Error saving question:', err);
      let errorMsg = err.message;
      try {
        const parsed = JSON.parse(err.message);
        if (parsed && parsed.error) errorMsg = parsed.error;
      } catch (e) {
        // Not a JSON error, use original
      }
      setFormError(`${t('question.errorSave', 'Error while saving question: ')}${errorMsg}`);
    } finally {
      setIsSaving(false);
    }
  };

  const hierarchicalCategories = buildHierarchicalList(filteredCategories);
  const hierarchicalSkills = buildHierarchicalList(filteredSkills);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[150] flex flex-col overflow-hidden bg-slate-900/40 backdrop-blur-sm sm:p-4">
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            className="w-full h-full sm:rounded-2xl bg-white flex flex-col overflow-hidden shadow-2xl"
          >
            {/* Header Area */}
            <div className="h-14 px-3 sm:px-4 shrink-0 border-b border-slate-100 bg-white z-20 flex items-center justify-between sticky top-0 shadow-sm">
                <div className="flex items-center gap-2 sm:gap-3">
                  <button 
                    type="button" 
                    onClick={onClose} 
                    className="p-2 -ml-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-600 transition-colors sm:hidden"
                  >
                    <X className="w-5 h-5"/>
                  </button>
                  <div className="w-8 h-8 sm:w-10 sm:h-10 bg-blue-50 rounded-xl flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[14px] sm:text-lg font-bold text-slate-900 truncate">
                      {editingItem ? t('question.editQuestion', 'Edit Question') : t('question.newQuestion', 'New Question')}
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {currentIndex !== undefined && totalCount !== undefined && (
                    <div className="flex items-center px-3 py-1 bg-slate-100 rounded-full text-[10px] sm:text-xs font-black text-slate-500 uppercase tracking-tight">
                      {currentIndex + 1} / {totalCount}
                    </div>
                  )}
                  
                  <button 
                    type="button" 
                    onClick={onClose} 
                    className="hidden sm:flex p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-600 transition-colors"
                  >
                    <X className="w-5 h-5"/>
                  </button>
                </div>
              </div>

              {/* Main Form content */}
              <form id="question-form" onSubmit={handleSaveQuestion} className="flex-1 flex flex-col min-h-0 bg-slate-50/20 overflow-hidden relative">
                <div className="flex-1 overflow-y-auto lg:overflow-hidden lg:flex lg:flex-row lg:gap-3 p-0 lg:p-3">
                  
                  {/* Left Column - Core Question Details */}
                  <div className="flex-1 lg:overflow-y-auto p-3 sm:p-4 lg:p-6 space-y-3 sm:space-y-4 bg-white lg:rounded-2xl lg:border lg:border-slate-200 lg:shadow-sm">
                {formError && (
                  <div className="mb-4 sm:mb-6 p-3 sm:p-4 bg-red-50 text-red-700 border border-red-200 shadow-sm rounded-xl font-medium text-xs sm:text-sm flex items-start gap-2 sm:gap-3 animate-in fade-in slide-in-from-top-2">
                    <AlertCircle className="w-4 h-3.5 sm:h-4 mt-0.5 shrink-0" />
                    <span className="flex-1">{formError}</span>
                    <button type="button" onClick={() => setFormError(null)} className="text-red-400 hover:text-red-700 p-0.5 rounded-md">
                      <X className="w-3.5 h-3.5 sm:w-4 sm:h-4"/>
                    </button>
                  </div>
                )}
                {/* Type Selection - Scrollable on mobile */}
                <div className="overflow-x-auto pb-1.5 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-hide">
                  <div className="flex items-center gap-1.5 p-1 bg-slate-100/50 border border-slate-100 rounded-xl w-max sm:w-fit">
                    {QuestionRegistry.getAllPlugins().map((plugin) => (
                      <button
                        key={plugin.type}
                        type="button"
                        onClick={() => {
                          setQType(plugin.type as QuestionType);
                          setQCorrect(plugin.getDefaultCorrectAnswer());
                        }}
                        className={`flex items-center gap-2 px-3 py-2 sm:px-4 sm:py-2.5 rounded-lg border transition-all font-bold text-[11px] sm:text-[12px] whitespace-nowrap ${qType === plugin.type ? 'border-blue-200 bg-white text-blue-700 shadow-sm' : 'border-transparent text-slate-500 hover:bg-slate-200/50'}`}
                      >
                        <plugin.icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        <span>{plugin.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4 sm:space-y-6">
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm space-y-4">
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('question.questionContent', 'Question Content')}</label>
                      </div>
                      <textarea
                        value={qText || ''}
                        onChange={(e) => setQText(e.target.value)}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 outline-none transition-all text-sm sm:text-base font-medium leading-relaxed"
                        rows={3}
                        placeholder={t('question.typeQuestionContent', 'Type question content here...')}
                      />
                      
                      <div className="relative">
                        <ImageIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                          type="url"
                          value={qImageUrl || ''}
                          onPaste={(e) => handlePasteImage(e, setQImageUrl)}
                          onChange={(e) => setQImageUrl(e.target.value)}
                          className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 outline-none transition-all text-sm"
                          placeholder={t('question.imageUrl', 'Image URL...')}
                        />
                        {qImageUrl && (
                          <button
                            type="button"
                            onClick={() => setQImageUrl('')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-red-500 transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      
                      {qImageUrl && (
                        <div className="relative group rounded-xl overflow-hidden border border-slate-200">
                          <img src={qImageUrl} alt="Preview" className="w-full max-h-64 object-contain bg-slate-50" referrerPolicy="no-referrer" />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/20 to-transparent p-3 text-center">
                            <span className="text-xs text-white font-bold opacity-0 group-hover:opacity-100 transition-opacity">{t('question.imagePreview', 'Image Preview')}</span>
                          </div>
                        </div>
                      )}
                    </div>
                </div>

                <div className="pt-2 transition-all">
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm">
                    {QuestionRegistry.getPlugin(qType)?.renderEditor({
                      qType,
                      qOptions,
                      setQOptions,
                      qCorrect,
                      setQCorrect,
                      qRandomize,
                      setQRandomize
                    })}
                  </div>
                  
                  <div className="mt-4 sm:mt-8 space-y-4 sm:space-y-6">
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm space-y-4">
                      <label className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('question.solutionHints', 'Solution & Hints')}</label>
                      <div>
                        <label className="block text-[11px] sm:text-[12px] font-bold text-slate-500 mb-2 ml-1">{t('question.explanationOpt', 'Explanation (Optional)')}</label>
                        <textarea
                          value={qExplanation || ''}
                          onChange={(e) => setQExplanation(e.target.value)}
                          className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 outline-none transition-all text-sm"
                          rows={2}
                          placeholder={t('question.whyCorrect', 'Why is it correct?...')}
                        />
                      </div>
                      
                      <div>
                        <label className="block text-[11px] sm:text-[12px] font-bold text-slate-500 mb-2 ml-1">{t('question.learningHints', 'Learning Hints')}</label>
                        <textarea
                          value={qHints.join('\n')}
                          onChange={(e) => setQHints(e.target.value.split('\n'))}
                          className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 outline-none transition-all text-sm"
                          rows={2}
                          placeholder={t('question.oneHintPerLine', 'One hint per line...')}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column - Settings & Metadata */}
              <div className="w-full lg:w-[400px] lg:shrink-0 lg:overflow-y-auto bg-slate-50/50 lg:bg-white lg:rounded-2xl lg:border lg:border-slate-200 lg:shadow-sm pb-32 lg:pb-0">
                <div className="p-3 sm:p-4 space-y-3 sm:space-y-4">
                  {/* Status Card */}
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                    <h4 className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('question.publishing', 'Publishing')}</h4>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-xs font-bold text-slate-500">{t('question.status', 'Status')}</span>
                      <div className="flex bg-slate-100 p-1 rounded-xl shrink-0">
                        <button
                          type="button"
                          onClick={() => setQStatus('draft')}
                          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${qStatus === 'draft' ? 'bg-white text-orange-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                        >
                          {t('question.draft', 'Draft')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setQStatus('published')}
                          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${qStatus === 'published' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                        >
                          {t('question.published', 'Published')}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Classification Card */}
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-5">
                    <h4 className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('question.classification', 'Classification')}</h4>
                    
                    <div className="space-y-4">
                      <div>
                        <label className="block text-[11px] sm:text-[12px] font-bold text-slate-500 mb-2 ml-1">{t('question.categoryReq', 'Category *')}</label>
                        <ReactSelect
                          value={[{ value: 'none', label: t('question.selectCategory', 'Select Category') }, ...hierarchicalCategories.map(c => ({ value: c.id, label: '\u00A0'.repeat(c.depth * 4) + c.name }))].find(o => o.value === (qCategoryId || "none"))}
                          onChange={(option: any) => setQCategoryId(option?.value === "none" ? null : option?.value || null)}
                          options={[{ value: 'none', label: t('question.selectCategory', 'Select Category') }, ...hierarchicalCategories.map(c => ({ value: c.id, label: '\u00A0'.repeat(c.depth * 4) + c.name }))]}
                          isSearchable
                          placeholder={t('question.selectCategory', 'Select Category')}
                          menuPortalTarget={document.body}
                          styles={{
                            control: (base) => ({ ...base, borderColor: '#e2e8f0', borderRadius: '0.75rem', backgroundColor: '#f8fafc', minHeight: '44px', border: '1px solid #e2e8f0', boxShadow: 'none', fontSize: '14px', fontWeight: '500' }),
                            menu: (base) => ({ ...base, zIndex: 100, borderRadius: '0.75rem', overflow: 'hidden', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)' }),
                            menuPortal: (base) => ({ ...base, zIndex: 9999 })
                          }}
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] sm:text-[12px] font-bold text-slate-500 mb-2 ml-1">{t('question.difficultyLevelReq', 'Difficulty Level *')}</label>
                        <ReactSelect
                          value={[ { value: 'none', label: t('question.selectLevel', 'Select Level') }, ...filteredLevels.map(l => ({ value: l.id, label: `${l.name}${l.value ? ` (${l.value})` : ''}` })) ].find(o => o.value === (qLevelId || "none"))}
                          onChange={(option: any) => setQLevelId(option?.value === "none" ? null : option?.value || null)}
                          options={[ { value: 'none', label: t('question.selectLevel', 'Select Level') }, ...filteredLevels.map(l => ({ value: l.id, label: `${l.name}${l.value ? ` (${l.value})` : ''}` })) ]}
                          isSearchable
                          placeholder={t('question.selectLevel', 'Select Level')}
                          menuPortalTarget={document.body}
                          styles={{
                            control: (base) => ({ ...base, borderColor: '#e2e8f0', borderRadius: '0.75rem', backgroundColor: '#f8fafc', minHeight: '44px', border: '1px solid #e2e8f0', boxShadow: 'none', fontSize: '14px', fontWeight: '500' }),
                            menu: (base) => ({ ...base, zIndex: 100, borderRadius: '0.75rem' }),
                            menuPortal: (base) => ({ ...base, zIndex: 9999 })
                          }}
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-4">
                        <div>
                          <label className="block text-[11px] sm:text-[12px] font-bold text-slate-500 mb-2 ml-1">{t('question.tagsLabel', 'Tags')}</label>
                          <ReactSelect
                            isMulti
                            value={filteredTags.map(t => ({ value: t.id, label: t.name })).filter(o => qTags.includes(o.value))}
                            onChange={(options: any) => setQTags(options ? options.map((o: any) => o.value) : [])}
                            options={filteredTags.map(t => ({ value: t.id, label: t.name }))}
                            isSearchable
                            placeholder={t('question.addTags', 'Add tags...')}
                            menuPortalTarget={document.body}
                            styles={{
                              control: (base) => ({ ...base, borderColor: '#e2e8f0', borderRadius: '0.75rem', backgroundColor: '#f8fafc', minHeight: '44px', fontSize: '14px' }),
                              multiValue: (base) => ({ ...base, backgroundColor: '#eff6ff', borderRadius: '0.6rem', padding: '2px 6px' }),
                              multiValueLabel: (base) => ({ ...base, color: '#2563eb', fontWeight: '600' }),
                              menuPortal: (base) => ({ ...base, zIndex: 9999 })
                            }}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] sm:text-[12px] font-bold text-slate-500 mb-2 ml-1">{t('question.skillsMeasured', 'Skills Measured')}</label>
                          <ReactSelect
                            isMulti
                            value={hierarchicalSkills.map(s => ({ value: s.id, label: '\u00A0'.repeat(s.depth * 4) + s.name })).filter(o => qSkills.includes(o.value))}
                            onChange={(options: any) => setQSkills(options ? options.map((o: any) => o.value) : [])}
                            options={hierarchicalSkills.map(s => ({ value: s.id, label: '\u00A0'.repeat(s.depth * 4) + s.name }))}
                            isSearchable
                            placeholder={t('question.addSkills', 'Add skill indicators...')}
                            menuPortalTarget={document.body}
                            styles={{
                              control: (base) => ({ ...base, borderColor: '#e2e8f0', borderRadius: '0.75rem', backgroundColor: '#f8fafc', minHeight: '44px', fontSize: '14px' }),
                              multiValue: (base) => ({ ...base, backgroundColor: '#fff7ed', borderRadius: '0.6rem', padding: '2px 6px' }),
                              multiValueLabel: (base) => ({ ...base, color: '#f97316', fontWeight: '600' }),
                              menuPortal: (base) => ({ ...base, zIndex: 9999 })
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Properties Card */}
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                    <h4 className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('question.propertiesScoring', 'Properties & Scoring')}</h4>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[10px] sm:text-[11px] font-bold text-slate-400 mb-2 truncate">{t('question.points', 'Points')}</label>
                        <input
                          type="number"
                          min="0"
                          value={qPoints || 0}
                          onChange={(e) => setQPoints(parseFloat(e.target.value) || 0)}
                          className="w-full h-11 px-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 outline-none transition-all text-sm font-bold text-center"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] sm:text-[11px] font-bold text-slate-400 mb-2 truncate" title="Time Limit (Seconds)">{t('question.timeLimitSec', 'Time (s)')}</label>
                        <input
                          type="number"
                          min="1"
                          value={qTimeLimit || ''}
                          onChange={(e) => setQTimeLimit(e.target.value ? parseInt(e.target.value) : null)}
                          className="w-full h-11 px-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 outline-none transition-all text-sm font-bold text-center"
                          placeholder="∞"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] sm:text-[11px] font-bold text-slate-400 mb-2 truncate">{t('question.attempts', 'Attempts')}</label>
                        <input
                          type="number"
                          min="1"
                          value={qMaxAttempts || ''}
                          onChange={(e) => setQMaxAttempts(e.target.value ? parseInt(e.target.value) : null)}
                          className="w-full h-11 px-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 outline-none transition-all text-sm font-bold text-center"
                          placeholder="∞"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Sticky Footer Area */}
            <div className="shrink-0 border-t border-slate-100 bg-slate-50/80 backdrop-blur-md px-4 py-3 sm:px-6 sm:py-4 flex flex-col sm:flex-row items-center justify-between gap-4 sticky bottom-0 z-30">
              {/* Pagination Controls */}
              {editingItem && (onPrevious || onNext) ? (
                <div className="flex items-center gap-2 bg-white p-1.5 rounded-xl shadow-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={onFirst}
                    disabled={!hasPrevious}
                    className="p-2 sm:p-2.5 rounded-lg text-slate-500 hover:bg-slate-50 hover:text-blue-600 disabled:opacity-30 transition-all font-bold"
                    title="First"
                  >
                    <ChevronsLeft className="w-5 h-5 sm:w-6 sm:h-6" />
                  </button>
                  <button
                    type="button"
                    onClick={onPrevious}
                    disabled={!hasPrevious}
                    className="p-2 sm:p-2.5 rounded-lg text-slate-500 hover:bg-slate-50 hover:text-blue-600 disabled:opacity-30 transition-all font-bold"
                    title="Previous"
                  >
                    <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
                  </button>
                  
                  <div className="px-3 text-center min-w-[70px]">
                    <span className="text-xs sm:text-sm font-black text-slate-800 tracking-wider">
                      {currentIndex !== undefined && totalCount !== undefined ? `${currentIndex + 1} / ${totalCount}` : ''}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={onNext}
                    disabled={!hasNext}
                    className="p-2 sm:p-2.5 rounded-lg text-slate-500 hover:bg-slate-50 hover:text-blue-600 disabled:opacity-30 transition-all font-bold"
                    title="Next"
                  >
                    <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
                  </button>
                  <button
                    type="button"
                    onClick={onLast}
                    disabled={!hasNext}
                    className="p-2 sm:p-2.5 rounded-lg text-slate-500 hover:bg-slate-50 hover:text-blue-600 disabled:opacity-30 transition-all font-bold"
                    title="Last"
                  >
                    <ChevronsRight className="w-5 h-5 sm:w-6 sm:h-6" />
                  </button>
                </div>
              ) : (
                <div />
              )}

              {/* Action Buttons */}
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 sm:flex-none px-6 h-11 font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-all text-sm"
                >
                  {t('common.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  form="question-form"
                  disabled={isSaving || !qType || (!qText.trim() && !qImageUrl.trim()) || !qCategoryId || qCategoryId === 'none' || !qLevelId || qLevelId === 'none'}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-8 h-11 bg-blue-600 text-white rounded-xl shadow-lg shadow-blue-500/20 hover:bg-blue-700 disabled:opacity-50 disabled:bg-slate-300 disabled:shadow-none transition-all font-black text-xs uppercase tracking-wider"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4"/>}
                  <span>{isSaving ? t('common.saving', 'Saving...') : editingItem ? t('common.update', 'Update') : t('common.create', 'Create')}</span>
                </button>
              </div>
            </div>
          </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
