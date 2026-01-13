
import React, { useState, useEffect, useMemo } from 'react';
import { 
  BookOpen, 
  History, 
  Plus, 
  Trash2, 
  ChevronRight, 
  Calendar,
  Sparkles,
  ChevronDown,
  X,
  List,
  RotateCcw,
  ChevronLeft,
  AlertCircle
} from 'lucide-react';
import { LogEntry, VolumeType } from './types';
import { calculateStats, getTodayISO, formatDateFull } from './utils';
import { GoogleGenAI } from "@google/genai";
import { SUTRA_FULL_TEXT, Chapter } from './sutraData';

const PrayingHandsIcon = ({ size = 24, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 2v10M12 2c-1.5 0-3 1.5-3 4s1 6 3 6M12 2c1.5 0 3 1.5 3 4s-1 6-3 6" />
    <path d="M9 12c-2 0-3.5 1-4 3s0 4 2 5 4 1 5-1" />
    <path d="M15 12c2 0 3.5 1 4 3s0 4-2 5-4 1-5-1" />
    <path d="M12 22v-4" />
  </svg>
);

const generateUniqueId = () => `id-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <div className={`bg-white rounded-3xl p-5 shadow-sm border border-gray-100 ${className}`}>{children}</div>
);

const NavCircleButton = ({ text, colorClass, onClick, label }: { text: string, colorClass: string, onClick: () => void, label: string }) => (
  <div onClick={onClick} className="flex flex-col items-center cursor-pointer active:scale-95 transition-transform">
    <div className="relative">
      <div className={`absolute inset-0 opacity-20 blur-lg rounded-full ${colorClass.split(' ')[1].replace('to-', 'bg-')}`}></div>
      <div className={`h-14 w-14 rounded-full border-[3px] border-white/50 flex items-center justify-center bg-gradient-to-b ${colorClass} shadow-lg relative z-10`}>
        <span className="text-2xl font-bold text-white font-serif">{text}</span>
      </div>
    </div>
    <div className={`mt-1.5 text-white text-[9px] font-bold px-2 py-0.5 rounded-full shadow-sm border border-white ${colorClass.split(' ')[1].replace('to-', 'bg-')}`}>{label}</div>
  </div>
);

const App: React.FC = () => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showReader, setShowReader] = useState(false);
  const [showCounter, setShowCounter] = useState(false);
  const [readerView, setReaderView] = useState<'toc' | 'content'>('toc');
  const [activeTab, setActiveTab] = useState<'home' | 'history'>('home');
  const [historyCategory, setHistoryCategory] = useState<'SUTRA' | 'HOLY_NAME'>('SUTRA');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [expandedYears, setExpandedYears] = useState<Record<number, boolean>>({ [new Date().getFullYear()]: true });
  const [expandedMonths, setExpandedMonths] = useState<Record<string, boolean>>({});

  const [sessionCount, setSessionCount] = useState(0);
  const [popText, setPopText] = useState<{ id: number; text: string }[]>([]);
  const [tempSutraCounts, setTempSutraCounts] = useState<Record<string, number>>({ [VolumeType.UPPER]: 0, [VolumeType.MIDDLE]: 0, [VolumeType.LOWER]: 0, [VolumeType.FULL]: 0 });
  const [holyNameInput, setHolyNameInput] = useState('');
  const [selectedLogDate, setSelectedLogDate] = useState(getTodayISO());
  const [wisdom, setWisdom] = useState<string | null>(null);
  const [isGeneratingWisdom, setIsGeneratingWisdom] = useState(false);
  const [activeChapter, setActiveChapter] = useState<Chapter | null>(null);

  const [currentDate, setCurrentDate] = useState(getTodayISO());
  useEffect(() => {
    const timer = setInterval(() => setCurrentDate(getTodayISO()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem('dizhang_logs');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setLogs(parsed);
      } catch (e) { console.error(e); }
    }
  }, []);

  useEffect(() => { localStorage.setItem('dizhang_logs', JSON.stringify(logs)); }, [logs]);

  const stats = useMemo(() => calculateStats(logs), [logs]);

  const groupedHistory = useMemo(() => {
    const filtered = logs.filter(l => l.type === historyCategory);
    const groups: Record<number, Record<number, LogEntry[]>> = {};
    filtered.forEach(log => {
      const d = new Date(log.date);
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      if (!groups[y]) groups[y] = {};
      if (!groups[y][m]) groups[y][m] = [];
      groups[y][m].push(log);
    });
    return groups;
  }, [logs, historyCategory]);

  const handleFinalSave = () => {
    const now = new Date();
    const [year, month, day] = selectedLogDate.split('-').map(Number);
    const finalDate = new Date(year, month - 1, day, now.getHours(), now.getMinutes(), now.getSeconds()).toISOString();
    
    const newEntries: LogEntry[] = [];
    Object.entries(tempSutraCounts).forEach(([vol, count]) => {
      for (let i = 0; i < (count as number); i++) {
        newEntries.push({ id: generateUniqueId(), date: finalDate, type: 'SUTRA', volume: vol as VolumeType });
      }
    });
    const hnCount = parseInt(holyNameInput);
    if (!isNaN(hnCount) && hnCount > 0) {
      newEntries.push({ id: generateUniqueId(), date: finalDate, type: 'HOLY_NAME', count: hnCount });
    }
    
    if (newEntries.length > 0) {
      setLogs(prev => [...newEntries, ...prev].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
    }
    setShowAddModal(false);
    setTempSutraCounts({ [VolumeType.UPPER]: 0, [VolumeType.MIDDLE]: 0, [VolumeType.LOWER]: 0, [VolumeType.FULL]: 0 });
    setHolyNameInput('');
  };

  const deleteEntry = (id: string) => {
    setLogs(prev => prev.filter(l => l.id !== id));
    setConfirmDeleteId(null);
  };

  const handleHolyNameTap = () => {
    setSessionCount(prev => prev + 1);
    const id = Date.now();
    setPopText(prev => [...prev, { id, text: '佛' }]);
    setTimeout(() => {
      setPopText(prev => prev.filter(p => p.id !== id));
    }, 800);
  };

  const saveAndExitCounter = () => {
    if (sessionCount > 0) {
      const now = new Date();
      const newEntry: LogEntry = {
        id: generateUniqueId(),
        date: now.toISOString(),
        type: 'HOLY_NAME',
        count: sessionCount
      };
      setLogs(prev => [newEntry, ...prev].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
    }
    setSessionCount(0);
    setShowCounter(false);
  };

  const handleCompleteFromReader = () => {
    const newEntry: LogEntry = {
      id: generateUniqueId(),
      date: new Date().toISOString(),
      type: 'SUTRA',
      volume: VolumeType.FULL
    };
    setLogs(prev => [newEntry, ...prev].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
    setShowReader(false);
  };

  const generateWisdom = async () => {
    if (isGeneratingWisdom) return;
    setIsGeneratingWisdom(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
      const response = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: "提供一段关于《地藏经》简短励志文字，鼓励修行。50字内。" });
      setWisdom(response.text || "愿以此功德，普及于一切。");
    } catch (err) { setWisdom("地藏菩萨大愿：地狱不空，誓不成佛。"); } finally { setIsGeneratingWisdom(false); }
  };

  useEffect(() => { generateWisdom(); }, []);

  const activeChapterIndex = useMemo(() => {
    if (!activeChapter) return -1;
    return SUTRA_FULL_TEXT.chapters.findIndex(c => c.name === activeChapter.name);
  }, [activeChapter]);

  return (
    <div className="max-w-md mx-auto min-h-screen flex flex-col pb-24 relative overflow-x-hidden bg-[#fafafa]">
      <header className="px-6 pt-8 pb-5 bg-white/80 ios-blur sticky top-0 z-10 border-b border-gray-50">
        <div className="flex justify-between items-center">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-2xl font-bold font-serif tracking-tight bg-gradient-to-br from-gray-900 via-amber-800 to-gray-700 bg-clip-text text-transparent animate-shimmer select-none">地藏修行</h1>
            <div className="flex bg-amber-50/60 px-3 py-1.5 rounded-xl border border-amber-100/50">
              <span className="text-[13px] font-bold text-gray-800">{formatDateFull(currentDate)}</span>
            </div>
          </div>
          <div className="flex gap-4">
            <NavCircleButton text="地" label="阅读" colorClass="from-amber-50 to-amber-700" onClick={() => { setReaderView('toc'); setShowReader(true); }} />
            <NavCircleButton text="号" label="持名" colorClass="from-rose-50 to-rose-700" onClick={() => setShowCounter(true)} />
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 space-y-6 mt-4">
        {activeTab === 'home' ? (
          <>
            <div className="grid grid-cols-2 gap-4">
              <Card className="flex flex-col items-center justify-center bg-gradient-to-br from-amber-50 to-orange-50">
                <span className="text-[10px] font-bold text-amber-700 uppercase tracking-widest">累计部数</span>
                <div className="text-4xl font-bold text-amber-900 my-1">{stats.totalFullSutras}</div>
                <span className="text-[10px] text-amber-600/80 font-medium text-center">地藏经念诵</span>
              </Card>
              <Card className="flex flex-col items-center justify-center bg-gradient-to-br from-rose-50 to-pink-50">
                <span className="text-[10px] font-bold text-rose-700 uppercase tracking-widest">累计圣号</span>
                <div className="text-4xl font-bold text-rose-900 my-1">{stats.totalHolyNames.toLocaleString()}</div>
                <span className="text-[10px] text-rose-600/80 font-medium text-center">地藏菩萨圣号</span>
              </Card>
            </div>
            
            <Card>
              <h3 className="text-sm font-bold text-gray-800 mb-4 flex items-center gap-2">
                <BookOpen size={16} className="text-blue-500" /> 正在进行的进度
              </h3>
              <div className="flex justify-around items-center">
                {[VolumeType.UPPER, VolumeType.MIDDLE, VolumeType.LOWER].map(vol => (
                  <div key={vol} className="flex flex-col items-center gap-2">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center border-2 transition-all ${stats.pendingVolumes[vol] > 0 ? 'bg-blue-50 border-blue-500 text-blue-700 font-bold' : 'bg-gray-50 border-gray-100 text-gray-300'}`}>
                      {vol.slice(-1)}
                    </div>
                    <span className="text-[10px] text-gray-400">{vol}</span>
                    {stats.pendingVolumes[vol] > 0 && <div className="px-2 py-0.5 bg-blue-500 text-white text-[9px] rounded-full font-bold">x{stats.pendingVolumes[vol]}</div>}
                  </div>
                ))}
              </div>
            </Card>

            <Card className="bg-stone-50 border-stone-100 italic">
               <div className="flex justify-between items-center mb-2">
                 <Sparkles size={16} className="text-amber-500" />
                 <button onClick={generateWisdom} disabled={isGeneratingWisdom} className="text-gray-300"><RotateCcw size={14} className={isGeneratingWisdom ? "animate-spin" : ""} /></button>
               </div>
               <p className="text-sm text-stone-600 leading-relaxed font-serif">{wisdom || "愿此修行，增慧增福。"}</p>
            </Card>

            <button onClick={() => { setSelectedLogDate(getTodayISO()); setShowAddModal(true); }} className="w-full py-5 bg-gray-900 text-white rounded-[2rem] font-bold flex items-center justify-center gap-2 shadow-xl active:scale-95 transition-all">
              <Plus size={22} /> 登记功课
            </button>
          </>
        ) : (
          <div className="space-y-6 pb-20 animate-fade-in">
            <div className="flex bg-gray-200/50 p-1.5 rounded-2xl">
              <button onClick={() => setHistoryCategory('SUTRA')} className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all ${historyCategory === 'SUTRA' ? 'bg-white text-amber-800 shadow-sm' : 'text-gray-400'}`}>经文</button>
              <button onClick={() => setHistoryCategory('HOLY_NAME')} className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all ${historyCategory === 'HOLY_NAME' ? 'bg-white text-rose-800 shadow-sm' : 'text-gray-400'}`}>圣号</button>
            </div>
            {Object.keys(groupedHistory).length === 0 ? (
              <div className="text-center py-20 text-gray-300">
                <History size={48} className="mx-auto opacity-10 mb-4" />
                <p className="text-xs font-bold tracking-widest">尚无记录</p>
              </div>
            ) : (
              Object.keys(groupedHistory).sort((a,b) => Number(b)-Number(a)).map(yearStr => {
                const year = Number(yearStr);
                const isYearExpanded = expandedYears[year];
                return (
                  <div key={year} className="space-y-3">
                    <button onClick={() => setExpandedYears(p => ({ ...p, [year]: !isYearExpanded }))} className="flex items-center gap-2 text-sm font-bold text-gray-900 px-2">
                      <ChevronDown size={16} className={`transition-transform ${isYearExpanded ? '' : '-rotate-90'}`} /> {year}年
                    </button>
                    {isYearExpanded && Object.keys(groupedHistory[year]).sort((a,b) => Number(b)-Number(a)).map(monthStr => {
                      const month = Number(monthStr);
                      const monthKey = `${year}-${month}`;
                      const isMonthExpanded = expandedMonths[monthKey] !== false;
                      const monthLogs = groupedHistory[year][month];
                      return (
                        <div key={monthKey} className="ml-4 space-y-2">
                           <button onClick={() => setExpandedMonths(p => ({ ...p, [monthKey]: !isMonthExpanded }))} className="flex items-center gap-2 text-xs font-bold text-gray-400">
                             <ChevronDown size={14} className={`transition-transform ${isMonthExpanded ? '' : '-rotate-90'}`} /> {month}月
                           </button>
                           {isMonthExpanded && monthLogs.map(log => (
                             <Card key={log.id} className="p-4 flex justify-between items-center group">
                               <div className="flex items-center gap-4">
                                 <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${log.type === 'SUTRA' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}`}>
                                   {log.type === 'SUTRA' ? <BookOpen size={18} /> : <PrayingHandsIcon size={18} />}
                                 </div>
                                 <div>
                                   <div className="text-sm font-bold text-gray-900">{log.type === 'SUTRA' ? log.volume : `${log.count}遍`}</div>
                                   <div className="text-[10px] text-gray-400">
                                     {new Date(log.date).getDate()}日
                                   </div>
                                 </div>
                               </div>
                               <button onClick={() => setConfirmDeleteId(log.id)} className="p-2 text-gray-200 hover:text-rose-500 transition-colors opacity-0 group-hover:opacity-100"><Trash2 size={16} /></button>
                             </Card>
                           ))}
                        </div>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white/95 ios-blur border-t border-gray-100 flex items-center justify-around py-3 safe-bottom z-40">
        <button onClick={() => setActiveTab('home')} className={`flex flex-col items-center gap-1.5 flex-1 transition-colors ${activeTab === 'home' ? 'text-amber-600' : 'text-gray-300'}`}>
          <Sparkles size={24} /><span className="text-[10px] font-bold">首页</span>
        </button>
        <button onClick={() => setActiveTab('history')} className={`flex flex-col items-center gap-1.5 flex-1 transition-colors ${activeTab === 'history' ? 'text-amber-600' : 'text-gray-300'}`}>
          <History size={24} /><span className="text-[10px] font-bold">历史</span>
        </button>
      </nav>

      {showCounter && (
        <div className="fixed inset-0 z-[110] bg-[#fdfaf2] flex flex-col overflow-hidden animate-fade-in">
          <div className="px-6 pt-12 pb-4 flex justify-between items-center bg-white/40 backdrop-blur-lg">
            <button onClick={() => setShowCounter(false)} className="p-2 text-rose-900 active:scale-90"><ChevronLeft size={28} /></button>
            <h2 className="text-xl font-bold font-serif text-rose-950">地藏持名</h2>
            <button onClick={saveAndExitCounter} className="bg-rose-600 text-white px-5 py-2 rounded-full text-xs font-bold shadow-lg shadow-rose-100">保存</button>
          </div>
          <div className="flex-1 flex flex-col items-center justify-center relative">
             <div className="text-7xl font-bold text-rose-900 mb-2 font-mono tabular-nums">{sessionCount.toLocaleString()}</div>
             <div className="text-sm text-rose-400 font-bold tracking-[0.2em] mb-24">本次持诵遍数</div>
             <div className="absolute inset-0 pointer-events-none">
               {popText.map(p => (<div key={p.id} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-amber-500 font-bold text-3xl animate-float-up">{p.text}</div>))}
             </div>
             <button onClick={handleHolyNameTap} className="w-64 h-64 rounded-full bg-white border-8 border-rose-50 shadow-2xl flex flex-col items-center justify-center p-8 active:scale-95 transition-all active:bg-rose-50 relative">
               <span className="text-2xl font-bold text-rose-900 font-serif leading-relaxed text-center">南无大愿<br/>地藏王菩萨</span>
             </button>
          </div>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white rounded-t-[40px] p-8 animate-slide-up shadow-2xl overflow-y-auto max-h-[95vh]">
            <div className="flex justify-between items-start mb-6">
              <div className="flex-1">
                <h2 className="text-xl font-bold font-serif text-gray-900 mb-4">登记功课</h2>
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">选择功课日期</label>
                  
                  <div className="relative h-14 bg-amber-50 border-2 border-amber-100 rounded-2xl flex items-center px-4">
                    <Calendar className="text-amber-500 mr-3" size={20} />
                    <input 
                      type="date" 
                      value={selectedLogDate} 
                      onChange={(e) => {
                        if(e.target.value) setSelectedLogDate(e.target.value);
                      }} 
                      className="absolute inset-0 w-full h-full opacity-0 z-20 cursor-pointer"
                    />
                    <span className="text-gray-900 font-bold text-lg">{formatDateFull(selectedLogDate)}</span>
                    <ChevronDown className="ml-auto text-amber-400" size={18} />
                  </div>
                </div>
              </div>
              <button onClick={() => setShowAddModal(false)} className="bg-gray-100 p-2 ml-4 rounded-full text-gray-400"><X size={20} /></button>
            </div>
            
            <div className="space-y-8 mt-4">
              <section>
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest block mb-4">经文阅读 (卷)</label>
                <div className="grid grid-cols-4 gap-3">
                  {[VolumeType.UPPER, VolumeType.MIDDLE, VolumeType.LOWER, VolumeType.FULL].map(vol => (
                    <button key={vol} onClick={() => setTempSutraCounts(prev => ({ ...prev, [vol]: prev[vol] + 1 }))} className={`relative flex flex-col items-center p-3 rounded-2xl border-2 transition-all active:scale-95 ${tempSutraCounts[vol] > 0 ? 'border-amber-500 bg-amber-50 shadow-sm' : 'border-gray-100 bg-gray-50/50'}`}>
                      {tempSutraCounts[vol] > 0 && <span className="absolute -top-2 -right-2 bg-amber-600 text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center animate-pop">x{tempSutraCounts[vol]}</span>}
                      <BookOpen size={20} className={tempSutraCounts[vol] > 0 ? 'text-amber-600' : 'text-gray-300'} />
                      <span className={`text-[10px] font-bold ${tempSutraCounts[vol] > 0 ? 'text-gray-800' : 'text-gray-400'}`}>{vol}</span>
                    </button>
                  ))}
                </div>
              </section>
              
              <section>
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest mb-4 block">圣号念诵 (遍)</label>
                <div className="relative">
                   <input 
                    type="number" 
                    inputMode="numeric" 
                    placeholder="输入次数" 
                    value={holyNameInput} 
                    onChange={(e) => setHolyNameInput(e.target.value)} 
                    className="w-full bg-gray-100 text-black py-4 px-6 rounded-2xl border-2 border-gray-200 focus:border-rose-500 outline-none font-bold shadow-inner" 
                    style={{ color: 'black', colorScheme: 'light' }}
                  />
                  {holyNameInput && <button onClick={() => setHolyNameInput('')} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400"><X size={16} /></button>}
                </div>
              </section>
              
              <button onClick={handleFinalSave} className="w-full py-5 bg-amber-600 text-white rounded-[1.5rem] font-bold text-lg active:scale-95 transition-all shadow-lg shadow-amber-100">完成登记</button>
            </div>
          </div>
        </div>
      )}

      {confirmDeleteId && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 backdrop-blur-sm p-6">
          <Card className="w-full max-w-xs p-6 space-y-6 text-center animate-pop">
            <div className="w-16 h-16 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center mx-auto"><AlertCircle size={32} /></div>
            <div><h3 className="text-lg font-bold text-gray-900">确定删除记录？</h3><p className="text-sm text-gray-400 mt-2">此操作不可撤销</p></div>
            <div className="flex gap-3"><button onClick={() => setConfirmDeleteId(null)} className="flex-1 py-3 bg-gray-100 text-gray-600 rounded-xl font-bold">取消</button><button onClick={() => deleteEntry(confirmDeleteId)} className="flex-1 py-3 bg-rose-500 text-white rounded-xl font-bold">删除</button></div>
          </Card>
        </div>
      )}

      {showReader && (
        <div className="fixed inset-0 z-[100] bg-[#fdfaf2] flex flex-col overflow-hidden animate-fade-in">
          <div className="px-6 pt-12 pb-4 bg-white/50 backdrop-blur-md border-b border-[#e8dfc9] flex justify-between items-center sticky top-0">
            <h2 className="text-xl font-bold font-serif text-amber-900">地藏菩萨本愿经</h2>
            <div className="flex gap-2">
              {readerView === 'content' && <button onClick={() => setReaderView('toc')} className="bg-amber-900/10 p-2 rounded-full text-amber-900 active:scale-90"><List size={20} /></button>}
              <button onClick={() => setShowReader(false)} className="bg-amber-900/10 p-2 rounded-full text-amber-900 active:scale-90"><X size={20} /></button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-10" id="reader-content">
            {readerView === 'toc' ? (
              <div className="space-y-6">
                <div className="p-6 bg-amber-50/50 rounded-3xl border border-amber-200/50 text-center italic font-serif text-amber-900 text-base leading-relaxed shadow-sm">
                  <div className="text-[10px] uppercase tracking-widest text-amber-500 mb-2 font-sans not-italic font-bold">开经偈</div>
                  {SUTRA_FULL_TEXT.preface.replace('开经偈：', '')}
                </div>
                <div className="grid grid-cols-1 gap-3">
                  {SUTRA_FULL_TEXT.chapters.map((chapter) => (
                    <button key={chapter.name} onClick={() => { setActiveChapter(chapter); setReaderView('content'); }} className="text-left py-4 px-6 bg-white/40 rounded-2xl border border-[#e8dfc9]/30 flex justify-between items-center">
                      <span className="text-stone-800 font-bold font-serif">{chapter.name}</span>
                      <ChevronRight size={16} className="text-amber-400" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="max-w-2xl mx-auto pb-20 font-serif">
                <h3 className="text-2xl font-bold text-amber-950 text-center mb-10">{activeChapter?.name}</h3>
                <div className="text-[1.1rem] leading-[1.8] text-stone-800 space-y-4">
                  {activeChapter?.content.split('\n').map((p, i) => p.trim() && <p key={i} className="indent-8">{p.trim()}</p>)}
                </div>
                
                <div className="mt-16 flex flex-col gap-6">
                  <div className="flex gap-4">
                    {activeChapterIndex > 0 && (
                      <button 
                        onClick={() => {
                          setActiveChapter(SUTRA_FULL_TEXT.chapters[activeChapterIndex - 1]);
                          document.getElementById('reader-content')?.scrollTo(0, 0);
                        }}
                        className="flex-1 py-4 bg-amber-900/5 text-amber-900 rounded-2xl font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform"
                      >
                        <ChevronLeft size={18} /> 上一品
                      </button>
                    )}
                    {activeChapterIndex < SUTRA_FULL_TEXT.chapters.length - 1 ? (
                      <button 
                        onClick={() => {
                          setActiveChapter(SUTRA_FULL_TEXT.chapters[activeChapterIndex + 1]);
                          document.getElementById('reader-content')?.scrollTo(0, 0);
                        }}
                        className="flex-1 py-4 bg-amber-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform shadow-lg shadow-amber-100"
                      >
                        下一品 <ChevronRight size={18} />
                      </button>
                    ) : (
                      <button 
                        onClick={handleCompleteFromReader}
                        className="flex-1 py-4 bg-emerald-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform shadow-lg shadow-emerald-100"
                      >
                        完成并累计功课
                      </button>
                    )}
                  </div>
                  
                  <div className="p-6 bg-amber-50/50 rounded-2xl text-center text-stone-500 text-xs">
                    {SUTRA_FULL_TEXT.dedication}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <style>{`
        @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slide-up { from { transform: translateY(100%); } to { transform: translateY(0); } }
        @keyframes pop { 0% { transform: scale(0.9); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
        @keyframes float-up { 0% { transform: translate(-50%, 0); opacity: 0; } 100% { transform: translate(-50%, -150px); opacity: 0; } }
        @keyframes shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
        .animate-fade-in { animation: fade-in 0.4s ease-out; }
        .animate-slide-up { animation: slide-up 0.4s cubic-bezier(0.16, 1, 0.3, 1); }
        .animate-pop { animation: pop 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275); }
        .animate-float-up { animation: float-up 0.8s ease-out forwards; }
        .animate-shimmer { background-size: 200% auto; animation: shimmer 8s linear infinite; }
        
        input[type="date"]::-webkit-calendar-picker-indicator {
          background: transparent;
          bottom: 0;
          color: transparent;
          cursor: pointer;
          height: auto;
          left: 0;
          position: absolute;
          right: 0;
          top: 0;
          width: auto;
        }
      `}</style>
    </div>
  );
};

export default App;
