const fs = require('fs');
let content = fs.readFileSync('src/components/admin/SmartBuilderModal.tsx', 'utf-8');

// 1. Add state
const stateSearch = "const [isAutoProgress, setIsAutoProgress] = useState(false);";
const stateReplace = `const [isAutoProgress, setIsAutoProgress] = useState(false);
  const [autoFlowOutput, setAutoFlowOutput] = useState<{
    isOpen: boolean;
    status: 'none' | 'confirm' | 'running' | 'done';
    logs: string[];
  }>({ isOpen: false, status: 'none', logs: [] });

  const addLog = (msg: string) => {
    setAutoFlowOutput(prev => ({ ...prev, logs: [...prev.logs, msg] }));
  };`;
content = content.replace(stateSearch, stateReplace);

// 2. Modify analyzeSkills
const analyzeSearch = `  const analyzeSkills = async (auto = false) => {
    const selectedCats = extractedCategories.filter(c => c.selected);
    if (selectedCats.length === 0) { toast.error('Vui lòng chọn ít nhất 1 Category.'); return; }
    
    if (auto) setIsAutoProgress(true);
    setIsProcessing(true); `;

const analyzeReplace = `  const startAutoFlowConfirm = () => {
    const selectedCats = extractedCategories.filter(c => c.selected);
    if (selectedCats.length === 0) { toast.error('Vui lòng chọn ít nhất 1 Category.'); return; }
    setAutoFlowOutput({ isOpen: true, status: 'confirm', logs: [] });
  };

  const analyzeSkills = async (auto = false) => {
    const selectedCats = extractedCategories.filter(c => c.selected);
    if (selectedCats.length === 0) { toast.error('Vui lòng chọn ít nhất 1 Category.'); return; }
    
    if (auto) {
      setIsAutoProgress(true);
      setAutoFlowOutput(prev => ({ ...prev, status: 'running', logs: ['Khởi động tiến trình tự động...'] }));
      addLog(\`Tìm thấy \${selectedCats.length} danh mục. \`);
    } else {
      setIsProcessing(true);
    }
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const base64 = await fileToBase64(file!);
      if (auto) addLog('Đang trích xuất dữ liệu Kỹ năng từ tài liệu bằng AI...');`;
content = content.replace(analyzeSearch, analyzeReplace);

// 3. Update parsed skills mapping
const parsedSearch = `      const parsed = JSON.parse(responseText);
      const mappedSkills = parsed.skills.map((s: any) => ({ ...s, selected: true }));
      setExtractedSkills(mappedSkills);
      setStep(3);
      
      if (auto) {
        setIsProcessing(false); 
        await delay(2000);
        await executeMatrixAuto(mappedSkills);
      }`;
const parsedReplace = `      const parsed = JSON.parse(responseText);
      const mappedSkills = parsed.skills.map((s: any) => ({ ...s, selected: true }));
      setExtractedSkills(mappedSkills);
      
      if (auto) {
        setStep(3);
        addLog(\`Hoàn tất trích xuất \${mappedSkills.length} kỹ năng!\`);
        await delay(1500);
        await executeMatrixAuto(mappedSkills);
      } else {
        setStep(3);
      }`;
if (content.includes(parsedSearch)) { content = content.replace(parsedSearch, parsedReplace); }
else { 
  // Maybe without the blank line? 
  content = content.replace(/      const parsed = JSON\.parse\(responseText\);\n      const mappedSkills = parsed\.skills\.map\(\(s: any\) => \(\{ \.\.\.s, selected: true \}\)\);\n      setExtractedSkills\(mappedSkills\);\n      setStep\(3\);\n      \n      if \(auto\) \{\n        setIsProcessing\(false\); \n        await delay\(2000\);\n        await executeMatrixAuto\(mappedSkills\);\n      \}/g, parsedReplace);
}

// 4. Update executeMatrixAuto
const execSearch = `  const executeMatrixAuto = async (skillsToUse: any[]) => {
    const selectedSks = skillsToUse.filter(s => s.selected);
    if (!selectedSks.length) { toast.error('Vui lòng chọn ít nhất 1 Skill.'); setIsAutoProgress(false); return; }`;
const execReplace = `  const executeMatrixAuto = async (skillsToUse: any[]) => {
    addLog('Đang thiết lập ma trận sinh câu hỏi...');
    const selectedSks = skillsToUse.filter(s => s.selected);
    if (!selectedSks.length) { toast.error('Lỗi: không có kỹ năng.'); setIsAutoProgress(false); setAutoFlowOutput(prev => ({...prev, status: 'done'})); return; }`;
content = content.replace(execSearch, execReplace);


const execBotSearch = `    setMatrix(newMatrix);
    setStep(4);
    
    await delay(1500);
    await generateQuestions(newMatrix, true);`;
const execBotReplace = `    setMatrix(newMatrix);
    setStep(4);
    addLog(\`Hoàn tất cấu hình ma trận: \${newMatrix.reduce((sum,m)=>sum+m.count,0)} câu hỏi (\${newMatrix.length} kỹ năng).\`);
    
    await delay(1500);
    await generateQuestions(newMatrix, true);`;
content = content.replace(execBotSearch, execBotReplace);

// Update generateQuestions logs
const genQSearch = `    setGenerationProgress({
      isOpen: true,
      current: 1,
      total: validMatrix.length,
      currentCategory: validMatrix[0].categoryName,
      currentSkill: validMatrix[0].skillName
    });`;
const genQReplace = `    if (!auto) {
      setGenerationProgress({
        isOpen: true,
        current: 1,
        total: validMatrix.length,
        currentCategory: validMatrix[0].categoryName,
        currentSkill: validMatrix[0].skillName
      });
    } else {
      addLog('Bắt đầu quy trình sinh trắc nghiệm bằng AI...');
    }`;
content = content.replace(genQSearch, genQReplace);

const genQIterSearch = `      for (let i = 0; i < validMatrix.length; i++) {
        const mx = validMatrix[i];
        setGenerationProgress(prev => ({
          ...prev,
          current: i + 1,
          currentCategory: mx.categoryName,
          currentSkill: mx.skillName
        }));`;
const genQIterReplace = `      for (let i = 0; i < validMatrix.length; i++) {
        const mx = validMatrix[i];
        if (!auto) {
          setGenerationProgress(prev => ({
            ...prev,
            current: i + 1,
            currentCategory: mx.categoryName,
            currentSkill: mx.skillName
          }));
        } else {
          addLog(\`[\${i + 1}/\${validMatrix.length}] Đang sinh câu: \${mx.skillName}\`);
        }`;
content = content.replace(genQIterSearch, genQIterReplace);

const genQFinalSearch = `      setGeneratedQuestions(allGeneratedQuestions);
      setStep(5);
      if (auto) setIsAutoProgress(false);
    } catch (err: any) {
      setGenerationProgress(prev => ({ ...prev, isOpen: false }));
      toast.error(err.message || String(err));
      if (auto) setIsAutoProgress(false);
    } finally {
      setIsProcessing(false);
    }`;

const genQFinalReplace = `      setGeneratedQuestions(allGeneratedQuestions);
      setStep(5);
      if (auto) {
        addLog(\`Thành công! Đã sinh xong \${allGeneratedQuestions.length} câu hỏi.\`);
        setTimeout(() => {
          setIsAutoProgress(false);
          setAutoFlowOutput(prev => ({...prev, status: 'done'}));
          setTimeout(() => setAutoFlowOutput(prev => ({...prev, isOpen: false})), 500);
        }, 2000);
      } else {
        setGenerationProgress(prev => ({ ...prev, isOpen: false }));
      }
    } catch (err: any) {
      if (!auto) {
        setGenerationProgress(prev => ({ ...prev, isOpen: false }));
      } else {
        addLog(\`Lỗi: \${err.message || String(err)}\`);
      }
      toast.error(err.message || String(err));
      if (auto) setIsAutoProgress(false);
    } finally {
      if (!auto) setIsProcessing(false);
    }`;
content = content.replace(genQFinalSearch, genQFinalReplace);


// Modify onClick behavior of "Tự động sinh" button
const btnSearch = `onClick={() => analyzeSkills(true)} 
                       disabled={isProcessing || isAutoProgress || extractedCategories.filter(c => c.selected).length === 0}
                       className="flex-[2] py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold rounded-2xl transition-all shadow-xl shadow-indigo-500/20 disabled:opacity-50 flex items-center justify-center gap-2"
                       title="Tự động trích xuất Skills, cấu hình 3 câu hỏi cho mỗi skill theo Level mặc định và chạy tiến trình sinh câu hỏi ngay."
                     >
                       {(isProcessing && isAutoProgress) ? <Loader2 className="w-5 h-5 animate-spin" /> : <Workflow className="w-5 h-5" />}
                       Tự động sinh trắc nghiệm toàn trình`;
const btnReplace = `onClick={startAutoFlowConfirm} 
                       disabled={isProcessing || isAutoProgress || extractedCategories.filter(c => c.selected).length === 0}
                       className="flex-[2] py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold rounded-2xl transition-all shadow-xl shadow-indigo-500/20 disabled:opacity-50 flex items-center justify-center gap-2"
                       title="Tự động trích xuất Skills, cấu hình 3 câu hỏi cho mỗi skill theo Level mặc định và chạy tiến trình sinh câu hỏi ngay."
                     >
                       {(isAutoProgress) ? <Loader2 className="w-5 h-5 animate-spin" /> : <Workflow className="w-5 h-5" />}
                       Tự động sinh trắc nghiệm toàn trình`;
content = content.replace(btnSearch, btnReplace);


// Prepend the new Overlay rendering UI to the end of the Modal just before the closing tag of the main container.
const overlaySearch = `             {/* GENERATION PROGRESS OVERLAY */}`;
const overlayReplace = `             {/* AUTO FLOW OVERLAY */}
             <AnimatePresence>
                {autoFlowOutput.isOpen && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 bg-white/60 backdrop-blur-sm z-50 rounded-2xl flex flex-col items-center justify-center p-8"
                  >
                    {autoFlowOutput.status === 'confirm' ? (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="bg-white p-8 rounded-3xl shadow-xl w-full max-w-2xl border border-indigo-100"
                      >
                        <div className="flex items-center gap-4 mb-6">
                            <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center">
                              <Workflow className="w-6 h-6" />
                            </div>
                            <div>
                                <h3 className="text-2xl font-black text-slate-800">Xác nhận tiến trình tự động</h3>
                                <p className="text-slate-500 font-medium">Hệ thống sẽ chạy qua toàn trình các bước.</p>
                            </div>
                        </div>
                        <p className="text-slate-700 mb-4 font-medium">Hệ thống sẽ bắt đầu chạy từ các danh mục đang chọn:</p>
                        <ul className="mb-8 space-y-2 max-h-[25vh] overflow-y-auto pr-4 border-l-2 border-indigo-200 pl-4">
                            {extractedCategories.filter(c => c.selected).map((c, idx) => (
                                <li key={idx} className="text-slate-700 flex items-start gap-2">
                                  <Check className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />
                                  <span className="font-semibold">{c.name}</span>
                                </li>
                            ))}
                        </ul>
                        <div className="flex items-center gap-4 pt-4 border-t border-slate-100">
                          <button 
                            onClick={() => setAutoFlowOutput(prev => ({...prev, isOpen: false, status: 'none'}))}
                            className="flex-1 py-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-all"
                          >
                            Hủy
                          </button>
                          <button 
                            onClick={() => analyzeSkills(true)}
                            className="flex-1 py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all shadow-lg flex justify-center gap-2 items-center"
                          >
                            <Workflow className="w-5 h-5" /> Đồng ý, Tiến hành
                          </button>
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="bg-white p-8 rounded-3xl shadow-xl w-full max-w-xl border border-indigo-100 flex flex-col h-[60vh] max-h-[600px]"
                      >
                        <div className="flex items-center gap-4 mb-6 shrink-0">
                            <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center">
                              {autoFlowOutput.status === 'running' ? <Loader2 className="w-6 h-6 animate-spin" /> : <Check className="w-6 h-6" />}
                            </div>
                            <div>
                                <h3 className="text-2xl font-black text-slate-800">Tiến trình tự động</h3>
                                <p className="text-slate-500 font-medium">{autoFlowOutput.status === 'running' ? 'Đang thực thi các bước...' : 'Đã hoàn tất!'}</p>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto bg-slate-50 rounded-2xl p-6 border border-slate-100 font-mono text-sm space-y-3 relative" id="autoflow-logger">
                           {autoFlowOutput.logs.map((log, i) => (
                             <motion.div 
                               initial={{ opacity: 0, x: -10 }} 
                               animate={{ opacity: 1, x: 0 }} 
                               key={i}
                               className="flex items-start gap-2"
                             >
                               <span className="text-indigo-400 shrink-0">❖</span>
                               <span className="text-slate-700 leading-relaxed">{log}</span>
                             </motion.div>
                           ))}
                        </div>
                      </motion.div>
                    )}
                  </motion.div>
                )}
             </AnimatePresence>
             
             {/* GENERATION PROGRESS OVERLAY */}`;
content = content.replace(overlaySearch, overlayReplace);


const scrollEffectSearch = `  useEffect(() => {
    if (isOpen) resetForm();
  }, [isOpen]);`;
const scrollEffectReplace = `  useEffect(() => {
    if (isOpen) resetForm();
  }, [isOpen]);

  useEffect(() => {
    const el = document.getElementById('autoflow-logger');
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [autoFlowOutput.logs]);`;
content = content.replace(scrollEffectSearch, scrollEffectReplace);


fs.writeFileSync('src/components/admin/SmartBuilderModal.tsx', content);
