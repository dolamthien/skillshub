import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { TestSession, Test, Question, QuestionCategory, QuestionSkill } from '../../types';
import { 
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, 
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Cell
} from 'recharts';
import { useTranslation } from 'react-i18next';
import { LayoutDashboard, Award, Target, TrendingUp, AlertCircle, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';

interface ProfileAnalyticsProps {
  userId: string;
}

export default function ProfileAnalytics({ userId }: ProfileAnalyticsProps) {
  const { t } = useTranslation();
  const [sessions, setSessions] = useState<TestSession[]>([]);
  const [tests, setTests] = useState<Record<string, Test>>({});
  const [categories, setCategories] = useState<Record<string, QuestionCategory>>({});
  const [skills, setSkills] = useState<Record<string, QuestionSkill>>({});
  const [allQuestions, setAllQuestions] = useState<Record<string, Question>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [userId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      // 1. Fetch Sessions
      const q = query(collection(db, 'test_sessions'), where('userId', '==', userId));
      const sessionSnap = await getDocs(q);
      const sessionData = sessionSnap.docs.map(d => ({ id: d.id, ...d.data() } as TestSession));
      setSessions(sessionData);

      if (sessionData.length === 0) {
        setLoading(false);
        return;
      }

      // 2. Fetch Categories & Skills
      const [catSnap, skillSnap] = await Promise.all([
        getDocs(collection(db, 'categories')),
        getDocs(collection(db, 'skills'))
      ]);

      const catMap: Record<string, QuestionCategory> = {};
      catSnap.docs.forEach(doc => catMap[doc.id] = { id: doc.id, ...doc.data() } as QuestionCategory);
      setCategories(catMap);

      const skillMap: Record<string, QuestionSkill> = {};
      skillSnap.docs.forEach(doc => skillMap[doc.id] = { id: doc.id, ...doc.data() } as QuestionSkill);
      setSkills(skillMap);

      // 3. Fetch Unique Tests
      const testIds = Array.from(new Set(sessionData.map(s => s.testId)));
      const testPromises = testIds.map(id => getDoc(doc(db, 'tests', id)));
      const testSnaps = await Promise.all(testPromises);
      const testMap: Record<string, Test> = {};
      testSnaps.forEach(snap => {
        if (snap.exists()) testMap[snap.id] = { id: snap.id, ...snap.data() } as Test;
      });
      setTests(testMap);

      // 4. Fetch All Questions involved
      // This is a bit heavy, but needed for skill analysis
      const questionIds = Array.from(new Set(sessionData.flatMap(s => Object.keys(s.answers))));
      // Firestore has 10 elements limit for 'in' query. We fetch them manually or chunked.
      // For MVP, we'll fetch them in chunks.
      const questionMap: Record<string, Question> = {};
      const CHUNK_SIZE = 30;
      for (let i = 0; i < questionIds.length; i += CHUNK_SIZE) {
        const chunk = questionIds.slice(i, i + CHUNK_SIZE);
        const qSnap = await getDocs(query(collection(db, 'questions'), where('__name__', 'in', chunk)));
        qSnap.docs.forEach(d => questionMap[d.id] = { id: d.id, ...d.data() } as Question);
      }
      setAllQuestions(questionMap);

    } catch (err) {
      console.error('Analytics Fetch Error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Process data for charts
  const categoryStats = useMemo(() => {
    const stats: Record<string, { total: number; correct: number; name: string }> = {};
    
    sessions.forEach(session => {
      const test = tests[session.testId];
      if (!test || !test.categoryId) return;
      
      const catId = test.categoryId;
      const catName = categories[catId]?.name || 'Unknown';
      
      if (!stats[catId]) stats[catId] = { total: 0, correct: 0, name: catName };
      
      // Calculate individual question accuracy from this session
      Object.entries(session.answers).forEach(([qId, answer]) => {
        const q = allQuestions[qId];
        if (!q) return;
        
        stats[catId].total++;
        
        // Simpler check for correctness (MVP level logic)
        let isCorrect = false;
        if (q.type === 'SINGLE_CHOICE' || q.type === 'TRUE_FALSE') {
          isCorrect = answer === q.correctAnswer;
        } else if (q.type === 'MULTIPLE_CHOICE') {
          const correctSet = new Set(Array.isArray(q.correctAnswer) ? q.correctAnswer : []);
          const answersArr = Array.isArray(answer) ? answer : [];
          isCorrect = answersArr.length === correctSet.size && answersArr.every(a => correctSet.has(a));
        } else if (q.type === 'FILL_BLANK') {
          isCorrect = String(answer).trim().toLowerCase() === String(q.correctAnswer).trim().toLowerCase();
        }
        
        if (isCorrect) stats[catId].correct++;
      });
    });

    return Object.values(stats).map(s => ({
      name: s.name,
      score: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
      fullMark: 100
    }));
  }, [sessions, tests, categories, allQuestions]);

  const skillStats = useMemo(() => {
    const stats: Record<string, { total: number; correct: number; name: string }> = {};
    
    sessions.forEach(session => {
      Object.entries(session.answers).forEach(([qId, answer]) => {
        const q = allQuestions[qId];
        if (!q || !q.skills) return;
        
        // Simpler check for correctness
        let isCorrect = false;
        if (q.type === 'SINGLE_CHOICE' || q.type === 'TRUE_FALSE') {
          isCorrect = answer === q.correctAnswer;
        } else if (q.type === 'MULTIPLE_CHOICE') {
          const correctSet = new Set(Array.isArray(q.correctAnswer) ? q.correctAnswer : []);
          const answersArr = Array.isArray(answer) ? answer : [];
          isCorrect = answersArr.length === correctSet.size && answersArr.every(a => correctSet.has(a));
        } else if (q.type === 'FILL_BLANK') {
          isCorrect = String(answer).trim().toLowerCase() === String(q.correctAnswer).trim().toLowerCase();
        }
        
        q.skills.forEach(skillId => {
          const sName = skills[skillId]?.name || 'Unknown';
          if (!stats[skillId]) stats[skillId] = { total: 0, correct: 0, name: sName };
          stats[skillId].total++;
          if (isCorrect) stats[skillId].correct++;
        });
      });
    });

    return Object.values(stats)
      .map(s => ({
        name: s.name,
        accuracy: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
        count: s.total
      }))
      .sort((a, b) => b.accuracy - a.accuracy);
  }, [sessions, skills, allQuestions]);

  if (loading) return (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
      <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
      <p className="text-slate-500 font-medium">{t('profile.insights.generating')}</p>
    </div>
  );

  if (sessions.length === 0) return (
    <div className="text-center py-20 bg-white rounded-[2rem] border-2 border-dashed border-slate-200">
      <Award className="w-16 h-16 text-slate-200 mx-auto mb-4" />
      <h3 className="text-base font-bold text-slate-800 mb-2">{t('profile.analytics.noData')}</h3>
    </div>
  );

  const avgScore = Math.round(sessions.reduce((acc, s) => acc + s.score, 0) / sessions.length);

  return (
    <div className="space-y-8">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600">
             <Target className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">{t('profile.analytics.totalTests')}</p>
            <p className="text-2xl font-black text-slate-900">{sessions.length}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
             <Award className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">{t('profile.analytics.averageScore')}</p>
            <p className="text-2xl font-black text-slate-900">{avgScore}%</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
             <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">{t('nav.skills')}</p>
            <p className="text-2xl font-black text-slate-900">{skillStats.length}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* Category Radar Chart */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-100 p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
             <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white">
                <LayoutDashboard className="w-4 h-4" />
             </div>
             <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest">{t('profile.analytics.categoryProficiency')}</h4>
          </div>
          
          <div className="h-[300px] w-full">
            {categoryStats.length >= 3 ? (
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="80%" data={categoryStats}>
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis 
                    dataKey="name" 
                    tick={(props: any) => {
                      const { x, y, payload } = props;
                      const label = payload.value;
                      const truncated = label.length > 12 ? label.substring(0, 10) + '...' : label;
                      return (
                        <g transform={`translate(${x},${y})`}>
                          <text y={5} textAnchor="middle" fill="#64748b" fontSize={9} fontWeight={600}>
                            {truncated}
                          </text>
                        </g>
                      );
                    }}
                  />
                  <Radar
                    name={t('testHistory.score', 'Score')}
                    dataKey="score"
                    stroke="#2563eb"
                    fill="#3b82f6"
                    fillOpacity={0.4}
                  />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                <AlertCircle className="w-8 h-8 opacity-20" />
                <p className="text-xs font-medium">{t('profile.analytics.noData')}</p>
              </div>
            )}
          </div>
        </div>

        {/* Skill Mastery Bar Chart */}
        <div className="lg:col-span-3 bg-white rounded-3xl border border-slate-100 p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
             <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
                <Target className="w-4 h-4" />
             </div>
             <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest">{t('profile.analytics.skillMastery')}</h4>
          </div>

          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={skillStats.slice(0, 8)}
                layout="vertical"
                margin={{ left: 40, right: 30 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" domain={[0, 100]} hide />
                <YAxis 
                  dataKey="name" 
                  type="category" 
                  width={90} 
                  tick={(props: any) => {
                    const { x, y, payload } = props;
                    const label = payload.value;
                    const truncated = label.length > 15 ? label.substring(0, 13) + '...' : label;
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
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                />
                <Bar name={t('testHistory.proficiency', 'Proficiency Level')} dataKey="accuracy" radius={[0, 4, 4, 0]} barSize={20}>
                  {skillStats.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={entry.accuracy > 80 ? '#10b981' : entry.accuracy > 50 ? '#3b82f6' : '#f59e0b'} 
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
