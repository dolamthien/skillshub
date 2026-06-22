const fs = require('fs');
const path = 'src/components/admin/SmartBuilderModal.tsx';
let content = fs.readFileSync(path, 'utf-8');
const search = `                   <div className="flex items-center gap-4 pt-4 border-t border-slate-100">
                     <button onClick={() => setStep(3)} className="px-6 py-4 font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-2xl transition-colors flex items-center gap-2"><ChevronLeft className="w-5 h-5" /> Quay lại</button>
                     <button 
                       onClick={generateQuestions} 
                       disabled={isProcessing || matrix.reduce((sum,m)=>sum+m.count,0) === 0}
                       className="flex-1 py-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl transition-all shadow-xl shadow-blue-500/20 disabled:opacity-50 flex items-center justify-center gap-2"
                     >
                       {isProcessing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Wand2 className="w-5 h-5" />}
                       Tạo Nội dung ({matrix.reduce((sum,m)=>sum+m.count,0)} câu)
                     </button>`;
const replace = `                   <div className="flex items-center gap-4 pt-4 border-t border-slate-100">
                     <button onClick={() => setStep(3)} disabled={isAutoProgress} className="px-6 py-4 font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-2xl transition-colors flex items-center gap-2 disabled:opacity-50"><ChevronLeft className="w-5 h-5" /> Quay lại</button>
                     <button 
                       onClick={() => generateQuestions()} 
                       disabled={isProcessing || isAutoProgress || matrix.reduce((sum,m)=>sum+m.count,0) === 0}
                       className="flex-1 py-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl transition-all shadow-xl shadow-blue-500/20 disabled:opacity-50 flex items-center justify-center gap-2"
                     >
                       {(isProcessing || isAutoProgress) ? <Loader2 className="w-5 h-5 animate-spin" /> : <Wand2 className="w-5 h-5" />}
                       {isAutoProgress ? 'Đang tạo tự động...' : \`Tạo Nội dung (\${matrix.reduce((sum,m)=>sum+m.count,0)} câu)\`}
                     </button>`;
if (content.includes(search)) {
    fs.writeFileSync(path, content.replace(search, replace));
    console.log('Replaced Step 4 buttons');
} else { console.log('Not found'); }
