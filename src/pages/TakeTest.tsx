import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, addDoc, collection, serverTimestamp, documentId, getDocs, query, where } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { Test, Question, QuestionType } from '../types';
import { normalizeQuestion } from '../lib/utils';
import { Clock, ChevronLeft, ChevronRight, Send, AlertTriangle, CheckCircle, Lightbulb, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../contexts/AuthContext';
import QuestionRenderer from '../components/QuestionRenderer';
import { QuestionRegistry } from '../lib/questions/registry';
import { useTranslation } from 'react-i18next';

export default function TakeTest() {
  const { t } = useTranslation();
  const { setPageTitle } = useAuth();
  const { testId } = useParams<{ testId: string }>();
  const navigate = useNavigate();
  const [test, setTest] = useState<Test | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<number>(1);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [checkedAnswers, setCheckedAnswers] = useState<Record<string, boolean>>({});
  const [hintLevels, setHintLevels] = useState<Record<string, number>>({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [touchStart, setTouchStart] = useState<{x: number, y: number} | null>(null);
  const [touchEnd, setTouchEnd] = useState<{x: number, y: number} | null>(null);

  const onTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null);
    setTouchStart({ x: e.targetTouches[0].clientX, y: e.targetTouches[0].clientY });
  };

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEnd({ x: e.targetTouches[0].clientX, y: e.targetTouches[0].clientY });
  };

  const onTouchEndEvent = () => {
    if (!touchStart || !touchEnd) return;
    const distanceX = touchStart.x - touchEnd.x;
    const distanceY = touchStart.y - touchEnd.y;
    
    const isLeftSwipe = distanceX > 50 && Math.abs(distanceX) > Math.abs(distanceY) * 1.5;
    const isRightSwipe = distanceX < -50 && Math.abs(distanceX) > Math.abs(distanceY) * 1.5;

    if (isLeftSwipe && currentIndex < questions.length - 1) {
      setSlideDir(1);
      setCurrentIndex(prev => prev + 1);
    }
    if (isRightSwipe && currentIndex > 0) {
      setSlideDir(-1);
      setCurrentIndex(prev => prev - 1);
    }
  };

  useEffect(() => {
    if (!testId) return;
    const loadTest = async () => {
      try {
        const testSnap = await getDoc(doc(db, 'tests', testId));
        if (testSnap.exists()) {
          const tData = { id: testSnap.id, ...testSnap.data() } as Test;

          const guestName = sessionStorage.getItem('guestName');
          const guestCampaignId = sessionStorage.getItem('campaignId');
          
          if (!auth.currentUser || guestName || guestCampaignId) {
            if (!guestCampaignId) {
              setErrorMsg('Unauthorized. Please access via a valid campaign link.');
              return;
            }
            try {
              const cSnap = await getDoc(doc(db, 'campaigns', guestCampaignId));
              if (cSnap.exists()) {
                const cData = cSnap.data();
                const allowedTestIds = cData.testIds || (cData.testId ? [cData.testId] : []);
                if (!allowedTestIds.includes(testId)) {
                  setErrorMsg('Unauthorized assessment access.');
                  return;
                }
                const now = new Date();
                if (cData.startDate && now < new Date(cData.startDate)) {
                  setErrorMsg('This campaign has not started yet.');
                  return;
                }
                if (cData.endDate && now > new Date(cData.endDate)) {
                  setErrorMsg('This campaign has ended.');
                  return;
                }
              } else {
                 setErrorMsg('Campaign not found.');
                 return;
              }
            } catch (err) {
               console.error(err);
               setErrorMsg('Failed to verify campaign access. Check your permissions.');
               return;
            }
          }

          // Validate dates
          const now = new Date();
          const isTooEarly = tData.startDate && now < new Date(tData.startDate);
          const isTooLate = tData.endDate && now > new Date(tData.endDate);

          if (isTooEarly || isTooLate) {
            setErrorMsg(isTooEarly ? 'This assessment has not started yet.' : 'This assessment has ended.');
            return;
          }

          setTest(tData);
          setPageTitle(tData.title);
          setTimeLeft(tData.durationMinutes * 60);

          if (tData.questionIds.length > 0) {
            const qSnaps = await Promise.all(
              tData.questionIds.map((qId: string) => getDoc(doc(db, 'questions', qId)))
            );
            const qData = qSnaps.filter(snap => snap.exists()).map(snap => 
              normalizeQuestion({ id: snap.id, ...snap.data() })
            );
            
            // Randomize options if configured
            qData.forEach(q => {
              if ((q.randomizeOptions || tData.shuffleOptions) && q.options && q.options.length > 0) {
                const unpinnedIndices: number[] = [];
                const pinnedIndices = new Set<number>();
                
                q.options.forEach((opt, i) => {
                  if (opt.isPinned) {
                    pinnedIndices.add(i);
                  } else {
                    unpinnedIndices.push(i);
                  }
                });
                
                // Shuffle unpinned indices
                const shuffledUnpinnedIndices = [...unpinnedIndices];
                for (let i = shuffledUnpinnedIndices.length - 1; i > 0; i--) {
                  const j = Math.floor(Math.random() * (i + 1));
                  [shuffledUnpinnedIndices[i], shuffledUnpinnedIndices[j]] = [shuffledUnpinnedIndices[j], shuffledUnpinnedIndices[i]];
                }
                
                // Now re-compose indices array
                const indices: number[] = [];
                let unpinnedIter = 0;
                
                for (let i = 0; i < q.options.length; i++) {
                  if (pinnedIndices.has(i)) {
                    indices.push(i);
                  } else {
                    indices.push(shuffledUnpinnedIndices[unpinnedIter]);
                    unpinnedIter++;
                  }
                }

                const oldOptions = [...q.options];
                q.options = indices.map(i => oldOptions[i]);

                if (q.type === QuestionType.SINGLE_CHOICE && typeof q.correctAnswer === 'number') {
                  q.correctAnswer = indices.indexOf(q.correctAnswer);
                } else if (q.type === QuestionType.MULTIPLE_CHOICE && Array.isArray(q.correctAnswer)) {
                  q.correctAnswer = q.correctAnswer.map(oldIdx => indices.indexOf(oldIdx)).sort();
                } else if (q.type === QuestionType.MATCHING && Array.isArray(q.correctAnswer)) {
                  const oldCorrect = [...q.correctAnswer];
                  q.correctAnswer = indices.map(i => oldCorrect[i]);
                } else if (q.type === QuestionType.ORDERING && Array.isArray(q.correctAnswer)) {
                  q.correctAnswer = q.correctAnswer.map((oldIdx: number) => indices.indexOf(oldIdx));
                }
                
                (q as any)._shuffledIndices = indices;
              }
            });

            let orderedQs = tData.questionIds.map(id => qData.find(q => q.id === id)!).filter(Boolean);
            
            if (tData.shuffleQuestions) {
              for (let i = orderedQs.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [orderedQs[i], orderedQs[j]] = [orderedQs[j], orderedQs[i]];
              }
            }
            
            setQuestions(orderedQs);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    loadTest();
    return () => setPageTitle('');
  }, [testId, setPageTitle]);

  const handleSubmit = useCallback(async () => {
    if (!test || isSubmitting) return;
    setIsSubmitting(true);

    let score = 0;
    questions.forEach(q => {
      const userAnswer = answers[q.id];
      const plugin = QuestionRegistry.getPlugin(q.type);
      
      if (plugin && plugin.isAnswerCorrect) {
        if (plugin.isAnswerCorrect(q, userAnswer)) {
          score += 1;
        }
      } else {
        // Fallback for unsupported/old types
        if (userAnswer === q.correctAnswer) {
          score += 1;
        }
      }
    });

    try {
      const qOrder = questions.map(q => q.id);
      const qShuffles = questions.reduce((acc, q) => {
        if ((q as any)._shuffledIndices) {
          acc[q.id] = (q as any)._shuffledIndices;
        }
        return acc;
      }, {} as Record<string, number[]>);

      const payload: any = {
        testId: test.id,
        testTitle: test.title,
        score,
        totalQuestions: questions.length,
        answers,
        questionOrder: qOrder,
        optionShuffles: qShuffles,
        completedAt: serverTimestamp(),
      };
      
      if (auth.currentUser?.uid) {
        payload.userId = auth.currentUser.uid;
      }

      const guestName = sessionStorage.getItem('guestName');
      const guestEmail = sessionStorage.getItem('guestEmail');
      const campaignId = sessionStorage.getItem('campaignId');

      if (guestName) payload.guestName = guestName;
      if (guestEmail) payload.guestEmail = guestEmail;
      if (campaignId) payload.campaignId = campaignId;

      await addDoc(collection(db, 'testSessions'), payload);
      
      if (guestName || guestEmail) {
        // Clear session storage except maybe a token of success
        sessionStorage.removeItem('guestName');
        sessionStorage.removeItem('guestEmail');
        sessionStorage.removeItem('campaignId');
        
        navigate('/thank-you');
      } else {
        navigate('/history');
      }
    } catch (err) {
      console.error(err);
      setIsSubmitting(false);
    }
  }, [test, questions, answers, navigate, isSubmitting]);

  useEffect(() => {
    if (!loading && questions.length > 0 && !isSubmitting) {
      const handleBeforeUnload = (e: BeforeUnloadEvent) => {
        e.preventDefault();
        e.returnValue = '';
      };
      
      window.addEventListener('beforeunload', handleBeforeUnload);
      document.body.style.overscrollBehaviorY = 'none';

      return () => {
        window.removeEventListener('beforeunload', handleBeforeUnload);
        document.body.style.overscrollBehaviorY = '';
      };
    }
  }, [loading, questions.length, isSubmitting]);

  useEffect(() => {
    if (timeLeft <= 0 && !loading && test) {
      handleSubmit();
      return;
    }
    const timer = setInterval(() => {
      setTimeLeft(prev => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft, loading, test, handleSubmit]);

  if (errorMsg) return (
    <div className="flex flex-col items-center justify-center p-12 bg-white rounded-2xl shadow-sm border border-red-100 max-w-lg mx-auto mt-12">
      <AlertTriangle className="w-12 h-12 text-red-500 mb-4" />
      <h2 className="text-xl font-bold text-slate-900 mb-2">{t('takeTest.denied', 'Access Denied')}</h2>
      <p className="text-slate-600 text-center mb-6">{errorMsg}</p>
      <button onClick={() => navigate('/')} className="px-6 py-2 bg-slate-900 text-white rounded-lg font-medium hover:bg-slate-800 transition-colors">
        {t('takeTest.returnHome', 'Return Home')}
      </button>
    </div>
  );

  if (loading) return (
    <div className="flex flex-col items-center justify-center p-12">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-600 mb-4"></div>
      <p className="text-slate-500 animate-pulse">{t('takeTest.preparing', 'Preparing your assessment...')}</p>
    </div>
  );

  if (!test) return <div>{t('takeTest.testNotFound', 'Test not found')}</div>;

  const currentQ = questions[currentIndex];
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const progress = ((Object.keys(answers).length / questions.length) * 100).toFixed(0);

  return (
    <div className="max-w-5xl mx-auto space-y-3 sm:space-y-4 pb-20 sm:pb-32 pt-1 sm:pt-4 mx-auto px-1 sm:px-0">
      {/* Floating Stats Bar */}
      <div className="bg-white/80 backdrop-blur-md sm:rounded-2xl shadow-[0_4px_20px_rgba(0,0,0,0.04)] border-y sm:border border-slate-200/60 sticky top-0 sm:top-4 z-[90] transition-all overflow-hidden">
        <div className="px-4 py-1.5 sm:px-6 sm:py-2 flex flex-col gap-0.5 sm:gap-1">
          {/* Stats & Progress */}
          <div className="flex items-center justify-between gap-4 sm:gap-8 transition-all">
            <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
              <div className={`p-1 sm:p-1.5 rounded-lg flex shrink-0 ${timeLeft < 60 ? 'bg-red-50' : 'bg-slate-900'}`}>
                 <Clock className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${timeLeft < 60 ? 'text-red-500 animate-pulse' : 'text-white'}`}/>
              </div>
              <div className="min-w-0 flex flex-col justify-center">
                <p className={`text-[18px] sm:text-[24px] font-black font-mono leading-none tracking-tight ${timeLeft < 60 ? 'text-red-500' : 'text-slate-800'}`}>
                  {formatTime(timeLeft)}
                </p>
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-center max-w-[120px] sm:max-w-none">
               <div className="flex items-center justify-between text-[9px] font-bold mb-1 uppercase tracking-widest text-slate-400">
                 <span className="hidden sm:inline">{t('takeTest.progress', 'Progress')}</span>
                 <span className="text-blue-600 font-black ml-auto">{progress}%</span>
               </div>
               <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                 <motion.div 
                   initial={{ width: 0 }}
                   animate={{ width: `${progress}%` }}
                   className="bg-blue-600 h-full rounded-full shadow-[0_0_8px_rgba(37,99,235,0.3)]"
                 />
               </div>
            </div>

            <button
              onClick={() => setShowConfirm(true)}
              className="px-3 sm:px-6 bg-slate-900 text-white rounded-xl text-[11px] sm:text-xs font-black shadow-lg shadow-slate-900/10 hover:bg-black transition-all flex items-center justify-center gap-2 shrink-0 h-10 sm:h-11"
            >
              <Send className="w-3 h-3 sm:w-3.5 sm:h-3.5"/>
              <span className="hidden sm:inline">{t('takeTest.submit', 'SUBMIT')}</span>
              <span className="sm:hidden">{t('takeTest.submit', 'SUBMIT')}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-6 items-start">
        {/* Main Question Area */}
        <div className="lg:col-span-3 order-1 space-y-4">
          <div 
            className="bg-white mx-0 sm:rounded-2xl shadow-[0_2px_12px_rgba(0,0,0,0.03)] border-y sm:border border-slate-200/80 flex flex-col relative overflow-hidden sm:min-h-[500px]"
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEndEvent}
          >
            <AnimatePresence mode="wait" custom={slideDir}>
              <motion.div
                key={currentIndex}
                custom={slideDir}
                variants={{
                  initial: (direction: number) => ({ opacity: 0, x: direction === 1 ? 20 : -20 }),
                  animate: { opacity: 1, x: 0 },
                  exit: (direction: number) => ({ opacity: 0, x: direction === 1 ? -20 : 20 }),
                }}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={{ duration: 0.2 }}
                className="flex flex-col"
              >
                {/* Question Header */}
                <div className="px-4 py-3 sm:px-6 sm:py-4 border-b border-slate-50 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3">
                  <span className="px-3 py-1 bg-blue-100/50 text-blue-700 rounded-lg text-[10px] sm:text-xs font-black uppercase tracking-widest">
                    {t('takeTest.questionStatus', 'Question {{current}} of {{total}}', { current: currentIndex + 1, total: questions.length })}
                  </span>
                  <span className="px-3 py-1 bg-purple-100/80 text-purple-700 rounded-lg text-[10px] sm:text-xs font-bold uppercase tracking-widest">
                    {currentQ.type.replace('_', ' ')}
                  </span>
                </div>

                {/* Question Body */}
                <div className="p-2 sm:p-8 flex-1">
                  <QuestionRenderer
                    question={currentQ}
                    selectedAnswer={answers[currentQ.id]}
                    onAnswerChange={(ans) => setAnswers(prev => ({ ...prev, [currentQ.id]: ans }))}
                    disabled={checkedAnswers[currentQ.id]}
                    showFeedback={checkedAnswers[currentQ.id]}
                  />

                  {/* HINTS rendering logic */}
                  {test.allowHints && currentQ.hints && currentQ.hints.length > 0 && (hintLevels[currentQ.id] || 0) > 0 && (
                     <div className="mt-8 space-y-3">
                       {currentQ.hints.slice(0, hintLevels[currentQ.id] || 0).map((hint, hIdx) => (
                          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} key={hIdx} className="bg-amber-50 text-amber-900 p-4 rounded-xl border border-amber-200 shadow-sm flex gap-3 text-[13px] sm:text-sm">
                             <Lightbulb className="w-5 h-5 text-amber-500 shrink-0"/>
                             <div><span className="font-bold opacity-80 uppercase tracking-wider text-xs block mb-1">{t('takeTest.hint', 'Hint')} {hIdx + 1}</span> {hint}</div>
                          </motion.div>
                       ))}
                     </div>
                  )}

                  {/* EXPLANATION rendering logic in practice mode */}
                  {test.showExplanation && checkedAnswers[currentQ.id] && currentQ.explanation && (
                     <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-8 bg-blue-50/50 border border-blue-100 p-5 rounded-xl text-blue-900">
                        <div className="flex items-center gap-2 font-black tracking-tight mb-2">
                           <Info className="w-5 h-5 text-blue-500" /> {t('takeTest.explanation', 'EXPLANATION')}
                        </div>
                        <div className="text-[13px] sm:text-sm leading-relaxed opacity-90">{currentQ.explanation}</div>
                     </motion.div>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Question Footer - Fixed on Mobile/Tablet, Relative on Desktop */}
          <div className="fixed lg:relative bottom-0 left-0 right-0 lg:bottom-auto z-[120] lg:z-10 bg-white/95 lg:bg-white backdrop-blur-md lg:backdrop-blur-none px-4 py-3 sm:px-6 sm:py-4 border-t lg:border border-slate-200/60 sm:rounded-2xl lg:mt-6 flex items-center justify-between gap-3 shadow-[0_-10px_40px_rgba(0,0,0,0.08)] lg:shadow-none min-h-[72px] lg:min-h-0 pb-[calc(12px+env(safe-area-inset-bottom))] lg:pb-4">
            <button
               disabled={currentIndex === 0}
               onClick={() => { setSlideDir(-1); setCurrentIndex(prev => prev - 1) }}
               className="flex-none flex items-center justify-center w-11 h-11 lg:w-auto lg:h-11 lg:px-5 bg-white border border-slate-200 rounded-xl text-slate-600 font-bold hover:bg-slate-50 transition-all disabled:opacity-30 shadow-sm"
               title="Previous"
            >
              <ChevronLeft className="w-6 h-6 lg:w-4 lg:h-4"/>
              <span className="hidden lg:inline ml-2 text-[11px] lg:text-xs">{t('takeTest.back', 'BACK')}</span>
            </button>

            <div className="flex-1 flex justify-center items-center gap-2 min-w-0">
              {test.allowHints && currentQ.hints && (hintLevels[currentQ.id] || 0) < currentQ.hints.length && !checkedAnswers[currentQ.id] && (
                <button 
                  onClick={() => setHintLevels(prev => ({ ...prev, [currentQ.id]: (prev[currentQ.id] || 0) + 1 }))} 
                  className="flex-1 lg:flex-none lg:min-w-[124px] h-11 px-3 lg:px-5 bg-amber-50 border border-amber-200 text-amber-700 rounded-xl text-[11px] lg:text-[12px] font-black uppercase tracking-wider hover:bg-amber-100 transition-all flex items-center justify-center gap-2 shadow-sm min-w-0"
                >
                  <Lightbulb className="w-4 h-4 shrink-0"/>
                  <span className="truncate">{t('takeTest.hint', 'Hint')} {(hintLevels[currentQ.id] || 0) + 1}</span>
                </button>
              )}

              {test.testMode === 'practice' && !checkedAnswers[currentQ.id] && (
                <button
                  disabled={answers[currentQ.id] === undefined}
                  onClick={() => setCheckedAnswers(prev => ({ ...prev, [currentQ.id]: true }))}
                  className="flex-1 lg:flex-none lg:min-w-[160px] h-11 px-4 bg-blue-600 text-white font-bold rounded-xl shadow-lg shadow-blue-600/20 hover:bg-blue-700 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 transition-all flex items-center justify-center gap-2 text-[11px] lg:text-[12px] whitespace-nowrap min-w-0"
                >
                  <CheckCircle className="w-5 h-5 shrink-0"/> 
                  <span className="font-black uppercase tracking-wider">{t('takeTest.check', 'CHECK')}</span>
                </button>
              )}
            </div>

            <button
              disabled={currentIndex === questions.length - 1}
              onClick={() => { setSlideDir(1); setCurrentIndex(prev => prev + 1) }}
              className="flex-none flex items-center justify-center w-11 h-11 lg:w-auto lg:h-11 lg:px-5 bg-white border border-slate-200 rounded-xl text-slate-600 font-bold hover:bg-slate-50 transition-all disabled:opacity-30 shadow-sm"
              title="Next"
            >
              <span className="hidden lg:inline mr-2 text-[11px] lg:text-xs text-blue-600">{t('takeTest.next', 'NEXT')}</span>
              <ChevronRight className="w-6 h-6 lg:w-4 lg:h-4 text-blue-600"/>
            </button>
          </div>
        </div>

        {/* Sidebar / Navigator */}
        <div className="space-y-4 lg:col-span-1 lg:sticky lg:top-24 order-2">
          <div className="bg-white mx-0 sm:rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border-y sm:border border-slate-200/60 px-4 py-5 sm:p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest leading-none">{t('takeTest.navigator', 'Question Navigator')}</h3>
              <div className="flex items-center gap-2">
                 <div className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full bg-blue-600"></div>
                    <span className="text-[10px] text-slate-400 font-bold">{t('takeTest.current', 'Current')}</span>
                 </div>
                 <div className="flex items-center gap-1 ml-2">
                    <div className="w-2 h-2 rounded-full bg-blue-100"></div>
                    <span className="text-[10px] text-slate-400 font-bold">{t('takeTest.done', 'Done')}</span>
                 </div>
              </div>
            </div>
            
            <div className="grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-2.5">
              {questions.map((q, i) => {
                 const isCurrent = i === currentIndex;
                 const isAnswered = answers[q.id] !== undefined;
                 return (
                  <button
                    key={q.id}
                    onClick={() => { setSlideDir(i > currentIndex ? 1 : -1); setCurrentIndex(i) }}
                    className={`
                      aspect-square rounded-xl flex items-center justify-center text-[12px] sm:text-[14px] font-bold transition-all border
                      ${isCurrent 
                        ? 'bg-blue-600 border-blue-600 text-white shadow-[0_4px_12px_rgba(37,99,235,0.25)] scale-105 z-10' 
                        : isAnswered
                          ? 'bg-blue-50 border-blue-100 text-blue-700 hover:bg-blue-100 hover:border-blue-200'
                          : 'bg-white border-slate-200 text-slate-400 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-600'
                      }
                    `}
                  >
                    {i + 1}
                  </button>
                )
              })}
            </div>
          </div>
          
          {/* Auto-submit warning */}
          <div className="bg-amber-50 sm:rounded-2xl px-4 py-4 sm:p-4 border-y sm:border border-amber-100 shadow-sm">
             <div className="flex items-center gap-2 text-amber-700 mb-2">
               <AlertTriangle className="w-4 h-4"/>
               <span className="text-[11px] font-black uppercase tracking-widest">{t('takeTest.autoSubmit', 'Auto-Submit')}</span>
             </div>
             <p className="text-[11px] sm:text-xs text-amber-700/80 font-medium leading-relaxed">{t('takeTest.autoSubmitDesc', 'The test will be automatically submitted when the timer reaches zero.')}</p>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showConfirm && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
             <motion.div 
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               exit={{ opacity: 0 }}
               onClick={() => setShowConfirm(false)}
               className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
             />
             <motion.div 
               initial={{ opacity: 0, scale: 0.95 }}
               animate={{ opacity: 1, scale: 1 }}
               exit={{ opacity: 0, scale: 0.95 }}
               className="relative w-full max-w-sm bg-white rounded-2xl shadow-xl p-8 text-center"
             >
                <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-6">
                   <AlertTriangle className="w-10 h-10"/>
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-2">{t('takeTest.finalSubmission', 'Final Submission')}</h3>
                <p className="text-slate-500 mb-8">{t('takeTest.finalSubmissionDesc', "Are you sure you want to submit your test? You won't be able to change your answers after this.")}</p>
                <div className="flex flex-col gap-3">
                   <button 
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                    className="w-full py-3 bg-blue-600 text-white font-bold rounded-xl shadow-lg shadow-blue-500/20 hover:bg-blue-700 transition-all flex items-center justify-center gap-2"
                   >
                     {isSubmitting ? t('takeTest.submitting', 'Submitting...') : t('takeTest.yesSubmit', 'Yes, Submit Test')}
                   </button>
                   <button 
                    onClick={() => setShowConfirm(false)}
                    className="w-full py-3 bg-slate-50 text-slate-600 font-bold rounded-xl border border-slate-200 hover:bg-slate-100 transition-all"
                   >
                     {t('common.cancel', 'Cancel')}
                   </button>
                </div>
             </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
