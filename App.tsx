
import React, { useState, useEffect } from 'react';
import { Loader2, LayoutGrid, PieChart, Users, Trophy, Filter, Layers, Download, Calendar, CheckCircle2, GraduationCap, ArrowRightLeft, Menu, X } from 'lucide-react';
import { RawData, Lang, FilterSelection, FilterOptions, FilteredData, CompareMode } from './types';
import { CORE_SUBJECTS, TRANSLATIONS, PASS_MARK, GRADE_SCALES } from './constants';
import { fetchData, calculateStudentMetrics, isValidSubjectScore } from './services/dataService';
import WelcomeView from './components/Views/WelcomeView';
import DashboardView from './components/Views/DashboardView';
import SubjectView from './components/Views/SubjectView';
import StudentListView from './components/Views/StudentListView';
import RankingView from './components/Views/RankingView';
import { NavButton } from './components/UI';

type AppState = 'init' | 'welcome' | 'dashboard';
type View = 'dashboard' | 'subjects' | 'students' | 'rankings';

export default function App() {
  const [lang, setLang] = useState<Lang>('bm');
  const t = TRANSLATIONS[lang];
  
  const [appState, setAppState] = useState<AppState>('init');
  const [rawData, setRawData] = useState<RawData | null>(null);
  const [view, setView] = useState<View>('dashboard');
  
  const [selection, setSelection] = useState<FilterSelection>({ 
    session: '', terms: [], grades: [], subjects: [] 
  });
  const [options, setOptions] = useState<FilterOptions>({ 
    sessions: [], terms: [], grades: [], subjects: [] 
  });
  
  const [filteredData, setFilteredData] = useState<FilteredData | null>(null);
  const [compareMode, setCompareMode] = useState<CompareMode>('none');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    const initApp = async () => {
      try {
        const data = await fetchData();
        setRawData(data);
        
        const sessions = Array.from(new Set(data.rows.map(r => r.session).filter(Boolean))).sort().reverse();
        const terms = Array.from(new Set(data.rows.map(r => r.term).filter(Boolean))).sort();
        const grades = Array.from(new Set(data.rows.map(r => r.grade).filter(Boolean))).sort();
        const subjects = data.subjects.map(s => s.key);

        setOptions({ sessions, terms, grades, subjects });
        
        // Default Selection: Select ALL available options
        setSelection({
          session: sessions[0] || '',
          terms: terms, 
          grades: grades,
          subjects: subjects 
        });
        
        setAppState('welcome');
      } catch (e) {
        console.error("Initialization Error:", e);
      }
    };
    initApp();
  }, []);

  const handleStartAnalysis = () => {
    if (!rawData) return;

    const activeSubjects = rawData.subjects.filter(s => selection.subjects.includes(s.key));

    const filteredStudents = rawData.rows.filter(s => {
      const matchSession = !s.session || s.session === selection.session;
      const matchTerm = selection.terms.length === 0 || selection.terms.includes(s.term);
      const matchGrade = selection.grades.length === 0 || selection.grades.includes(s.grade);
      return matchSession && matchTerm && matchGrade;
    });

    const processedStudents = calculateStudentMetrics(filteredStudents, selection.subjects);

    let mode: CompareMode = 'none';
    if (selection.terms.length > 1 && selection.grades.length > 1) {
      mode = 'cross';
    } else if (selection.terms.length > 1) {
      mode = 'term';
    } else if (selection.grades.length > 1) {
      mode = 'grade';
    }
    setCompareMode(mode);

    // 1. Class Average (Core Subjects Only)
    const classAvg = processedStudents.length > 0 
      ? processedStudents.reduce((acc, s) => acc + (s.coreAvg || 0), 0) / processedStudents.length 
      : 0;
    
    // 2. Pass Rate (All Core Subjects >= 35)
    const activeCoreSubjects = activeSubjects.filter(s => CORE_SUBJECTS.includes(s.key));
    const passRate = processedStudents.length > 0 
      ? (processedStudents.filter(s => {
          if (activeCoreSubjects.length > 0) {
            return activeCoreSubjects.every(sub => (s.scores[sub.key] || 0) >= PASS_MARK);
          }
          return activeSubjects.every(sub => (s.scores[sub.key] || 0) >= PASS_MARK);
        }).length / processedStudents.length) * 100 
      : 0;

    // 3. GALUS Count (Borderline Students: 30 <= CoreAvg < 35)
    const galusCount = processedStudents.filter(s => {
      const val = s.coreAvg || 0;
      return val >= 30 && val < 35;
    }).length;

    // 4. Grade Distribution (A, B, C, D, E, F) based on Core Avg
    const gradeDistMap = { 'A': 0, 'B': 0, 'C': 0, 'D': 0, 'E': 0, 'F': 0 };
    processedStudents.forEach(s => {
      const val = s.coreAvg || 0;
      const grade = GRADE_SCALES.find(g => val >= g.min && val <= g.max)?.label || 'F';
      // @ts-ignore
      if (gradeDistMap[grade] !== undefined) gradeDistMap[grade]++;
    });
    const gradeDist = Object.entries(gradeDistMap).map(([name, value]) => ({
      name,
      value,
      color: GRADE_SCALES.find(g => g.label === name)?.color || '#cbd5e1'
    }));

    setFilteredData({
      students: processedStudents,
      subjects: activeSubjects,
      meta: { 
        year: selection.session || 'N/A', 
        termDisplay: selection.terms.join(' & '),
        gradeDisplay: selection.grades.join(', ')
      },
      stats: { classAvg, passRate, galusCount, gradeDist }
    });
    
    setAppState('dashboard');
  };

  const handleNavClick = (newView: View) => {
    setView(newView);
    setIsSidebarOpen(false);
  };

  if (appState === 'init') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center animate-pulse">
          <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center mb-6 shadow-xl shadow-indigo-200">
            <Loader2 className="w-8 h-8 text-white animate-spin" />
          </div>
          <h2 className="text-xl font-bold text-slate-800">Sedang Memuatkan...</h2>
          <p className="text-slate-500 mt-2 text-sm">Loading Data...</p>
        </div>
      </div>
    );
  }

  if (appState === 'welcome') {
    return (
      <WelcomeView 
        lang={lang} 
        setLang={setLang}
        selection={selection}
        setSelection={setSelection}
        options={options}
        onStart={handleStartAnalysis}
      />
    );
  }

  if (appState === 'dashboard' && filteredData) {
    return (
      <div className="min-h-screen bg-[#f8fafc] text-slate-800 font-sans selection:bg-indigo-100 selection:text-indigo-700 flex">
        
        {/* Mobile Overlay */}
        {isSidebarOpen && (
          <div 
            className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-30 lg:hidden"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}
        
        <aside className={`
          w-64 bg-white border-r border-slate-200 fixed inset-y-0 left-0 z-40 flex flex-col shadow-[4px_0_24px_rgba(0,0,0,0.02)]
          transition-transform duration-300 ease-in-out
          ${isSidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0'}
        `}>
          <div className="p-6 flex items-center justify-between border-b border-slate-100/50">
            <div className="flex items-center space-x-3">
              <div className="bg-indigo-600 p-2 rounded-xl shadow-lg shadow-indigo-200">
                <Layers className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="font-bold text-lg tracking-tight text-slate-900">EduMetric Pro</h1>
                <p className="text-[10px] font-bold text-indigo-600 tracking-widest uppercase">Analytics</p>
              </div>
            </div>
            <button 
              onClick={() => setIsSidebarOpen(false)}
              className="lg:hidden text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-50"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex-1 p-4 space-y-2 mt-2">
            <NavButton active={view === 'dashboard'} onClick={() => handleNavClick('dashboard')} icon={LayoutGrid} label={t.dashboard} />
            <NavButton active={view === 'subjects'} onClick={() => handleNavClick('subjects')} icon={PieChart} label={t.analysisSub} />
            <NavButton active={view === 'students'} onClick={() => handleNavClick('students')} icon={Users} label={t.studentList} />
            <NavButton active={view === 'rankings'} onClick={() => handleNavClick('rankings')} icon={Trophy} label={t.rankings} />
          </nav>

          <div className="p-4 border-t border-slate-100/50">
            <div 
              className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100 hover:bg-indigo-50 transition-all cursor-pointer group" 
              onClick={() => setAppState('welcome')}
            >
              <div className="flex items-center space-x-3 mb-1">
                <div className="w-8 h-8 bg-white border border-indigo-100 rounded-full flex items-center justify-center text-indigo-600 shadow-sm group-hover:scale-110 transition-transform">
                  <Filter className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-700 group-hover:text-indigo-700">{t.changeConfig}</p>
                  <p className="text-[10px] text-slate-400">{t.reConfig}</p>
                </div>
              </div>
            </div>
          </div>
        </aside>

        <main className="flex-1 lg:ml-64 p-4 lg:p-8 overflow-y-auto h-screen relative">
          
          <div className="absolute top-8 right-8 z-20 flex space-x-2">
             <button onClick={() => setLang('bm')} className={`flex items-center px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${lang === 'bm' ? 'bg-indigo-600 text-white shadow-md' : 'bg-white text-slate-500 hover:bg-slate-50 shadow-sm'}`}>BM</button>
             <button onClick={() => setLang('zh')} className={`flex items-center px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${lang === 'zh' ? 'bg-indigo-600 text-white shadow-md' : 'bg-white text-slate-500 hover:bg-slate-50 shadow-sm'}`}>中文</button>
          </div>

          <header className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4 animate-fade-in">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => setIsSidebarOpen(true)}
                  className="lg:hidden p-2 -ml-2 text-slate-600 hover:bg-white hover:shadow-sm rounded-lg transition-all"
                >
                  <Menu className="w-6 h-6" />
                </button>
                <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                  {view === 'dashboard' ? t.dashTitle : 
                   view === 'subjects' ? t.subTitle : 
                   view === 'rankings' ? t.rankTitle : 
                   t.listTitle}
                  {compareMode !== 'none' && view === 'dashboard' && (
                     <span className="text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded-md border border-amber-200 flex items-center">
                       <ArrowRightLeft className="w-3 h-3 mr-1" /> 
                       {compareMode === 'cross' ? (lang === 'bm' ? 'Analisis Terperinci' : '交叉对比分析') : compareMode === 'term' ? t.termCompare : t.gradeCompare}
                     </span>
                  )}
                </h2>
              </div>
              <div className="flex flex-wrap items-center text-sm text-slate-500 gap-2">
                <div className="flex items-center bg-white px-3 py-1 rounded-lg border border-slate-200 shadow-sm">
                   <Calendar className="w-3 h-3 mr-2 text-indigo-500" />
                   <span className="font-medium text-slate-700">{filteredData.meta.year}</span>
                </div>
                <div className="flex items-center bg-white px-3 py-1 rounded-lg border border-slate-200 shadow-sm">
                   <CheckCircle2 className="w-3 h-3 mr-2 text-emerald-500" />
                   <span className="font-medium text-slate-700 max-w-[150px] truncate" title={filteredData.meta.termDisplay}>
                     {filteredData.meta.termDisplay}
                   </span>
                </div>
                <div className="flex items-center bg-white px-3 py-1 rounded-lg border border-slate-200 shadow-sm">
                   <GraduationCap className="w-3 h-3 mr-2 text-blue-500" />
                   <span className="font-medium text-slate-700 max-w-[150px] truncate" title={filteredData.meta.gradeDisplay}>
                     {filteredData.meta.gradeDisplay || 'All'}
                   </span>
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-3 mr-32 lg:mr-40 self-start md:self-center">
              <button onClick={() => setAppState('welcome')} className="lg:hidden flex items-center px-4 py-2 bg-white border border-slate-200 text-slate-600 rounded-lg text-sm font-medium shadow-sm">
                <Filter className="w-4 h-4 mr-2" /> Config
              </button>
              <button className="flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 active:scale-95">
                <Download className="w-4 h-4 mr-2" />
                {t.export}
              </button>
            </div>
          </header>

          {view === 'dashboard' && <DashboardView data={filteredData} lang={lang} compareMode={compareMode} selection={selection} />}
          {view === 'subjects' && <SubjectView data={filteredData} lang={lang} compareMode={compareMode} selection={selection} />}
          {view === 'students' && <StudentListView data={filteredData} lang={lang} />}
          {view === 'rankings' && <RankingView lang={lang} rawData={rawData} selection={selection} />}

        </main>
      </div>
    );
  }
  return null;
}
