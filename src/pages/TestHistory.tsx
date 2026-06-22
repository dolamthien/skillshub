import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, orderBy, doc, getDoc, documentId } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { TestSession, Question, QuestionType, QuestionSkill } from '../types';
import { normalizeQuestion } from '../lib/utils';
import { Calendar, Award, CheckCircle2, XCircle, Search, ChevronRight, X, LayoutDashboard, AlertTriangle, Info, Brain, Target } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import QuestionRenderer from '../components/QuestionRenderer';
import { useTranslation } from 'react-i18next';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { QuestionCategory, Test } from '../types';

export default function TestHistory() {
  const { t } = useTranslation();
  const [sessions, setSessions] = useState<(TestSession & { skillResults?: any[] })[]>([]);
  const [skills, setSkills] = useState<QuestionSkill[]>([]);
  const [categories, setCategories] = useState<QuestionCategory[]>([]);
  const [tests, setTests] = useState<Test[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'card' | 'list'>('list');
  const [selectedSession, setSelectedSession] = useState<TestSession | null>(null);
  const [sessionQuestions, setSessionQuestions] = useState<Question[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [canReview, setCanReview] = useState(true);
  const [canSeeExplanation, setCanSeeExplanation] = useState(false);

  useEffect(() => {
    fetchSessions();
    fetchSkills();
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const snap = await getDocs(collection(db, 'categories'));
      setCategories(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as QuestionCategory)));
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSkills = async () => {
    try {
      const snap = await getDocs(collection(db, 'skills'));
      setSkills(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as QuestionSkill)));
    } catch (err) {
      console.error(err);
    }
  };

  const checkIsCorrect = (q: Question, answer: any) => {
    if (answer === undefined || answer === null) return false;
    
    switch (q.type) {
      case QuestionType.SINGLE_CHOICE:
      case QuestionType.TRUE_FALSE:
        return answer === q.correctAnswer;
      case QuestionType.MULTIPLE_CHOICE:
        if (!Array.isArray(answer) || !Array.isArray(q.correctAnswer)) return false;
        return answer.length === q.correctAnswer.length && 
               answer.every(val => q.correctAnswer.includes(val));
      case QuestionType.ORDERING:
      case QuestionType.MATCHING:
        return JSON.stringify(answer) === JSON.stringify(q.correctAnswer);
      case QuestionType.FILL_BLANK:
        return (answer as string).trim().toLowerCase() === (q.correctAnswer as string).trim().toLowerCase();
      default:
        return false;
    }
  };

  const skillPerformanceData = React.useMemo(() => {
    if (!selectedSession || sessionQuestions.length === 0) return [];

    const stats: Record<string, { correct: number; total: number }> = {};
    
    sessionQuestions.forEach(q => {
      const correct = checkIsCorrect(q, selectedSession.answers[q.id]);
      const qSkills = q.skills && q.skills.length > 0 ? q.skills : ['uncategorized'];
      
      qSkills.forEach(sId => {
        if (!stats[sId]) stats[sId] = { correct: 0, total: 0 };
        stats[sId].total++;
        if (correct) stats[sId].correct++;
      });
    });

    return Object.entries(stats).map(([sId, data]) => {
      const skillName = skills.find(s => s.id === sId)?.name || (sId === 'uncategorized' ? t('common.other', 'Other') : sId);
      return {
        name: skillName,
        correct: data.correct,
        incorrect: data.total - data.correct,
        percentage: Math.round((data.correct / data.total) * 100)
      };
    }).sort((a, b) => b.percentage - a.percentage);
  }, [selectedSession, sessionQuestions, skills, t]);

  const fetchSessions = async () => {
    if (!auth.currentUser) return;
    try {
      const q = query(
        collection(db, 'testSessions'),
        where('userId', '==', auth.currentUser.uid),
        orderBy('completedAt', 'desc')
      );
      const snap = await getDocs(q);
      const sessionsData = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as TestSession));
      
      // Fetch associated tests to show categories and calculate skills if needed
      const testIds = Array.from(new Set(sessionsData.map(s => s.testId)));
      let testsData: Test[] = [];
      if (testIds.length > 0) {
        // Simple fetch for tests (could be chunked if many)
        const testsSnap = await getDocs(query(collection(db, 'tests'), where(documentId(), 'in', testIds)));
        testsData = testsSnap.docs.map(d => ({ id: d.id, ...d.data() } as Test));
        setTests(testsData);
      }

      // Enrich sessions with skill results for the dashboard chart
      const enriched = await Promise.all(sessionsData.map(async (session, idx) => {
        if (idx === 0) { // Only enrich the latest for performance, or all if needed
          const test = testsData.find(t => t.id === session.testId);
          if (test && test.questionIds.length > 0) {
            const qSnap = await getDocs(query(collection(db, 'questions'), where(documentId(), 'in', test.questionIds)));
            const qData = qSnap.docs.map(d => normalizeQuestion({ id: d.id, ...d.data() }));
            
            const stats: Record<string, { correct: number; total: number }> = {};
            qData.forEach(q => {
               const correct = checkIsCorrect(q, session.answers[q.id]);
               const qSkills = q.skills && q.skills.length > 0 ? q.skills : ['uncategorized'];
               qSkills.forEach(sId => {
                 if (!stats[sId]) stats[sId] = { correct: 0, total: 0 };
                 stats[sId].total++;
                 if (correct) stats[sId].correct++;
               });
            });

            const skillResults = Object.entries(stats).map(([sId, data]) => ({
              skillId: sId,
              correctCount: data.correct,
              incorrectCount: data.total - data.correct
            }));
            return { ...session, skillResults };
          }
        }
        return session;
      }));

      setSessions(enriched);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadSessionDetails = async (session: TestSession) => {
    setSelectedSession(session);
    setLoadingDetails(true);
    try {
      const testDoc = await getDoc(doc(db, 'tests', session.testId));
      if (testDoc.exists()) {
        const tData = testDoc.data();
        const questionIds = tData.questionIds as string[];
        setCanReview(tData.showResultsAfter === 'immediately');
        setCanSeeExplanation(tData.showExplanation ?? true);
        
        if (questionIds.length > 0 && tData.showResultsAfter === 'immediately') {
          const qSnap = await getDocs(query(collection(db, 'questions'), where(documentId(), 'in', questionIds)));
          const qData = qSnap.docs.map(d => normalizeQuestion({ id: d.id, ...d.data() }));
        let orderedQs = questionIds.map(id => qData.find(q => q.id === id)!).filter(Boolean);
        
        // If the session saved the exact question order, use it instead
        if ((session as any).questionOrder) {
          orderedQs = ((session as any).questionOrder as string[]).map(id => orderedQs.find(q => q.id === id)!).filter(Boolean);
        }

        // Apply option shuffles if saved
        if ((session as any).optionShuffles) {
          const shuffles = (session as any).optionShuffles;
          orderedQs.forEach(q => {
             if (shuffles[q.id] && q.options && q.options.length > 0) {
                const indices = shuffles[q.id];
                const oldOptions = [...q.options];
                q.options = indices.map((i: number) => oldOptions[i]);

                if (q.type === QuestionType.SINGLE_CHOICE && typeof q.correctAnswer === 'number') {
                  q.correctAnswer = indices.indexOf(q.correctAnswer);
                } else if (q.type === QuestionType.MULTIPLE_CHOICE && Array.isArray(q.correctAnswer)) {
                  q.correctAnswer = q.correctAnswer.map((oldIdx: number) => indices.indexOf(oldIdx)).sort();
                } else if (q.type === QuestionType.MATCHING && Array.isArray(q.correctAnswer)) {
                  const oldCorrect = [...q.correctAnswer];
                  q.correctAnswer = indices.map((i: number) => oldCorrect[i]);
                } else if (q.type === QuestionType.ORDERING && Array.isArray(q.correctAnswer)) {
                  q.correctAnswer = q.correctAnswer.map((oldIdx: number) => indices.indexOf(oldIdx));
                }
             }
          });
        }
        
        setSessionQuestions(orderedQs);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingDetails(false);
    }
  };

  if (loading) return <div>{t('common.loading', 'Loading history...')}</div>;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight uppercase">{t('testHistory.achievements', 'Your Achievements')}</h1>
          <p className="text-slate-500 font-medium text-sm mt-1">{t('testHistory.trackMsg', 'Track your progress and review previous SkillHub evaluations.')}</p>
        </div>
        <div className="flex bg-slate-100 p-1 rounded-xl shadow-inner border border-slate-200/50 self-start sm:self-auto">
          <button
            onClick={() => setViewMode('card')}
            className={`p-2 rounded-lg transition-all ${viewMode === 'card' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            title="Card View"
          >
            <LayoutDashboard className="w-5 h-5" />
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`p-2 rounded-lg transition-all ${viewMode === 'list' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            title="List View"
          >
            <div className="flex flex-col gap-0.5 px-0.5">
              <div className="w-4 h-0.5 bg-current rounded-full" />
              <div className="w-4 h-0.5 bg-current rounded-full" />
              <div className="w-4 h-0.5 bg-current rounded-full" />
            </div>
          </button>
        </div>
      </div>

      {sessions.length > 0 && (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-[2rem] border border-blue-100 p-6 shadow-xl shadow-blue-500/5 mb-8"
        >
          <div className="flex flex-col lg:flex-row gap-8 items-center">
            <div className="w-full lg:w-1/3">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white">
                  <Award className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-black text-slate-900 uppercase tracking-widest">{t('testHistory.latestResult', 'Latest Result')}</h2>
              </div>
              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-400 uppercase">{t('testHistory.score', 'Score')}</span>
                  <span className="text-xs font-black text-blue-600">{Math.round((sessions[0].score / sessions[0].totalQuestions) * 100)}%</span>
                </div>
                <div className="text-3xl font-black text-slate-900 mb-1">{sessions[0].score}<span className="text-lg text-slate-300">/{sessions[0].totalQuestions}</span></div>
                <p className="text-sm font-bold text-slate-600 truncate">{sessions[0].testTitle}</p>
                <div className="mt-4 pt-4 border-t border-slate-200/50 flex flex-wrap gap-2">
                  {tests.find(t => t.id === sessions[0].testId)?.categoryId && (
                    <span className="px-2 py-1 rounded-lg bg-blue-100 text-blue-700 text-[10px] font-bold uppercase tracking-tight">
                      {categories.find(c => c.id === tests.find(t => t.id === sessions[0].testId)?.categoryId)?.name}
                    </span>
                  )}
                  <span className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[10px] font-bold uppercase tracking-tight">
                    {sessions[0].completedAt?.toDate().toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>
            
            <div className="w-full lg:w-2/3 h-[240px]">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
                  <Target className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-black text-slate-900 uppercase tracking-widest">{t('testHistory.skillEvaluation', 'Skill Evaluation')}</h2>
              </div>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sessions[0].skillResults || []} margin={{ left: 20, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis 
                    dataKey="skillId" 
                    tick={(props: any) => {
                      const { x, y, payload } = props;
                      const skill = skills.find(s => s.id === payload.value);
                      const label = skill?.name || payload.value;
                      const truncated = label.length > 12 ? label.substring(0, 10) + '...' : label;
                      return (
                        <g transform={`translate(${x},${y})`}>
                          <text y={15} textAnchor="middle" fill="#94a3b8" fontSize={10} fontWeight={600}>
                            {truncated}
                          </text>
                        </g>
                      );
                    }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip 
                     cursor={{ fill: '#f8fafc' }}
                     content={({ active, payload }) => {
                       if (active && payload && payload.length) {
                         const data = payload[0].payload;
                         const skill = skills.find(s => s.id === data.skillId);
                         const skillName = skill?.name || data.skillId;
                         return (
                           <div className="bg-white p-3 rounded-xl shadow-xl border border-slate-100 text-xs">
                             <p className="font-bold text-slate-900 mb-1">{skillName}</p>
                             <div className="flex flex-col gap-1 text-[13px]">
                               <span className="text-green-600 font-bold">{t('testHistory.correct', 'Correct')}: {data.correctCount}</span>
                               <span className="text-red-500 font-bold">{t('testHistory.incorrect', 'Incorrect')}: {data.incorrectCount}</span>
                             </div>
                           </div>
                         );
                       }
                       return null;
                     }}
                  />
                  <Bar dataKey="correctCount" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} barSize={32} />
                  <Bar dataKey="incorrectCount" stackId="a" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </motion.div>
      )}

      <div className={viewMode === 'card' ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" : "grid grid-cols-1 gap-4"}>
        {sessions.length === 0 ? (
          <div className="md:col-span-3 bg-white rounded-2xl p-12 text-center border border-slate-100 italic text-slate-400">
            {t('testHistory.noHistory', 'No test history found. Complete an evaluation to see results here!')}
          </div>
        ) : (
          sessions.map((session, idx) => (
            <motion.div
              initial={{ opacity: 0, x: -20, y: viewMode === 'card' ? 20 : 0 }}
              animate={{ opacity: 1, x: 0, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              key={session.id}
              onClick={() => loadSessionDetails(session)}
              className={`bg-white rounded-2xl shadow-sm border border-slate-100 hover:shadow-md hover:border-blue-200 transition-all cursor-pointer group flex ${viewMode === 'card' ? 'flex-col p-6' : 'flex-col sm:flex-row sm:items-center justify-between gap-4 p-6'}`}
            >
              <div className="flex items-center gap-4">
                <div className={`rounded-xl flex items-center justify-center shrink-0 ${viewMode === 'card' ? 'p-3 bg-white border border-slate-100 shadow-sm mb-4 w-fit' : 'p-4 bg-blue-50 text-blue-600'}`}>
                   <Award className={viewMode === 'card' ? "w-6 h-6 text-blue-600" : "w-8 h-8"}/>
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className={`font-bold text-slate-900 group-hover:text-blue-600 transition-colors uppercase tracking-tight ${viewMode === 'card' ? 'text-base' : 'text-lg'}`}>
                      {session.testTitle}
                    </h3>
                    {tests.find(t => t.id === session.testId)?.categoryId && (
                      <span className="px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-600 text-[10px] font-bold uppercase tracking-wider shrink-0 border border-blue-100">
                        {categories.find(c => c.id === tests.find(t => t.id === session.testId)?.categoryId)?.name}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-sm text-slate-400">
                    <span className="flex items-center gap-1"><Calendar className="w-4 h-4"/> {session.completedAt?.toDate().toLocaleDateString()}</span>
                    <span>•</span>
                    <span className={viewMode === 'card' ? 'hidden sm:inline' : ''}>{session.totalQuestions} {t('userDashboard.qs', 'Qs')}</span>
                  </div>
                </div>
              </div>

              <div className={`flex items-center justify-between sm:justify-end gap-8 ${viewMode === 'card' ? 'mt-6 pt-4 border-t border-slate-50' : ''}`}>
                <div className="text-right">
                   <p className={`font-black text-slate-900 leading-none ${viewMode === 'card' ? 'text-xl' : 'text-2xl'}`}>
                     {session.score}<span className="text-sm font-bold text-slate-400">/{session.totalQuestions}</span>
                   </p>
                   <p className="text-[10px] font-bold text-slate-400 uppercase mt-1">{t('testHistory.finalScore', 'Final Score')}</p>
                </div>
                <div className="p-2 rounded-full bg-slate-50 text-slate-400 group-hover:bg-blue-600 group-hover:text-white transition-all shadow-sm group-hover:shadow-blue-500/20">
                  <ChevronRight className="w-5 h-5"/>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>

      <AnimatePresence>
        {selectedSession && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedSession(null)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
                <div>
                  <h3 className="text-xl font-bold">{selectedSession.testTitle}</h3>
                  <p className="text-sm text-slate-500">{t('testHistory.reviewAttempt', 'Reviewing Attempt on {{date}}', { date: selectedSession.completedAt?.toDate()?.toLocaleString() })}</p>
                </div>
                <button onClick={() => setSelectedSession(null)} className="p-2 hover:bg-slate-100 rounded-lg"><X className="w-5 h-5"/></button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-8">
                {loadingDetails ? (
                  <div className="flex justify-center p-12">
                     <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-600"></div>
                  </div>
                ) : !canReview ? (
                  <div className="text-center p-12 text-slate-500">
                    <AlertTriangle className="w-12 h-12 text-slate-300 mx-auto mb-4"/>
                    <p>{t('testHistory.notAvailable', 'Details for this test are not available yet.')}</p>
                  </div>
                ) : (
                  <>
                    {skillPerformanceData.length > 0 && (
                      <div className="bg-slate-50/50 border border-slate-100 rounded-3xl p-6 mb-8">
                        <div className="flex items-center gap-2 mb-6">
                          <Brain className="w-5 h-5 text-blue-600" />
                          <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider">{t('testHistory.skillPerformance', 'Skill Analysis')}</h4>
                        </div>
                        <div 
                          className="w-full overflow-x-hidden" 
                          style={{ height: `${Math.max(240, skillPerformanceData.length * 48)}px` }}
                        >
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                              data={skillPerformanceData}
                              layout="vertical"
                              margin={{ top: 5, right: 30, left: 10, bottom: 5 }}
                              barGap={0}
                            >
                              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                              <XAxis type="number" hide />
                                <YAxis 
                                  dataKey="name" 
                                  type="category" 
                                  width={100}
                                  tick={(props: any) => {
                                    const { x, y, payload } = props;
                                    const label = payload.value;
                                    const truncated = label.length > 20 ? label.substring(0, 17) + '...' : label;
                                    return (
                                      <g transform={`translate(${x},${y})`}>
                                        <text x={-5} y={0} dy={4} textAnchor="end" fill="#64748b" fontSize={9} fontWeight={600}>
                                          {truncated}
                                        </text>
                                      </g>
                                    );
                                  }}
                                  axisLine={false}
                                  tickLine={false}
                                />
                              <Tooltip 
                                cursor={{ fill: 'transparent' }}
                                content={({ active, payload }) => {
                                  if (active && payload && payload.length) {
                                    const data = payload[0].payload;
                                    return (
                                      <div className="bg-white p-3 rounded-xl shadow-xl border border-slate-100 text-xs">
                                        <p className="font-bold text-slate-900 mb-1">{data.name}</p>
                                        <div className="flex items-center gap-4">
                                          <span className="text-green-600 font-bold">{t('testHistory.correct', 'Correct')}: {data.correct}</span>
                                          <span className="text-red-500 font-bold">{t('testHistory.incorrect', 'Incorrect')}: {data.incorrect}</span>
                                        </div>
                                        <div className="mt-2 text-[10px] text-slate-400 font-bold uppercase">{t('testHistory.proficiency', 'Proficiency')}: {data.percentage}%</div>
                                      </div>
                                    );
                                  }
                                  return null;
                                }}
                              />
                              <Bar dataKey="correct" stackId="a" fill="#22c55e" radius={[0, 0, 0, 0]} barSize={24} />
                              <Bar dataKey="incorrect" stackId="a" fill="#ef4444" radius={[0, 8, 8, 0]} barSize={24} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    )}

                    {sessionQuestions.map((q, idx) => (
                      <div key={q.id} className="relative">
                        <div className="absolute -left-3 top-0 bottom-0 w-1 bg-slate-100 rounded-full" />
                        <div className="mb-4 flex items-center gap-2">
                          <span className="w-6 h-6 flex items-center justify-center bg-slate-900 text-white rounded-full text-xs font-bold">{idx + 1}</span>
                          <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest">{q.type.replace('_', ' ')}</span>
                        </div>
                        <QuestionRenderer
                          question={q}
                          selectedAnswer={selectedSession.answers[q.id]}
                          onAnswerChange={() => {}}
                          disabled={true}
                          showFeedback={true}
                        />
                        {canSeeExplanation && q.explanation && (
                          <div className="mt-4 bg-blue-50/50 border border-blue-100 p-4 rounded-xl">
                              <div className="flex items-center gap-2 text-blue-800 font-bold mb-2 text-sm">
                                <Info className="w-4 h-4" /> {t('question.explanation', 'Explanation')}
                              </div>
                              <div className="text-slate-700 text-sm pl-6">{q.explanation}</div>
                          </div>
                        )}
                      </div>
                    ))}
                  </>
                )}
              </div>

              <div className="p-6 bg-slate-50 border-t border-slate-100 sticky bottom-0 flex justify-between items-center">
                 <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-green-500"/>
                    <span className="text-sm font-bold text-slate-700">{selectedSession.score} {t('testHistory.correct', 'Correct')}</span>
                 </div>
                 <div className="flex items-center gap-2">
                    <XCircle className="w-5 h-5 text-red-500"/>
                    <span className="text-sm font-bold text-slate-700">{selectedSession.totalQuestions - selectedSession.score} {t('testHistory.incorrect', 'Incorrect')}</span>
                 </div>
                 <div className="text-xl font-black text-slate-900">
                    {((selectedSession.score / selectedSession.totalQuestions) * 100).toFixed(0)}%
                 </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
