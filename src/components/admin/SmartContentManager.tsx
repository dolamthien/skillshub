import React, { useState } from 'react';
import { Wand2, Sparkles, FileStack, BookOpen, BrainCircuit, ChevronRight, LayoutTemplate } from 'lucide-react';
import { motion } from 'motion/react';
import { SmartDataGeneratorModal } from './SmartDataGeneratorModal';
import { SmartBuilderModal } from './SmartBuilderModal';
import { QuestionCategory, QuestionLevel, QuestionSkill, QuestionTag } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { useTranslation } from 'react-i18next';

interface SmartContentManagerProps {
  categories: QuestionCategory[];
  skills: QuestionSkill[];
  levels: QuestionLevel[];
  tags: QuestionTag[];
  fetchData: (showLoading?: boolean) => void;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
}

export const SmartContentManager: React.FC<SmartContentManagerProps> = ({
  categories,
  skills,
  levels,
  tags,
  fetchData,
  showConfirm
}) => {
  const { setPageTitle } = useAuth();
  const { t } = useTranslation();
  const [isGeneratorOpen, setIsGeneratorOpen] = useState(false);
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);

  React.useEffect(() => {
    setPageTitle('Smart Content AI');
  }, [setPageTitle]);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-12 shadow-2xl">
        <div className="absolute top-0 right-0 -mt-12 -mr-12 w-64 md:w-96 h-64 md:h-96 bg-indigo-500 rounded-full blur-3xl opacity-20" />
        <div className="absolute bottom-0 left-0 -mb-12 -ml-12 w-64 md:w-96 h-64 md:h-96 bg-blue-500 rounded-full blur-3xl opacity-20" />
        
        <div className="relative flex flex-col lg:flex-row items-center gap-10 lg:gap-16">
          <div className="flex-1 space-y-6 sm:space-y-8 text-center lg:text-left w-full">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 bg-indigo-500/10 text-indigo-300 text-[10px] sm:text-xs font-bold uppercase tracking-[0.2em] rounded-full border border-indigo-400/20 backdrop-blur-sm self-center lg:self-start mx-auto lg:mx-0 w-max">
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              {t('smartContent.aiPowered', 'AI-Powered Content Engine')}
            </div>
            
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white leading-[1.1] tracking-tight">
              {t('smartContent.transformYour', 'Transform Your')} <br className="hidden sm:block" />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-400">{t('smartContent.knowledgeBase', 'Knowledge Base')}</span>
            </h2>
            
            <p className="text-base sm:text-lg text-slate-300 max-w-xl leading-relaxed mx-auto lg:mx-0 font-medium">
              {t('smartContent.heroDesc', 'Upload lectures, PDFs, or images. Our AI engine instantly analyzes the structure and generates production-ready assessments mapped to your exact requirements.')}
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start pt-2 sm:pt-4 w-full max-w-md mx-auto lg:mx-0">
              <button 
                onClick={() => setIsGeneratorOpen(true)}
                className="group relative px-6 sm:px-8 py-4 bg-indigo-600 text-white font-bold rounded-2xl hover:bg-indigo-500 transition-all shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-3 overflow-hidden w-full sm:w-auto"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/10 to-white/0 -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
                <Wand2 className="w-5 h-5 shrink-0" />
                <span className="whitespace-nowrap">{t('smartContent.generateData', 'Generate Data')}</span>
              </button>
              
              <button 
                onClick={() => setIsBuilderOpen(true)}
                className="px-6 sm:px-8 py-4 bg-slate-800 text-white font-bold rounded-2xl shadow-lg border border-slate-700 hover:bg-slate-700 transition-colors flex items-center justify-center gap-2 w-full sm:w-auto"
              >
                <LayoutTemplate className="w-5 h-5 shrink-0" />
                <span className="whitespace-nowrap">{t('smartContent.smartBuilder', 'Smart Builder')}</span>
              </button>
            </div>
          </div>
          
          {/* Features Grid - Mobile optimized */}
          <div className="flex-1 w-full max-w-[280px] sm:max-w-md mx-auto">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 lg:gap-6">
              <FeatureCard 
                icon={<FileStack className="w-6 h-6 text-blue-400" />}
                title={t('smartContent.multiFormat', 'Multi-format')}
                desc={t('smartContent.multiFormatDesc', 'PDF, docs, and images')}
                className="sm:translate-y-6"
              />
              <FeatureCard 
                icon={<BrainCircuit className="w-6 h-6 text-indigo-400" />}
                title={t('smartContent.deepAnalysis', 'Deep Analysis')}
                desc={t('smartContent.deepAnalysisDesc', 'NLP skills extraction')}
              />
              <FeatureCard 
                icon={<BookOpen className="w-6 h-6 text-emerald-400" />}
                title={t('smartContent.autoTaxonomy', 'Auto-Taxonomy')}
                desc={t('smartContent.autoTaxonomyDesc', 'Smart categorization')}
                className="sm:translate-y-6"
              />
              <FeatureCard 
                icon={<Sparkles className="w-6 h-6 text-cyan-400" />}
                title={t('smartContent.matrixReady', 'Matrix Ready')}
                desc={t('smartContent.matrixReadyDesc', 'Structured output')}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        <MetricCard label={t('smartContent.totalProcessed', 'Total Processed')} value={t('smartContent.zeroItems', '0 Items')} />
        <MetricCard label={t('smartContent.modelAccuracy', 'Model Accuracy')} value="98.5%" />
        <MetricCard label={t('smartContent.activeWorkers', 'Active Workers')} value={t('smartContent.ready', 'Ready')} />
      </div>

      <SmartDataGeneratorModal 
        isOpen={isGeneratorOpen}
        onClose={() => setIsGeneratorOpen(false)}
        categories={categories}
        skills={skills}
        levels={levels}
        tags={tags}
        fetchData={fetchData}
      />

      <SmartBuilderModal
        isOpen={isBuilderOpen}
        onClose={() => setIsBuilderOpen(false)}
        categories={categories}
        skills={skills}
        levels={levels}
        tags={tags}
        fetchData={fetchData}
        showConfirm={showConfirm}
      />
    </div>
  );
};

const FeatureCard = ({ icon, title, desc, className = '' }: { icon: React.ReactNode, title: string, desc: string, className?: string }) => (
  <div className={`bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-2xl p-5 shadow-sm hover:shadow-lg hover:bg-slate-800 transition-all ${className}`}>
    <div className="mb-3 p-2.5 bg-slate-700/30 w-max rounded-xl">{icon}</div>
    <div className="font-bold text-white mb-1">{title}</div>
    <div className="text-sm text-slate-400">{desc}</div>
  </div>
);

const MetricCard = ({ label, value }: { label: string, value: string }) => (
  <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center">
    <div className="text-slate-500 text-sm font-bold uppercase tracking-wider mb-1">{label}</div>
    <div className="text-2xl sm:text-3xl font-black text-slate-900">{value}</div>
  </div>
);
