import React, { useMemo, useState, useEffect } from 'react';
import { FileText, ListTodo, Users, CheckCircle, Folder, LayoutDashboard as LayoutDashboardIcon, TrendingUp, BookOpen, Layers, Maximize2, Minimize2 } from 'lucide-react';
import { Question, Test, UserProfile, TestSession, QuestionCategory, QuestionLevel, QuestionSkill } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer, CartesianGrid, Legend, AreaChart, Area, PieChart, Pie, Cell, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ComposedChart, Line } from 'recharts';
import { useAuth } from '../contexts/AuthContext';

import { QuestionRegistry } from '../lib/questions/registry';

interface DashboardOverviewProps {
  questions: Question[];
  tests: Test[];
  users: UserProfile[];
  testSessions: TestSession[];
  categories: QuestionCategory[];
  levels: QuestionLevel[];
  skills: QuestionSkill[];
}

const COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#06b6d4', '#14b8a6', '#f43f5e'];

const ChartPanel = ({ id, title, subtitle, colSpan, children, fullscreenChart, setFullscreenChart }: any) => {
  const isFullscreen = fullscreenChart === id;
  const content = (
    <div className={`bg-white p-6 rounded-3xl border border-slate-100 flex flex-col ${isFullscreen ? 'w-full h-full shadow-2xl overflow-auto' : 'h-full shadow-sm hover:shadow-md transition-shadow'}`}>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h3 className="text-lg font-bold text-slate-800">{title}</h3>
          <p className="text-sm text-slate-500 font-medium">{subtitle}</p>
        </div>
        <button 
          onClick={() => setFullscreenChart(isFullscreen ? null : id)}
          className="w-10 h-10 bg-slate-50 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors focus:outline-none"
        >
          {isFullscreen ? <Minimize2 className="w-5 h-5"/> : <Maximize2 className="w-5 h-5" />}
        </button>
      </div>
      <div className="w-full flex-1 flex flex-col min-h-0">
        {children}
      </div>
    </div>
  );

  if (isFullscreen) {
    return (
      <div className={colSpan}>
        {/* Placeholder to prevent layout shift */}
        <div className="h-full min-h-[300px] bg-slate-50 border border-slate-200 border-dashed rounded-3xl"></div>
        {/* Fullscreen Overlay */}
        <div className="fixed inset-4 z-[120]">
          {content}
        </div>
        {/* Backdrop */}
        <div className="fixed inset-0 z-[110] bg-slate-900/40 backdrop-blur-sm" onClick={() => setFullscreenChart(null)}></div>
      </div>
    );
  }

  return <div className={colSpan}>{content}</div>;
};

export default function DashboardOverview({ questions, tests, users, testSessions, categories, levels, skills }: DashboardOverviewProps) {
  const { t } = useTranslation();
  const { setPageTitle } = useAuth();
  const [fullscreenChart, setFullscreenChart] = useState<string | null>(null);

  useEffect(() => {
    setPageTitle(t('common.dashboard'));
  }, [setPageTitle, t]);
  
  // 1. Basic Stats
  const totalQuestions = questions.length;
  const totalTests = tests.length;
  const totalUsers = users.length;
  
  const averageScore = useMemo(() => {
    if (testSessions.length === 0) return 0;
    const totalPercentage = testSessions.reduce((acc, curr) => {
      if (curr.totalQuestions > 0) {
        return acc + (curr.score / curr.totalQuestions) * 100;
      }
      return acc;
    }, 0);
    return Math.round(totalPercentage / testSessions.length);
  }, [testSessions]);

  // 2. Questions & Tests per Category
  const categoryStats = useMemo(() => {
    const qCounts: Record<string, number> = {};
    const tCounts: Record<string, number> = {};
    
    questions.forEach(q => {
      const catId = q.categoryId || 'uncategorized';
      qCounts[catId] = (qCounts[catId] || 0) + 1;
    });
    
    tests.forEach(t => {
      // Find all unique categories represented in this test's questions
      const testCatIds = new Set<string>();
      if (t.questionIds) {
        t.questionIds.forEach(qId => {
          const q = questions.find(question => question.id === qId);
          if (q) {
            testCatIds.add(q.categoryId || 'uncategorized');
          }
        });
      }
      if (testCatIds.size === 0) testCatIds.add('uncategorized');
      
      testCatIds.forEach(catId => {
         tCounts[catId] = (tCounts[catId] || 0) + 1;
      });
    });

    return Object.entries(qCounts).map(([id, qCount]) => {
      const cat = categories.find(c => c.id === id);
      return { 
        name: cat ? cat.name : id === 'uncategorized' ? 'Uncategorized' : 'Unknown', 
        questions: qCount,
        tests: tCounts[id] || 0
      };
    }).sort((a, b) => b.questions - a.questions);
  }, [questions, tests, categories]);

  // 3. Questions per Level
  const levelStats = useMemo(() => {
    const counts: Record<string, number> = {};
    questions.forEach(q => {
      const levelId = q.levelId || 'unassigned';
      counts[levelId] = (counts[levelId] || 0) + 1;
    });
    return Object.entries(counts).map(([id, count]) => {
      const lvl = levels.find(l => l.id === id || (l.value && l.value === id));
      return { id, name: lvl ? lvl.name : 'Unassigned', value: count };
    });
  }, [questions, levels]);

  // 4. Performance & Spectrum by Skill (Mastery & Distribution)
  const skillAnalysis = useMemo(() => {
    const skillStats: Record<string, { 
      correct: number, 
      total: number, 
      sessions: { accuracy: number }[] 
    }> = {};

    testSessions.forEach(session => {
      if (!session.answers) return;
      
      const sessionSkillResults: Record<string, { correct: number, total: number }> = {};
      
      Object.entries(session.answers).forEach(([qId, answer]) => {
        const question = questions.find(q => q.id === qId);
        if (!question) return;

        const plugin = QuestionRegistry.getPlugin(question.type);
        const isCorrect = plugin?.isAnswerCorrect ? plugin.isAnswerCorrect(question, answer) : false;
        
        const questionSkills = question.skills || [];
        questionSkills.forEach(skillId => {
          if (!sessionSkillResults[skillId]) sessionSkillResults[skillId] = { correct: 0, total: 0 };
          sessionSkillResults[skillId].total += 1;
          if (isCorrect) sessionSkillResults[skillId].correct += 1;
        });
      });

      // Record session performance per skill for distribution
      Object.entries(sessionSkillResults).forEach(([skillId, data]) => {
        if (!skillStats[skillId]) skillStats[skillId] = { correct: 0, total: 0, sessions: [] };
        skillStats[skillId].total += data.total;
        skillStats[skillId].correct += data.correct;
        skillStats[skillId].sessions.push({ accuracy: (data.correct / data.total) * 100 });
      });
    });

    return Object.entries(skillStats)
      .map(([id, data]) => {
        const skill = skills.find(s => s.id === id);
        const avgAccuracy = data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0;
        
        // Distribution buckets (5 levels)
        const level1 = data.sessions.filter(s => s.accuracy < 20).length;
        const level2 = data.sessions.filter(s => s.accuracy >= 20 && s.accuracy < 40).length;
        const level3 = data.sessions.filter(s => s.accuracy >= 40 && s.accuracy < 60).length;
        const level4 = data.sessions.filter(s => s.accuracy >= 60 && s.accuracy < 80).length;
        const level5 = data.sessions.filter(s => s.accuracy >= 80).length;

        return {
          name: skill ? skill.name : 'Unknown',
          accuracy: avgAccuracy,
          totalSessions: data.sessions.length,
          level1,
          level2,
          level3,
          level4,
          level5
        };
      })
      .sort((a, b) => b.totalSessions - a.totalSessions);
  }, [testSessions, questions, skills]);

  // 5. Questions per Skill (Radar Chart)
  const skillStats = useMemo(() => {
    const counts: Record<string, number> = {};
    questions.forEach(q => {
      if (q.skills && q.skills.length > 0) {
        q.skills.forEach(s => {
           counts[s] = (counts[s] || 0) + 1;
        });
      } else {
        counts['none'] = (counts['none'] || 0) + 1;
      }
    });

    const mapped = Object.entries(counts).map(([id, count]) => {
      if (id === 'none') return { name: 'No Skill', count };
      const s = skills.find(sk => sk.id === id);
      return { name: s ? s.name : 'Unknown', count };
    }).sort((a, b) => b.count - a.count).slice(0, 6);

    // Filter out "No Skill" if we only want real skills
    return mapped.filter(s => s.name !== 'No Skill');
  }, [questions, skills]);

  // 6. Performance by Category (Results correlation)
  const performanceByCategory = useMemo(() => {

    const catStats: Record<string, { totalScore: number, totalMax: number, count: number }> = {};
    
    testSessions.forEach(session => {
      const test = tests.find(t => t.id === session.testId);
      if (test) {
        const testCatIds = new Set<string>();
        if (test.questionIds) {
          test.questionIds.forEach(qId => {
            const q = questions.find(question => question.id === qId);
            if (q) testCatIds.add(q.categoryId || 'uncategorized');
          });
        }
        if (testCatIds.size === 0) testCatIds.add('uncategorized');

        // Apply score to all categories represented
        testCatIds.forEach(catId => {
          if (!catStats[catId]) catStats[catId] = { totalScore: 0, totalMax: 0, count: 0 };
          catStats[catId].totalScore += session.score || 0;
          catStats[catId].totalMax += session.totalQuestions || 0;
          catStats[catId].count += 1;
        });
      }
    });

    return Object.entries(catStats).map(([id, stats]) => {
      const cat = categories.find(c => c.id === id);
      const avgPercentage = stats.totalMax > 0 ? Math.round((stats.totalScore / stats.totalMax) * 100) : 0;
      return { 
        name: cat ? cat.name : id === 'uncategorized' ? 'Uncategorized' : 'Unknown', 
        avgScore: avgPercentage,
        sessions: stats.count
      };
    }).sort((a, b) => b.avgScore - a.avgScore);
  }, [testSessions, tests, categories, questions]);

  // 7. Activity Trends (Last 14 days)
  const activityTrend = useMemo(() => {
    const dates = Array.from({length: 14}).map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (13 - i));
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    });

    const dataMap: Record<string, { date: string, sessions: number, avgScore: number, totalScore: number }> = {};
    dates.forEach(d => {
      dataMap[d] = { date: d, sessions: 0, avgScore: 0, totalScore: 0 };
    });

    testSessions.forEach(s => {
      if (!s.completedAt) return;
      const dateDate = s.completedAt?.toDate ? s.completedAt.toDate() : new Date(s.completedAt);
      if (isNaN(dateDate.getTime())) return;
      
      const dateStr = dateDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      if (dataMap[dateStr]) {
        dataMap[dateStr].sessions += 1;
        if (s.totalQuestions > 0) {
           dataMap[dateStr].totalScore += (s.score / s.totalQuestions) * 100;
        }
      }
    });

    return dates.map(d => {
      return {
        date: d,
        sessions: dataMap[d].sessions,
        avgScore: dataMap[d].sessions > 0 ? Math.round(dataMap[d].totalScore / dataMap[d].sessions) : 0,
      };
    });
  }, [testSessions]);

  // 8. Completion Rate
  const completionStats = useMemo(() => {
    let completed = 0;
    let active = 0;
    let abandoned = 0;
    testSessions.forEach(s => {
      const status = (s as any).status || 'completed';
      if (status === 'completed') completed++;
      else if (status === 'active') active++;
      else abandoned++;
    });
    return [
      { name: t('dashboard.completed'), value: completed, color: '#10b981' }, 
      { name: t('dashboard.inProgress'), value: active, color: '#3b82f6' },
      { name: t('dashboard.abandoned'), value: abandoned, color: '#f43f5e' },
    ];
  }, [testSessions, t]);

  // 9. Score Distribution (Histogram)
  const scoreHistogram = useMemo(() => {
    const buckets = [
      { name: '0-20%', range: '0-20', count: 0 },
      { name: '21-40%', range: '21-40', count: 0 },
      { name: '41-60%', range: '41-60', count: 0 },
      { name: '61-80%', range: '61-80', count: 0 },
      { name: '81-100%', range: '81-100', count: 0 },
    ];
    testSessions.forEach(s => {
      if (s.totalQuestions > 0) {
        const percentage = (s.score / s.totalQuestions) * 100;
        if (percentage <= 20) buckets[0].count++;
        else if (percentage <= 40) buckets[1].count++;
        else if (percentage <= 60) buckets[2].count++;
        else if (percentage <= 80) buckets[3].count++;
        else buckets[4].count++;
      }
    });
    return buckets;
  }, [testSessions]);

  // 10. Performance by Difficulty Level
  const performanceByLevel = useMemo(() => {
    const lvlStats: Record<string, { totalScore: number, totalMax: number, count: number }> = {};
    
    testSessions.forEach(session => {
      const test = tests.find(t => t.id === session.testId);
      if (test && test.questionIds) {
        test.questionIds.forEach(qId => {
          const q = questions.find(question => question.id === qId);
          if (q && q.levelId) {
            const plugin = QuestionRegistry.getPlugin(q.type);
            const isCorrect = plugin?.isAnswerCorrect ? plugin.isAnswerCorrect(q, session.answers?.[qId]) : false;
             
            if (!lvlStats[q.levelId]) lvlStats[q.levelId] = { totalScore: 0, totalMax: 0, count: 0 };
            lvlStats[q.levelId].totalMax += 1;
            if (isCorrect) lvlStats[q.levelId].totalScore += 1;
            lvlStats[q.levelId].count += 1;
          }
        });
      }
    });

    return Object.entries(lvlStats).map(([id, stats]) => {
      const lvl = levels.find(l => l.id === id || l.value === id);
      const avgPercentage = stats.totalMax > 0 ? Math.round((stats.totalScore / stats.totalMax) * 100) : 0;
      return { 
        name: lvl ? lvl.name : id, 
        avgScore: avgPercentage,
        questionsAnswered: stats.count
      };
    }).sort((a, b) => b.avgScore - a.avgScore);
  }, [testSessions, tests, questions, levels]);

  // 11. User Roles Distribution
  const roleStats = useMemo(() => {
    const counts = { admin: 0, user: 0, undefined: 0 };
    users.forEach(u => {
      if (u.role === 'admin') counts.admin++;
      else if (u.role === 'user' || u.role === 'candidate') counts.user++;
      else counts.undefined++;
    });
    return [
      { name: t('dashboard.roleAdmin'), value: counts.admin, color: '#f59e0b' },
      { name: t('dashboard.roleCandidate'), value: counts.user, color: '#3b82f6' },
      { name: t('dashboard.roleOther'), value: counts.undefined, color: '#94a3b8' }
    ].filter(r => r.value > 0);
  }, [users, t]);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Top Value Cards (System KPIs) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 xl:gap-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white p-5 xl:p-6 rounded-2xl border border-slate-100 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] flex items-center justify-between">
          <div>
            <p className="text-[10px] xl:text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">{t('dashboard.totalUsers')}</p>
            <h3 className="text-2xl xl:text-3xl font-black text-slate-800">{totalUsers}</h3>
          </div>
          <div className="w-10 h-10 xl:w-12 xl:h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
            <Users className="w-5 h-5 xl:w-6 xl:h-6" />
          </div>
        </motion.div>
        
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-white p-5 xl:p-6 rounded-2xl border border-slate-100 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] flex items-center justify-between">
          <div>
            <p className="text-[10px] xl:text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">{t('dashboard.questions')}</p>
            <h3 className="text-2xl xl:text-3xl font-black text-slate-800">{totalQuestions}</h3>
          </div>
          <div className="w-10 h-10 xl:w-12 xl:h-12 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center">
            <FileText className="w-5 h-5 xl:w-6 xl:h-6" />
          </div>
        </motion.div>
        
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="bg-white p-5 xl:p-6 rounded-2xl border border-slate-100 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] flex items-center justify-between">
          <div>
            <p className="text-[10px] xl:text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">{t('dashboard.activeTests')}</p>
            <h3 className="text-2xl xl:text-3xl font-black text-slate-800">{totalTests}</h3>
          </div>
          <div className="w-10 h-10 xl:w-12 xl:h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
            <ListTodo className="w-5 h-5 xl:w-6 xl:h-6" />
          </div>
        </motion.div>
        
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="bg-white p-5 xl:p-6 rounded-2xl border border-slate-100 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <p className="text-[10px] xl:text-xs font-bold text-slate-400 uppercase tracking-widest">{t('dashboard.avgScore')}</p>
              <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 rounded-md font-medium">{t('dashboard.totalSessions', { count: testSessions.length })}</span>
            </div>
            <h3 className="text-2xl xl:text-3xl font-black text-slate-800">{averageScore}%</h3>
          </div>
          <div className="w-10 h-10 xl:w-12 xl:h-12 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center">
            <CheckCircle className="w-5 h-5 xl:w-6 xl:h-6" />
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 xl:gap-8">
        
        {/* User Roles Distribution */}
        <ChartPanel
          id="roles"
          title={t('dashboard.userPopulation')}
          subtitle={t('dashboard.roleDistribution')}
          colSpan="col-span-1"
          fullscreenChart={fullscreenChart}
          setFullscreenChart={setFullscreenChart}
        >
          <div className="flex flex-col items-center justify-center flex-1 w-full gap-4">
            <div className={`w-full flex-1 ${fullscreenChart === 'roles' ? 'h-full min-h-[400px]' : 'min-h-[280px]'}`}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={roleStats}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={4}
                    dataKey="value"
                    stroke="none"
                  >
                    {roleStats.map((entry, index) => (
                       <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '12px'}} itemStyle={{fontSize: '12px'}} labelStyle={{fontSize: '12px'}} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="w-full flex flex-wrap justify-center gap-3">
               {roleStats.map((stat, index) => (
                 <div key={stat.name} className="flex items-center gap-1.5 group">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: stat.color }}></div>
                    <span className="text-[11px] font-bold text-slate-600 group-hover:text-slate-900 transition-colors uppercase">{stat.name} <span className="text-slate-400">({stat.value})</span></span>
                 </div>
               ))}
            </div>
          </div>
        </ChartPanel>

        {/* Global Score Distribution */}
        <ChartPanel
          id="scoreHistogram"
          title={t('dashboard.scoreDistribution')}
          subtitle={t('dashboard.scoreDistributionSub')}
          colSpan="col-span-1 lg:col-span-2"
          fullscreenChart={fullscreenChart}
          setFullscreenChart={setFullscreenChart}
        >
          <div className={`w-full flex-1 overflow-x-auto overflow-y-hidden ${fullscreenChart === 'scoreHistogram' ? 'min-h-[400px]' : 'min-h-[300px]'}`}>
            <div style={{ minWidth: '100%', height: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={scoreHistogram} margin={{ top: 20, right: 20, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <RechartsTooltip cursor={{fill: '#f8fafc'}} contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)', fontSize: '12px'}} itemStyle={{fontSize: '12px'}} labelStyle={{fontSize: '12px'}} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Bar dataKey="count" name="Sessions" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </ChartPanel>

        {/* Performance by Difficulty Level */}
        <ChartPanel
          id="difficultyValidation"
          title={t('dashboard.difficultyValidation')}
          subtitle={t('dashboard.difficultyValidationSub')}
          colSpan="col-span-1 lg:col-span-3"
          fullscreenChart={fullscreenChart}
          setFullscreenChart={setFullscreenChart}
        >
          <div className={`w-full flex-1 overflow-x-auto overflow-y-hidden ${fullscreenChart === 'difficultyValidation' ? 'min-h-[400px]' : 'min-h-[300px]'}`}>
            <div style={{ minWidth: `max(100%, ${performanceByLevel.length * 80}px)`, height: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={performanceByLevel} margin={{ top: 20, right: 20, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} domain={[0, 100]} />
                  <RechartsTooltip cursor={{fill: '#f8fafc'}} contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)', fontSize: '12px'}} itemStyle={{fontSize: '12px'}} labelStyle={{fontSize: '12px'}} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Bar dataKey="avgScore" name="Avg Score (%)" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </ChartPanel>

        {/* Weekly Activity Trends */}
        <ChartPanel
          id="activity"
          title={t('dashboard.activityTrends')}
          subtitle={t('dashboard.activityTrendsSub')}
          colSpan="col-span-1 lg:col-span-2"
          fullscreenChart={fullscreenChart}
          setFullscreenChart={setFullscreenChart}
        >
          <div className={`w-full flex-1 overflow-x-auto overflow-y-hidden ${fullscreenChart === 'activity' ? 'min-h-[400px]' : 'min-h-[300px]'}`}>
            <div style={{ minWidth: '100%', height: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={activityTrend} margin={{ top: 20, right: 20, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis yAxisId="left" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} padding={{ bottom: 10 }} />
                  <YAxis yAxisId="right" orientation="right" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} domain={[0, 100]} padding={{ bottom: 10 }} />
                  <RechartsTooltip cursor={{fill: '#f8fafc'}} contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)', fontSize: '12px'}} itemStyle={{fontSize: '12px'}} labelStyle={{fontSize: '12px'}} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Bar yAxisId="left" dataKey="sessions" name="Sessions" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={40} />
                  <Line yAxisId="right" type="monotone" dataKey="avgScore" name="Avg Score (%)" stroke="#f43f5e" strokeWidth={3} dot={{ r: 4, strokeWidth: 2 }} activeDot={{ r: 6 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </ChartPanel>

        {/* Completion Rates */}
        <ChartPanel
          id="completion"
          title={t('dashboard.completionRate')}
          subtitle={t('dashboard.completionRateSub')}
          colSpan="col-span-1"
          fullscreenChart={fullscreenChart}
          setFullscreenChart={setFullscreenChart}
        >
          <div className="flex flex-col items-center justify-center flex-1 w-full gap-4">
            <div className={`w-full flex-1 ${fullscreenChart === 'completion' ? 'h-full min-h-[400px]' : 'min-h-[280px]'}`}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={completionStats}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={85}
                    paddingAngle={3}
                    dataKey="value"
                    stroke="none"
                  >
                    {completionStats.map((entry, index) => (
                       <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '12px'}} itemStyle={{fontSize: '12px'}} labelStyle={{fontSize: '12px'}} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="w-full flex flex-wrap justify-center gap-3">
               {completionStats.map((stat, index) => (
                 <div key={stat.name} className="flex items-center gap-1.5 group">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: stat.color }}></div>
                    <span className="text-[11px] font-bold text-slate-600 group-hover:text-slate-900 transition-colors uppercase">{stat.name} <span className="text-slate-400">({stat.value})</span></span>
                 </div>
               ))}
            </div>
          </div>
        </ChartPanel>

        {/* Category & Test Correlation */}
        <ChartPanel
          id="coverage"
          title={t('dashboard.categoryCoverage')}
          subtitle={t('dashboard.categoryCoverageSub')}
          colSpan="col-span-1 lg:col-span-2"
          fullscreenChart={fullscreenChart}
          setFullscreenChart={setFullscreenChart}
        >
          <div className={`w-full flex-1 overflow-x-auto overflow-y-hidden ${fullscreenChart === 'coverage' ? 'min-h-[400px]' : 'min-h-[300px]'}`}>
            <div style={{ minWidth: `max(100%, ${categoryStats.length * 80}px)`, height: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryStats} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <RechartsTooltip cursor={{fill: '#f8fafc'}} contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)', fontSize: '12px'}} itemStyle={{fontSize: '12px'}} labelStyle={{fontSize: '12px'}} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Bar dataKey="questions" name="Questions" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={40} />
                  <Bar dataKey="tests" name="Tests" fill="#8b5cf6" radius={[4, 4, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </ChartPanel>

        {/* Difficulty Distribution (Pie Chart) */}
        <ChartPanel
          id="difficulty"
          title={t('dashboard.difficultyCurve')}
          subtitle={t('dashboard.difficultyCurveSub')}
          colSpan="col-span-1"
          fullscreenChart={fullscreenChart}
          setFullscreenChart={setFullscreenChart}
        >
          <div className="flex flex-col items-center justify-center flex-1 w-full gap-4">
            <div className={`w-full flex-1 ${fullscreenChart === 'difficulty' ? 'h-full min-h-[400px]' : 'min-h-[280px]'}`}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={levelStats}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={4}
                    dataKey="value"
                    stroke="none"
                  >
                    {levelStats.map((entry, index) => (
                       <Cell key={`cell-${index}`} fill={COLORS[(index + 3) % COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '12px'}} itemStyle={{fontSize: '12px'}} labelStyle={{fontSize: '12px'}} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="w-full flex flex-wrap justify-center gap-3">
               {levelStats.map((lvl, index) => (
                 <div key={lvl.id || String(index)} className="flex items-center gap-1.5 group">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[(index + 3) % COLORS.length] }}></div>
                    <span className="text-[11px] font-bold text-slate-600 group-hover:text-slate-900 transition-colors uppercase">{lvl.name} <span className="text-slate-400">({lvl.value})</span></span>
                 </div>
               ))}
            </div>
          </div>
        </ChartPanel>

        {/* Avg Score by Category (Result correlation) */}
        <ChartPanel
          id="performance"
          title={t('dashboard.categoryPerformance')}
          subtitle={t('dashboard.categoryPerformanceSub')}
          colSpan="col-span-1 lg:col-span-2"
          fullscreenChart={fullscreenChart}
          setFullscreenChart={setFullscreenChart}
        >
          <div className={`w-full flex-1 overflow-x-auto overflow-y-hidden ${fullscreenChart === 'performance' ? 'min-h-[400px]' : 'min-h-[300px]'}`}>
            <div style={{ minWidth: `max(100%, ${performanceByCategory.length * 80}px)`, height: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={performanceByCategory} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} domain={[0, 100]} />
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <RechartsTooltip contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)', fontSize: '12px'}} itemStyle={{fontSize: '12px'}} labelStyle={{fontSize: '12px'}} />
                  <Area type="monotone" dataKey="avgScore" name="Avg Score (%)" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#scoreGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </ChartPanel>

        {/* Skills Radar */}
        <ChartPanel
          id="skills"
          title={t('dashboard.skillRepresentation')}
          subtitle={t('dashboard.skillRepresentationSub')}
          colSpan="col-span-1"
          fullscreenChart={fullscreenChart}
          setFullscreenChart={setFullscreenChart}
        >
          <div className={`w-full flex-1 flex items-center justify-center ${fullscreenChart === 'skills' ? 'min-h-[400px]' : 'min-h-[300px]'}`}>
            {skillStats.length > 2 ? (
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="65%" data={skillStats}>
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis dataKey="name" tickFormatter={(val) => val && val.length > 18 ? val.substring(0, 18) + '...' : val} tick={{ fill: '#64748b', fontSize: 11, fontWeight: 500 }} />
                  <PolarRadiusAxis angle={30} domain={[0, 'auto']} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Radar name="Questions" dataKey="count" stroke="#f43f5e" strokeWidth={2} fill="#f43f5e" fillOpacity={0.3} />
                  <RechartsTooltip contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '12px'}} itemStyle={{fontSize: '12px'}} labelStyle={{fontSize: '12px'}} />
                </RadarChart>
              </ResponsiveContainer>
            ) : (
               <div className="text-slate-400 text-sm flex flex-col items-center justify-center h-full">
                 <BookOpen className="w-8 h-8 mb-2 opacity-50" />
                 {t('dashboard.noSkillData')}
               </div>
            )}
          </div>
        </ChartPanel>

        {/* Skill Score Spectrum (Distribution per Skill) */}
        <ChartPanel
          id="spectrum"
          title={t('dashboard.skillMastery')}
          subtitle={t('dashboard.skillMasterySub')}
          colSpan="col-span-1 lg:col-span-3"
          fullscreenChart={fullscreenChart}
          setFullscreenChart={setFullscreenChart}
        >
          <div className={`w-full flex-1 overflow-y-auto overflow-x-hidden pr-2 ${fullscreenChart === 'spectrum' ? 'min-h-[400px]' : 'min-h-[320px]'}`}>
            <div style={{ height: fullscreenChart === 'spectrum' ? '100%' : `${Math.max(320, skillAnalysis.length * 48)}px`, minHeight: `${Math.max(320, skillAnalysis.length * 48)}px` }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={skillAnalysis} layout="vertical" stackOffset="expand" margin={{ top: 5, right: 0, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                  <XAxis type="number" hide domain={[0, 1]} padding={{ left: 0, right: 0 }} />
                  <YAxis dataKey="name" type="category" width={90} tickFormatter={(val) => val && val.length > 15 ? val.substring(0, 15) + '...' : val} stroke="#94a3b8" fontSize={11} tick={{fill: '#475569', fontWeight: 500}} axisLine={false} tickLine={false} />
                  <RechartsTooltip 
                    cursor={{fill: '#f8fafc'}} 
                    contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '12px'}}
                    itemStyle={{fontSize: '12px'}}
                    labelStyle={{fontSize: '12px'}}
                    formatter={(value: any, name: any, props: any) => {
                      // Get total from payload to calculate percentage if needed
                      const totalCount = props.payload.level1 + props.payload.level2 + props.payload.level3 + props.payload.level4 + props.payload.level5;
                      const percent = totalCount > 0 ? ((value as number) / totalCount * 100).toFixed(1) + '%' : '0%';
                      const displayVal = `${value} (${percent})`;
                      if (name === 'level1') return [displayVal, t('dashboard.novice')];
                      if (name === 'level2') return [displayVal, t('dashboard.beginner')];
                      if (name === 'level3') return [displayVal, t('dashboard.intermediate')];
                      if (name === 'level4') return [displayVal, t('dashboard.advanced')];
                      if (name === 'level5') return [displayVal, t('dashboard.expert')];
                      return [displayVal, name];
                    }}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                  <Bar dataKey="level1" name="Novice" stackId="a" fill="#ef4444" radius={[0, 0, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="level2" name="Beginner" stackId="a" fill="#f97316" radius={[0, 0, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="level3" name="Intermediate" stackId="a" fill="#f59e0b" radius={[0, 0, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="level4" name="Advanced" stackId="a" fill="#8b5cf6" radius={[0, 0, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="level5" name="Expert" stackId="a" fill="#10b981" radius={[0, 4, 4, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </ChartPanel>
        
      </div>
    </div>
  );
}
