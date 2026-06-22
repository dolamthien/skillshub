import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { TestSession, Test, Question, QuestionCategory, QuestionSkill } from '../../types';
import { useTranslation } from 'react-i18next';
import { Sparkles, Brain, Loader2, RefreshCw, MessageSquare } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { motion, AnimatePresence } from 'motion/react';

interface ProfessionalInsightsProps {
  userId: string;
}

export default function ProfessionalInsights({ userId }: ProfessionalInsightsProps) {
  const { t, i18n } = useTranslation();
  const [insights, setInsights] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateInsights = async () => {
    setGenerating(true);
    setError(null);
    try {
      // 1. Fetch relevant data for analysis
      const q = query(collection(db, 'test_sessions'), where('userId', '==', userId));
      const sessionSnap = await getDocs(q);
      const sessionData = sessionSnap.docs.map(d => ({ id: d.id, ...d.data() } as TestSession));

      if (sessionData.length === 0) {
        setError('No test data available for analysis.');
        setGenerating(false);
        return;
      }

      // Fetch Categories & Skills mapping
      const [catSnap, skillSnap] = await Promise.all([
        getDocs(collection(db, 'categories')),
        getDocs(collection(db, 'skills'))
      ]);
      const catMap: Record<string, string> = {};
      catSnap.docs.forEach(d => catMap[d.id] = (d.data() as QuestionCategory).name);
      const skillMap: Record<string, string> = {};
      skillSnap.docs.forEach(d => skillMap[d.id] = (d.data() as QuestionSkill).name);

      // Fetch tests to get categories
      const testIds = Array.from(new Set(sessionData.map(s => s.testId)));
      const testPromises = testIds.map(id => getDoc(doc(db, 'tests', id)));
      const testSnaps = await Promise.all(testPromises);
      const testToCategory: Record<string, string> = {};
      testSnaps.forEach(snap => {
        if (snap.exists()) {
          const tData = snap.data() as Test;
          if (tData.categoryId) testToCategory[snap.id] = catMap[tData.categoryId] || 'Unknown';
        }
      });

      // Prepare summary for AI
      const summary = {
        totalTests: sessionData.length,
        averageScore: Math.round(sessionData.reduce((acc, s) => acc + s.score, 0) / sessionData.length),
        recentTests: sessionData.slice(-5).map(s => ({
          title: s.testTitle,
          category: testToCategory[s.testId],
          score: s.score
        })),
        // Group by category
        categoryStats: sessionData.reduce((acc: any, s) => {
          const cat = testToCategory[s.testId] || 'Other';
          if (!acc[cat]) acc[cat] = { count: 0, avgScore: 0 };
          acc[cat].avgScore = (acc[cat].avgScore * acc[cat].count + s.score) / (acc[cat].count + 1);
          acc[cat].count++;
          return acc;
        }, {})
      };

      // 2. Call API
      const res = await fetch('/api/profile/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          performanceData: summary,
          language: i18n.language 
        })
      });

      if (!res.ok) throw new Error('API request failed');
      const data = await res.json();
      setInsights(data.text);
      // Save to localStorage for persistence in session
      localStorage.setItem(`insights_${userId}`, JSON.stringify({ text: data.text, timestamp: Date.now() }));
    } catch (err: any) {
      console.error(err);
      setError(t('common.error', 'Failed to generate insights. Please try again.'));
    } finally {
      setGenerating(false);
    }
  };

  useEffect(() => {
    const cached = localStorage.getItem(`insights_${userId}`);
    if (cached) {
      const { text, timestamp } = JSON.parse(cached);
      // Valid for 24h
      if (Date.now() - timestamp < 24 * 60 * 60 * 1000) {
        setInsights(text);
      }
    }
  }, [userId]);

  return (
    <div className="space-y-6">
      <div className="bg-slate-900 rounded-[2rem] p-8 text-white relative overflow-hidden group">
        {/* Abstract decor */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/20 blur-[80px] pointer-events-none -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-indigo-500/10 blur-[60px] pointer-events-none translate-y-1/2 -translate-x-1/4" />
        
        <div className="relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/20 border border-blue-500/30 text-blue-300 text-[10px] font-black uppercase tracking-widest">
                <Sparkles className="w-3 h-3" />
                AI Powered Analyst
              </div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight">{t('profile.insights.title')}</h2>
              <p className="text-slate-400 text-sm max-w-xl leading-relaxed">
                {t('profile.insights.aiDesc')}
              </p>
            </div>
            
            <button
              onClick={generateInsights}
              disabled={generating}
              className={`flex items-center justify-center gap-3 px-6 py-4 rounded-2xl font-black text-sm transition-all shadow-xl ${generating ? 'bg-slate-800 text-slate-500 cursor-not-allowed' : 'bg-white text-slate-900 hover:bg-blue-50 hover:scale-105 active:scale-95 shadow-white/10'}`}
            >
              {generating ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  {t('profile.insights.generating')}
                </>
              ) : (
                <>
                  <Brain className="w-5 h-5" />
                  {insights ? t('common.update', 'Regenerate Analysis') : t('profile.insights.generate')}
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {error ? (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="p-6 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-4 text-red-700"
          >
            <AlertCircle className="w-6 h-6 shrink-0" />
            <p className="text-sm font-bold">{error}</p>
          </motion.div>
        ) : insights ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden"
          >
            <div className="p-6 sm:p-10">
              <div className="flex items-center gap-3 mb-8 pb-4 border-b border-slate-100">
                <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600">
                   <MessageSquare className="w-5 h-5" />
                </div>
                <h3 className="font-black text-slate-900 tracking-tight">Report #\{userId.substring(0, 6)}</h3>
              </div>
              
              <div className="markdown-body text-slate-700 leading-relaxed max-w-none">
                <ReactMarkdown>{insights}</ReactMarkdown>
              </div>
            </div>
            
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-between items-center">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">Generated by SkillHub Architecture Engine • Gemini Flash 3.0</p>
              <button 
                onClick={generateInsights}
                className="p-2 text-slate-400 hover:text-blue-600 transition-colors"
                title="Refresh analysis"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        ) : !generating && (
          <div className="py-20 text-center space-y-4 opacity-40">
             <Brain className="w-20 h-20 text-slate-200 mx-auto" />
             <p className="text-slate-500 font-bold uppercase tracking-[0.2em] text-xs">Awaiting Analysis Command</p>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function AlertCircle(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2003/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}
