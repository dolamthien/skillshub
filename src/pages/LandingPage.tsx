import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { motion, useScroll, useTransform } from 'motion/react';
import { 
  ArrowRight, 
  BrainCircuit, 
  Briefcase, 
  Users, 
  Sparkles,
  BarChart3,
  ShieldCheck,
  Globe2,
  ChevronRight,
  ClipboardList,
  CheckCircle2,
  Activity,
  Target,
  Award,
  Zap,
  Lock,
  Layers
} from 'lucide-react';

export default function LandingPage() {
  const { user, profile, activeRole } = useAuth();
  
  const isLoggedIn = user && !user.isAnonymous;
  const dashboardLink = (activeRole || profile?.role) === 'admin' ? '/admin' : '/dashboard';

  const { scrollYProgress } = useScroll();
  const yHero = useTransform(scrollYProgress, [0, 1], [0, 300]);
  const opacityHero = useTransform(scrollYProgress, [0, 0.5], [1, 0]);

  const clients = [
    {
      id: 'business',
      name: 'Quản trị Kinh doanh',
      icon: Briefcase,
      color: 'blue',
      image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&q=80&w=800',
      desc: 'Bộ công cụ đánh giá năng lực quản trị, tư duy chiến lược và xử lý tình huống thực tế trong môi trường kinh doanh hiện đại.',
      features: ['Case Study Hệ thống', 'Chiến lược cạnh tranh', 'Khởi nghiệp tinh gọn']
    },
    {
      id: 'critical-thinking',
      name: 'Tư duy Phản biện',
      icon: BrainCircuit,
      color: 'violet',
      image: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&q=80&w=800',
      desc: 'Khoá đánh giá chuyên sâu khả năng phân tích đa chiều, luận giải logic và ra quyết định dựa trên dữ liệu khách quan.',
      features: ['Logic hình thức', 'Phân tích ngụy biện', 'Giải trình vấn đề']
    },
    {
      id: 'hr',
      name: 'Quản trị Nhân lực',
      icon: Users,
      color: 'emerald',
      image: 'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&q=80&w=800',
      desc: 'Giải pháp đo lường nghiệp vụ tuyển dụng, quản trị nhân sự, đào tạo và phát triển tổ chức chuyên nghiệp.',
      features: ['Đánh giá Năng lực (ASK)', 'Nghiệp vụ Tuyển dụng', 'Đào tạo & Phát triển']
    }
  ];

  return (
    <div className="min-h-screen bg-[#030712] text-slate-50 selection:bg-blue-500/30 overflow-hidden font-sans relative">
      {/* Background Gradients & Noise */}
      <div className="fixed inset-0 z-0 opacity-20 pointer-events-none mix-blend-overlay" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.65%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E")' }}></div>
      <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] rounded-full bg-blue-600/20 blur-[150px] pointer-events-none z-0" />
      <div className="absolute top-[20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-violet-600/20 blur-[150px] pointer-events-none z-0" />

      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 px-6 py-4 transition-all duration-300 bg-[#030712]/80 backdrop-blur-xl border-b border-slate-800/50">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3 group cursor-pointer">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-violet-600 rounded-xl flex items-center justify-center text-white shadow-[0_0_20px_rgba(59,130,246,0.3)] group-hover:scale-105 transition-transform">
              <ClipboardList className="w-5 h-5" />
            </div>
            <span className="font-black tracking-tight text-xl text-white">SkillHub</span>
          </div>
          <div>
            {isLoggedIn ? (
              <Link 
                to={dashboardLink}
                className="px-5 py-2 sm:px-6 sm:py-2.5 rounded-full bg-gradient-to-r from-blue-900/50 to-indigo-900/50 border border-blue-500/30 text-blue-100 hover:from-blue-800/60 hover:to-indigo-800/60 font-bold transition-all flex items-center gap-2 shadow-lg"
              >
                Truy cập
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <div className="flex items-center gap-4">
                <Link to="/login" className="hidden sm:block text-sm font-bold text-slate-300 hover:text-white transition-colors">
                  Đăng nhập
                </Link>
                <Link 
                  to="/login"
                  className="px-6 py-2.5 rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 text-white hover:from-blue-600 hover:to-indigo-600 font-bold transition-all shadow-lg shadow-blue-500/25 flex items-center gap-2"
                >
                  Bắt đầu ngay
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 pt-24 sm:pt-32">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 sm:pt-10 pb-10 sm:pb-20 flex flex-col items-center text-center relative">
          <motion.div style={{ y: yHero, opacity: opacityHero }} className="w-full flex flex-col items-center">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full border border-blue-500/30 bg-blue-500/10 text-blue-400 text-xs sm:text-sm font-bold mb-6 sm:mb-8 backdrop-blur-md"
            >
              <Sparkles className="w-3 h-3 sm:w-4 sm:h-4 text-blue-400" />
              <span>Nền tảng Đánh giá Năng lực Thế hệ mới</span>
            </motion.div>
            
            <motion.h1 
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-2xl sm:text-4xl md:text-7xl lg:text-[5.5rem] font-black tracking-tight leading-tight sm:leading-[1.05] mb-4 sm:mb-8"
            >
              Đo lường năng lực. <br className="hidden md:block" />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-400 to-violet-400">
                Kiến tạo tương lai.
              </span>
            </motion.h1>

            <motion.p 
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-base sm:text-lg md:text-xl text-slate-400 max-w-2xl mb-10 sm:mb-12 font-medium leading-relaxed"
            >
              Hệ thống đánh giá chuyên sâu và trực quan hoá báo cáo thiết kế theo chuẩn Enterprise. Nâng tầm độ chính xác trong quy trình tuyển dụng và đào tạo.
            </motion.p>
          </motion.div>

          {/* Assessment Dashboard Mockup */}
          <motion.div
            initial={{ opacity: 0, y: 60 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="w-full max-w-5xl relative mt-4 sm:mt-8 md:mt-16"
          >
            <div className="absolute inset-0 bg-gradient-to-t from-[#030712] via-[#030712]/50 to-transparent z-20 h-full pointer-events-none" />
            <div className="relative z-10 p-1 sm:p-4 rounded-t-3xl border-t border-x border-white/20 bg-[#1e293b]/30 backdrop-blur-3xl shadow-[0_-20px_80px_rgba(59,130,246,0.1)] overflow-hidden">
               <div className="w-full rounded-2xl border border-white/10 shadow-2xl overflow-hidden h-[400px] sm:h-[500px] relative bg-[#030712] flex items-center justify-center">
                 {/* CSS Animation for Earth */}
                 <style>
                   {`
                     @keyframes spin-earth {
                       from { background-position: 0 0; }
                       to { background-position: 200% 0; }
                     }
                   `}
                 </style>
                 
                 {/* Spinning Earth Globe at Night Background */}
                 <div className="absolute inset-0 flex items-center justify-center opacity-60 mix-blend-screen pointer-events-none translate-y-10 sm:translate-y-24">
                    <div 
                      className="w-[600px] h-[600px] sm:w-[1000px] sm:h-[1000px] rounded-full flex-shrink-0"
                      style={{
                        backgroundImage: 'url("https://upload.wikimedia.org/wikipedia/commons/thumb/b/ba/The_earth_at_night.jpg/1920px-The_earth_at_night.jpg")',
                        backgroundSize: 'auto 100%',
                        backgroundRepeat: 'repeat-x',
                        animation: 'spin-earth 80s linear infinite',
                        boxShadow: 'inset -60px -60px 120px rgba(3,7,18,1), inset 60px 60px 120px rgba(3,7,18,0.8), inset 0 0 50px rgba(255,255,255,0.05)',
                        maskImage: 'radial-gradient(circle at 50% 50%, black 50%, transparent 70%)',
                        WebkitMaskImage: 'radial-gradient(circle at 50% 50%, black 50%, transparent 70%)'
                      }}
                    />
                 </div>
                 <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,#030712_80%)] pointer-events-none" />
                 
                 {/* Floating Nodes */}
                 <div className="relative z-10 w-full h-full max-w-4xl flex items-center justify-center">
                    
                    {/* Center Hub */}
                    <div className="relative flex items-center justify-center z-20">
                      <div className="absolute inset-0 bg-blue-500/30 blur-[80px] rounded-full scale-[2]" />
                      <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-3xl bg-[#0F172A]/80 border border-white/10 backdrop-blur-xl flex flex-col items-center justify-center shadow-[0_0_50px_rgba(59,130,246,0.3)] relative z-10 hover:scale-105 transition-transform duration-500">
                        <ClipboardList className="w-10 h-10 sm:w-12 sm:h-12 text-blue-400 drop-shadow-[0_0_15px_rgba(59,130,246,0.5)] mb-2" />
                        <span className="text-[10px] sm:text-xs font-black text-white tracking-widest uppercase">SkillHub</span>
                      </div>
                    </div>

                    {/* Node 1: Tư DUy */}
                    <motion.div animate={{ y: [-10, 10, -10] }} transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }} className="absolute top-[10%] left-[10%] sm:top-[20%] sm:left-[20%] flex flex-col items-center gap-3">
                       <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-violet-500/10 border border-violet-500/30 backdrop-blur-xl flex items-center justify-center shadow-[0_0_30px_rgba(139,92,246,0.2)] relative before:absolute before:inset-0 before:rounded-2xl before:border before:border-white/5 before:bg-gradient-to-br before:from-white/10 before:to-transparent">
                         <BrainCircuit className="w-7 h-7 sm:w-8 sm:h-8 text-violet-400" />
                       </div>
                       <span className="text-[10px] sm:text-xs font-black text-violet-300 tracking-[0.2em] px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20">TƯ DUY</span>
                    </motion.div>

                    {/* Node 2: NHÂN LỰC */}
                    <motion.div animate={{ y: [15, -15, 15] }} transition={{ repeat: Infinity, duration: 5, ease: "easeInOut", delay: 1 }} className="absolute bottom-[10%] left-[5%] sm:bottom-[15%] sm:left-[15%] flex flex-col items-center gap-3">
                       <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 backdrop-blur-xl flex items-center justify-center shadow-[0_0_30px_rgba(16,185,129,0.2)] relative before:absolute before:inset-0 before:rounded-2xl before:border before:border-white/5 before:bg-gradient-to-br before:from-white/10 before:to-transparent">
                         <Users className="w-6 h-6 sm:w-7 sm:h-7 text-emerald-400" />
                       </div>
                       <span className="text-[10px] sm:text-xs font-black text-emerald-300 tracking-[0.2em] px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">NHÂN LỰC</span>
                    </motion.div>

                    {/* Node 3: QUẢN TRỊ */}
                    <motion.div animate={{ y: [-15, 15, -15] }} transition={{ repeat: Infinity, duration: 4.5, ease: "easeInOut", delay: 0.5 }} className="absolute top-[15%] right-[5%] sm:top-[12%] sm:right-[15%] flex flex-col items-center gap-3">
                       <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-amber-500/10 border border-amber-500/30 backdrop-blur-xl flex items-center justify-center shadow-[0_0_30px_rgba(245,158,11,0.2)] relative before:absolute before:inset-0 before:rounded-2xl before:border before:border-white/5 before:bg-gradient-to-br before:from-white/10 before:to-transparent">
                         <Briefcase className="w-8 h-8 sm:w-10 sm:h-10 text-amber-400" />
                       </div>
                       <span className="text-[10px] sm:text-xs font-black text-amber-300 tracking-[0.2em] px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20">QUẢN TRỊ</span>
                    </motion.div>

                    {/* Node 4: IQ & LOGIC */}
                    <motion.div animate={{ y: [12, -12, 12] }} transition={{ repeat: Infinity, duration: 3.5, ease: "easeInOut", delay: 1.5 }} className="absolute bottom-[15%] right-[10%] sm:bottom-[20%] sm:right-[20%] flex flex-col items-center gap-3">
                       <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-rose-500/10 border border-rose-500/30 backdrop-blur-xl flex items-center justify-center shadow-[0_0_30px_rgba(244,63,94,0.2)] relative before:absolute before:inset-0 before:rounded-2xl before:border before:border-white/5 before:bg-gradient-to-br before:from-white/10 before:to-transparent">
                         <Zap className="w-6 h-6 sm:w-7 sm:h-7 text-rose-400" />
                       </div>
                       <span className="text-[10px] sm:text-xs font-black text-rose-300 tracking-[0.2em] px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/20">IQ & LOGIC</span>
                    </motion.div>

                    {/* Connecting Lines (Decorative) */}
                    <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-30" style={{ filter: 'drop-shadow(0 0 5px rgba(255,255,255,0.5))' }}>
                      <path d="M 30% 30% Q 50% 50% 50% 50%" stroke="url(#violet-grad)" strokeWidth="1.5" strokeDasharray="4 4" fill="none" className="animate-[pulse_3s_infinite]" />
                      <path d="M 25% 75% Q 50% 50% 50% 50%" stroke="url(#emerald-grad)" strokeWidth="1.5" strokeDasharray="4 4" fill="none" className="animate-[pulse_4s_infinite]" />
                      <path d="M 80% 25% Q 50% 50% 50% 50%" stroke="url(#amber-grad)" strokeWidth="1.5" strokeDasharray="4 4" fill="none" className="animate-[pulse_3.5s_infinite]" />
                      <path d="M 75% 75% Q 50% 50% 50% 50%" stroke="url(#rose-grad)" strokeWidth="1.5" strokeDasharray="4 4" fill="none" className="animate-[pulse_4.5s_infinite]" />
                      
                      <defs>
                        <linearGradient id="violet-grad"><stop offset="0%" stopColor="#8b5cf6" /><stop offset="100%" stopColor="#3b82f6" stopOpacity="0.2" /></linearGradient>
                        <linearGradient id="emerald-grad"><stop offset="0%" stopColor="#10b981" /><stop offset="100%" stopColor="#3b82f6" stopOpacity="0.2" /></linearGradient>
                        <linearGradient id="amber-grad"><stop offset="0%" stopColor="#f59e0b" /><stop offset="100%" stopColor="#3b82f6" stopOpacity="0.2" /></linearGradient>
                        <linearGradient id="rose-grad"><stop offset="0%" stopColor="#f43f5e" /><stop offset="100%" stopColor="#3b82f6" stopOpacity="0.2" /></linearGradient>
                      </defs>
                    </svg>

                 </div>
               </div>
            </div>
          </motion.div>
        </section>

        {/* Feature Bento Grid */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-32 z-10 relative">
          <div className="text-center mb-10 sm:mb-16">
            <h2 className="text-2xl sm:text-3xl md:text-5xl font-black text-white mb-4 sm:mb-6 tracking-tight">Kiến trúc Đánh giá Toàn diện</h2>
            <p className="text-slate-400 font-medium max-w-2xl mx-auto text-base sm:text-lg">
              Tuyệt tác công thái học giúp tiết kiệm thời gian, chuẩn hoá quy trình và tối đa hoá độ chính xác của mọi bài test.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {/* Big Bento 1 */}
            <motion.div 
              whileHover={{ y: -5 }}
              className="col-span-1 md:col-span-2 rounded-3xl sm:rounded-[2rem] bg-gradient-to-br from-slate-800/80 to-[#0B1120] border border-white/20 p-6 sm:p-8 shadow-2xl relative overflow-hidden group"
            >
              <div className="absolute -right-20 -top-20 w-64 h-64 bg-blue-500/20 blur-[80px] rounded-full group-hover:bg-blue-500/30 transition-all duration-500" />
              
              <div className="relative z-10 h-full flex flex-col justify-between">
                <div className="mb-12">
                  <div className="w-12 h-12 bg-blue-500/20 text-blue-400 rounded-2xl flex items-center justify-center mb-6 ring-1 ring-blue-500/30">
                    <BarChart3 className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold text-white mb-3">Phân tích Dữ liệu Trực quan</h3>
                  <p className="text-slate-400 font-medium leading-relaxed max-w-md">
                    Tự động tạo báo cáo radar chi tiết. Thông minh hoá quy trình chấm điểm, đưa ra nhận định khách quan thay vì cảm tính.
                  </p>
                </div>
                
                {/* Micro Chart UI inside */}
                <div className="w-full bg-slate-900/80 border border-white/10 rounded-2xl p-4 sm:p-6 flex items-center gap-4 sm:gap-6 shadow-inner ring-1 ring-white/5">
                   <div className="w-16 h-16 rounded-full border-[6px] border-blue-500 border-r-slate-700 flex items-center justify-center shrink-0 shadow-lg">
                      <span className="text-blue-400 font-black">85%</span>
                   </div>
                   <div className="flex-1 space-y-3">
                     <div className="flex justify-between text-sm">
                       <span className="text-slate-300 font-bold">Năng lực Cốt lõi</span>
                       <span className="text-blue-400 font-bold tracking-wide uppercase">Tối ưu</span>
                     </div>
                     <div className="h-3 w-full bg-slate-800 rounded-full overflow-hidden shadow-inner">
                       <div className="h-full bg-gradient-to-r from-blue-600 to-blue-400 w-[85%] rounded-full relative">
                         <div className="absolute inset-0 bg-white/20" style={{ backgroundImage: 'linear-gradient(45deg, rgba(255,255,255,.15) 25%, transparent 25%, transparent 50%, rgba(255,255,255,.15) 50%, rgba(255,255,255,.15) 75%, transparent 75%, transparent)', backgroundSize: '1rem 1rem' }} />
                       </div>
                     </div>
                   </div>
                </div>
              </div>
            </motion.div>

            {/* Small Bento 1 */}
            <motion.div 
              whileHover={{ y: -5 }}
              className="col-span-1 rounded-3xl sm:rounded-[2rem] bg-gradient-to-br from-slate-800/80 to-[#0B1120] border border-white/20 p-6 sm:p-8 shadow-2xl relative overflow-hidden group flex flex-col"
            >
              <div className="absolute bottom-0 right-0 w-32 h-32 bg-emerald-500/10 blur-[50px] rounded-full group-hover:bg-emerald-500/20 transition-all duration-500" />
              <div className="w-12 h-12 bg-emerald-500/20 text-emerald-400 rounded-2xl flex items-center justify-center mb-6 ring-1 ring-emerald-500/30">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-white mb-3">Tuyệt đối An toàn</h3>
              <p className="text-slate-400 font-medium leading-relaxed flex-1">
                Ngân hàng đề thi được mã hoá mạnh mẽ. Quyền truy cập phân lớp cho từng cấp bậc.
              </p>
              <div className="mt-8 flex flex-col gap-3">
                <div className="h-3 w-full bg-emerald-500/10 rounded-full overflow-hidden">
                  <div className="h-full w-full bg-emerald-500 relative flex overflow-hidden shadow-[0_0_15px_rgba(16,185,129,0.5)]">
                     <div className="absolute inset-0 bg-white/30 skew-x-[-20deg] animate-[translateX_2s_infinite]" style={{ width: '30%', transform: 'translateX(-150%)' }} />
                  </div>
                </div>
                <div className="text-[11px] font-black text-emerald-400 text-right tracking-[0.2em]">SECURE NETWORK</div>
              </div>
            </motion.div>

            {/* Small Bento 2 */}
            <motion.div 
              whileHover={{ y: -5 }}
              className="col-span-1 rounded-3xl sm:rounded-[2rem] bg-gradient-to-br from-slate-800/80 to-[#0B1120] border border-white/20 p-6 sm:p-8 shadow-2xl relative overflow-hidden group flex flex-col"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-violet-500/10 blur-[50px] rounded-full group-hover:bg-violet-500/20 transition-all duration-500" />
              <div className="w-12 h-12 bg-violet-500/20 text-violet-400 rounded-2xl flex items-center justify-center mb-6 ring-1 ring-violet-500/30">
                <Layers className="w-6 h-6" />
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-white mb-3">Tổ chức Dữ liệu</h3>
              <p className="text-slate-400 font-medium leading-relaxed flex-1">
                Quản lý thư viện câu hỏi theo Cây hình thái. Hệ thống Tag linh hoạt, phân bản quy trình (Blueprint) mạnh mẽ.
              </p>
            </motion.div>
            
            {/* Small Bento 3 (Wide) */}
            <motion.div 
              whileHover={{ y: -5 }}
              className="col-span-1 md:col-span-2 rounded-3xl sm:rounded-[2rem] bg-[#030712] bg-gradient-to-r from-blue-900/10 to-violet-900/10 border border-white/20 p-6 sm:p-10 shadow-2xl overflow-hidden group flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6"
            >
               <div className="flex-1">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 text-violet-400 text-xs font-bold mb-4 ring-1 ring-violet-500/30">
                     <Lock className="w-3 h-3" />
                     <span>Enterprise Ready</span>
                  </div>
                  <h3 className="text-xl sm:text-2xl md:text-3xl font-black text-white mb-3 tracking-tight">Thích ứng Mọi Hệ sinh thái</h3>
                  <p className="text-slate-400 font-medium max-w-sm leading-relaxed">Tối ưu hoá UX cho cả Quản trị viên và Thí sinh với tốc độ phản hồi siêu mượt mà.</p>
               </div>
               <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-blue-500 to-violet-600 p-[2px] shadow-[0_0_30px_rgba(139,92,246,0.3)] shrink-0 group-hover:scale-105 transition-transform">
                  <div className="w-full h-full bg-[#030712] rounded-[22px] flex items-center justify-center">
                    <Zap className="w-10 h-10 text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.5)]" />
                  </div>
               </div>
            </motion.div>

          </div>
        </section>

        {/* Clients/Divisions Intro */}
        <section className="py-16 sm:py-32 border-t border-slate-800 relative z-10 bg-[#0B1120]">
          <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.03] pointer-events-none mix-blend-overlay" />
          <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
            <div className="text-center mb-12 sm:mb-24">
              <h2 className="text-2xl sm:text-3xl md:text-5xl font-black text-white mb-4 sm:mb-6 tracking-tight">Chuyên trang Đánh giá</h2>
              <p className="text-slate-400 font-medium max-w-2xl mx-auto text-base sm:text-lg leading-relaxed">
                Hệ thống được thiết kế riêng biệt và tùy chỉnh chuyên sâu cho từng nhóm chuyên ngành cốt lõi, nâng cao triệt để chất lượng tuyển dụng.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
              {clients.map((client, idx) => {
                const Icon = client.icon;
                
                const themeColors: Record<string, { from: string, to: string, text: string, bg: string, ring: string, shadow: string }> = {
                  blue: { from: 'from-blue-600/90', to: 'to-[#0B1120]/95', text: 'text-blue-200', bg: 'bg-blue-400', ring: 'ring-blue-400/50', shadow: 'hover:shadow-blue-500/25' },
                  violet: { from: 'from-violet-600/90', to: 'to-[#0B1120]/95', text: 'text-violet-200', bg: 'bg-violet-400', ring: 'ring-violet-400/50', shadow: 'hover:shadow-violet-500/25' },
                  emerald: { from: 'from-emerald-600/90', to: 'to-[#0B1120]/95', text: 'text-emerald-200', bg: 'bg-emerald-400', ring: 'ring-emerald-400/50', shadow: 'hover:shadow-emerald-500/25' }
                };
                
                const theme = themeColors[client.color];

                return (
                  <motion.div 
                    key={idx} 
                    whileHover={{ y: -10 }}
                    className={`group relative rounded-3xl sm:rounded-[2.5rem] overflow-hidden border border-white/20 shadow-2xl transition-all duration-500 ${theme.shadow} shadow-lg flex flex-col aspect-auto sm:aspect-[4/5]`}
                  >
                    {/* Background Image */}
                    <div className="absolute inset-0 z-0 bg-[#0B1120]">
                      <img 
                        src={client.image} 
                        alt={client.name}
                        className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110 opacity-50 mix-blend-luminosity grayscale-[30%]"
                      />
                      <div className={`absolute inset-0 bg-gradient-to-b ${theme.from} ${theme.to} mix-blend-multiply`} />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0B1120] via-[#0B1120]/90 to-transparent" />
                    </div>

                    <div className="relative z-10 flex flex-col h-full p-6 sm:p-10">
                      <div className={`w-16 h-16 rounded-2xl mb-auto flex items-center justify-center bg-white/10 backdrop-blur-md ring-1 ${theme.ring} text-white shadow-xl group-hover:scale-110 transition-transform`}>
                        <Icon className="w-8 h-8" />
                      </div>
                      
                      <div className="mt-8">
                        <h3 className="text-2xl sm:text-3xl font-black text-white mb-4 line-clamp-2 leading-tight tracking-tight">{client.name}</h3>
                        <p className="text-slate-300 font-medium leading-relaxed mb-8 h-20 line-clamp-3">
                          {client.desc}
                        </p>

                        <div className="space-y-4 mb-10">
                          {client.features.map((feature, fIdx) => (
                            <div key={fIdx} className="flex items-center gap-3 text-sm font-bold text-white/90">
                              <div className={`w-2 h-2 rounded-full ${theme.bg} shadow-[0_0_8px_currentColor]`} />
                              {feature}
                            </div>
                          ))}
                        </div>

                        <Link 
                          to="/login"
                          className={`w-full flex items-center justify-center gap-2 py-4 rounded-2xl bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 text-white font-bold transition-all group-hover:shadow-[0_0_30px_rgba(255,255,255,0.1)]`}
                        >
                          Truy cập không gian
                          <ChevronRight className="w-5 h-5" />
                        </Link>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 py-12 text-center text-slate-500 font-medium bg-[#030712] border-t border-slate-800">
        <div className="flex items-center justify-center gap-3 mb-6 opacity-60">
          <Globe2 className="w-6 h-6" />
          <span className="font-bold tracking-[0.2em] uppercase text-sm">SkillHub Enterprise</span>
        </div>
        <p>&copy; {new Date().getFullYear()} SkillHub Assessment Platform. All rights reserved.</p>
      </footer>
    </div>
  );
}
