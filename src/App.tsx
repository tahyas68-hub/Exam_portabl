import React, { useState, useEffect } from 'react';
import { Users, FileQuestion, Settings, BarChart, LogOut, Plus, Trash2, Edit, PieChart } from 'lucide-react';

type Question = {
  id: number;
  type: string;
  question: string;
  options: string;
  answer: string;
  marks: number;
};

type User = {
  id: number;
  username: string;
  role: string;
};

type Result = {
  id: number;
  score: number;
  username: string;
};

type QuestionAnalysis = {
  id: number;
  question: string;
  correctAnswer: string;
  totalAnswers: number;
  correctAnswers: number;
  percentage: number;
  commonIncorrect: string;
};

export default function App() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [view, setView] = useState<'login' | 'exam' | 'result' | 'admin'>('login');
  const [score, setScore] = useState<number | null>(null);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [photo, setPhoto] = useState<File | null>(null);
  const [submitError, setSubmitError] = useState('');

  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [examTitle, setExamTitle] = useState('الامتحان النهائي');
  const [totalMarks, setTotalMarks] = useState(100);
  const [currentPage, setCurrentPage] = useState(1);
  const questionsPerPage = 10;
  
  // Admin State
  const [adminTab, setAdminTab] = useState<'dashboard' | 'users' | 'questions' | 'results' | 'settings' | 'analysis'>('dashboard');
  const [adminUsers, setAdminUsers] = useState<User[]>([]);
  const [adminQuestions, setAdminQuestions] = useState<Question[]>([]);
  const [adminResults, setAdminResults] = useState<Result[]>([]);
  const [adminAnalysis, setAdminAnalysis] = useState<QuestionAnalysis[]>([]);
  
  const [adminDuration, setAdminDuration] = useState<number>(60);
  const [adminExamTitle, setAdminExamTitle] = useState('');
  const [adminQuestionMark, setAdminQuestionMark] = useState<number>(2);
  const [adminTotalMarks, setAdminTotalMarks] = useState<number>(100);
  const [adminMessage, setAdminMessage] = useState('');

  // New User Form
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('student');

  // New Question Form
  const [newQType, setNewQType] = useState('mcq');
  const [newQText, setNewQText] = useState('');
  const [newQOptions, setNewQOptions] = useState('');
  const [newQAnswer, setNewQAnswer] = useState('');
  const [newQMarks, setNewQMarks] = useState(5);

  useEffect(() => {
    setNewQMarks(adminQuestionMark);
  }, [adminQuestionMark]);

  useEffect(() => {
    fetchPublicSettings();
  }, []);

  useEffect(() => {
    if (view === 'exam' && timeLeft !== null && timeLeft > 0) {
      const timerId = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
      return () => clearTimeout(timerId);
    } else if (view === 'exam' && timeLeft === 0) {
      submitExam(true);
    }
  }, [timeLeft, view]);

  useEffect(() => {
    if (view === 'admin' && sessionId) {
      if (adminTab === 'users') fetchAdminUsers();
      if (adminTab === 'questions') fetchAdminQuestions();
      if (adminTab === 'results') fetchAdminResults();
      if (adminTab === 'settings') fetchAdminSettings();
      if (adminTab === 'analysis') fetchAdminAnalysis();
    }
  }, [adminTab, view, sessionId]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const fetchPublicSettings = async () => {
    try {
      const res = await fetch('/api/settings');
      const data = await res.json();
      if (res.ok) {
        if (data.exam_title) setExamTitle(data.exam_title);
        if (data.total_marks) setTotalMarks(parseInt(data.total_marks, 10));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (res.ok) {
        setSessionId(data.sessionId);
        setRole(data.role);
        if (data.role === 'admin') {
          setView('admin');
          setAdminTab('dashboard');
        } else {
          setView('exam');
          fetchQuestions(data.sessionId);
        }
      } else {
        setLoginError(data.error || 'فشل تسجيل الدخول');
      }
    } catch (err) {
      setLoginError('خطأ في الشبكة');
    }
  };

  // --- ADMIN FETCHERS ---
  const fetchAdminSettings = async () => {
    try {
      const res = await fetch('/api/settings');
      const data = await res.json();
      if (res.ok) {
        setAdminDuration(parseInt(data.exam_duration || '60', 10));
        setAdminExamTitle(data.exam_title || 'الامتحان النهائي');
        setAdminQuestionMark(parseInt(data.question_mark || '2', 10));
        setAdminTotalMarks(parseInt(data.total_marks || '100', 10));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchAdminUsers = async () => {
    try {
      const res = await fetch('/api/admin/users', { headers: { 'x-session-id': sessionId! } });
      const data = await res.json();
      if (res.ok) setAdminUsers(data.users);
    } catch (err) { console.error(err); }
  };

  const fetchAdminQuestions = async () => {
    try {
      const res = await fetch('/api/admin/questions', { headers: { 'x-session-id': sessionId! } });
      const data = await res.json();
      if (res.ok) setAdminQuestions(data.questions);
    } catch (err) { console.error(err); }
  };

  const fetchAdminResults = async () => {
    try {
      const res = await fetch('/api/admin/results', { headers: { 'x-session-id': sessionId! } });
      const data = await res.json();
      if (res.ok) setAdminResults(data.results);
    } catch (err) { console.error(err); }
  };

  const fetchAdminAnalysis = async () => {
    try {
      const res = await fetch('/api/admin/question-analysis', { headers: { 'x-session-id': sessionId! } });
      const data = await res.json();
      if (res.ok) setAdminAnalysis(data.analysis);
    } catch (err) { console.error(err); }
  };

  // --- ADMIN ACTIONS ---
  const saveSettings = async () => {
    setAdminMessage('');
    try {
      const res = await fetch(`/api/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-session-id': sessionId! },
        body: JSON.stringify({ 
          exam_duration: adminDuration, 
          exam_title: adminExamTitle,
          question_mark: adminQuestionMark,
          total_marks: adminTotalMarks
        }),
      });
      if (res.ok) {
        setAdminMessage('تم حفظ الإعدادات بنجاح!');
        fetchPublicSettings();
      } else {
        setAdminMessage('فشل حفظ الإعدادات.');
      }
    } catch (err) {
      setAdminMessage('خطأ في الشبكة');
    }
  };

  const addUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-session-id': sessionId! },
        body: JSON.stringify({ username: newUsername, password: newPassword, role: newRole }),
      });
      if (res.ok) {
        setNewUsername(''); setNewPassword(''); fetchAdminUsers();
      }
    } catch (err) { console.error(err); }
  };

  const deleteUser = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: 'DELETE',
        headers: { 'x-session-id': sessionId! },
      });
      if (res.ok) fetchAdminUsers();
    } catch (err) { console.error(err); }
  };

  const [editingQuestionId, setEditingQuestionId] = useState<number | null>(null);

  const handleEditQuestionClick = (q: Question) => {
    setEditingQuestionId(q.id);
    setNewQType(q.type);
    setNewQText(q.question);
    setNewQOptions(q.options || '');
    setNewQAnswer(q.answer);
    setNewQMarks(q.marks || adminQuestionMark);
  };

  const cancelEditQuestion = () => {
    setEditingQuestionId(null);
    setNewQType('mcq');
    setNewQText('');
    setNewQOptions('');
    setNewQAnswer('');
    setNewQMarks(adminQuestionMark);
  };

  const addQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = editingQuestionId ? `/api/admin/questions/${editingQuestionId}` : '/api/admin/questions';
      const method = editingQuestionId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', 'x-session-id': sessionId! },
        body: JSON.stringify({ type: newQType, question: newQText, options: newQOptions, answer: newQAnswer, marks: newQMarks }),
      });
      if (res.ok) {
        cancelEditQuestion();
        fetchAdminQuestions();
      }
    } catch (err) { console.error(err); }
  };

  const deleteQuestion = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/questions/${id}`, {
        method: 'DELETE',
        headers: { 'x-session-id': sessionId! },
      });
      if (res.ok) fetchAdminQuestions();
    } catch (err) { console.error(err); }
  };

  // --- STUDENT ACTIONS ---
  const fetchQuestions = async (sid: string) => {
    try {
      const res = await fetch(`/api/exam?sid=${sid}`);
      const data = await res.json();
      if (res.ok) {
        setQuestions(data.questions);
        setTimeLeft(data.duration * 60);
      } else {
        setLoginError(data.error || 'فشل جلب الأسئلة');
        setView('login');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const submitExam = async (isAutoSubmit = false) => {
    if (!isAutoSubmit && !photo) {
      setSubmitError('يرجى رفع صورة');
      return;
    }
    setSubmitError('');

    const formData = new FormData();
    if (photo) formData.append('photo', photo);
    questions.forEach(q => {
      formData.append(`q${q.id}`, answers[q.id] || '');
    });

    try {
      const res = await fetch(`/api/submit?sid=${sessionId}`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (res.ok) {
        setScore(data.score);
        setView('result');
      } else {
        setSubmitError(data.error || 'فشل الإرسال');
      }
    } catch (err) {
      setSubmitError('خطأ في الشبكة');
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitExam(false);
  };

  const logout = () => {
    setView('login');
    setSessionId(null);
    setRole(null);
    setScore(null);
    setAnswers({});
    setPhoto(null);
    setUsername('');
    setPassword('');
    setTimeLeft(null);
    setCurrentPage(1);
  };

  const indexOfLastQuestion = currentPage * questionsPerPage;
  const indexOfFirstQuestion = indexOfLastQuestion - questionsPerPage;
  const currentQuestions = questions.slice(indexOfFirstQuestion, indexOfLastQuestion);
  const totalPages = Math.ceil(questions.length / questionsPerPage);

  // --- RENDERERS ---
  if (view === 'admin') {
    return (
      <div className="min-h-screen bg-gray-100 flex flex-col md:flex-row">
        {/* Sidebar (Desktop) / Bottom Bar (Mobile) */}
        <div className="bg-slate-900 text-white flex flex-row md:flex-col w-full md:w-64 fixed bottom-0 md:relative z-50 md:z-auto border-t md:border-t-0 md:border-r border-slate-800">
          <div className="hidden md:block p-6 text-2xl font-bold border-b border-slate-800">
            لوحة التحكم
          </div>
          <nav className="flex-1 flex flex-row md:flex-col p-2 md:p-4 justify-around md:justify-start space-x-1 md:space-x-0 md:space-y-2 overflow-x-auto">
            <button onClick={() => setAdminTab('dashboard')} className={`flex flex-col md:flex-row items-center justify-center md:justify-start space-y-1 md:space-y-0 md:space-x-3 p-2 md:px-4 md:py-3 rounded-lg transition-colors flex-1 md:flex-none min-w-[60px] ${adminTab === 'dashboard' ? 'bg-blue-600' : 'hover:bg-slate-800'}`}>
              <BarChart size={20} /> <span className="text-[10px] md:text-base">لوحة القيادة</span>
            </button>
            <button onClick={() => setAdminTab('users')} className={`flex flex-col md:flex-row items-center justify-center md:justify-start space-y-1 md:space-y-0 md:space-x-3 p-2 md:px-4 md:py-3 rounded-lg transition-colors flex-1 md:flex-none min-w-[60px] ${adminTab === 'users' ? 'bg-blue-600' : 'hover:bg-slate-800'}`}>
              <Users size={20} /> <span className="text-[10px] md:text-base">المستخدمين</span>
            </button>
            <button onClick={() => setAdminTab('questions')} className={`flex flex-col md:flex-row items-center justify-center md:justify-start space-y-1 md:space-y-0 md:space-x-3 p-2 md:px-4 md:py-3 rounded-lg transition-colors flex-1 md:flex-none min-w-[60px] ${adminTab === 'questions' ? 'bg-blue-600' : 'hover:bg-slate-800'}`}>
              <FileQuestion size={20} /> <span className="text-[10px] md:text-base">الأسئلة</span>
            </button>
            <button onClick={() => setAdminTab('results')} className={`flex flex-col md:flex-row items-center justify-center md:justify-start space-y-1 md:space-y-0 md:space-x-3 p-2 md:px-4 md:py-3 rounded-lg transition-colors flex-1 md:flex-none min-w-[60px] ${adminTab === 'results' ? 'bg-blue-600' : 'hover:bg-slate-800'}`}>
              <BarChart size={20} /> <span className="text-[10px] md:text-base">النتائج</span>
            </button>
            <button onClick={() => setAdminTab('analysis')} className={`flex flex-col md:flex-row items-center justify-center md:justify-start space-y-1 md:space-y-0 md:space-x-3 p-2 md:px-4 md:py-3 rounded-lg transition-colors flex-1 md:flex-none min-w-[60px] ${adminTab === 'analysis' ? 'bg-blue-600' : 'hover:bg-slate-800'}`}>
              <PieChart size={20} /> <span className="text-[10px] md:text-base">تحليل الأسئلة</span>
            </button>
            <button onClick={() => setAdminTab('settings')} className={`flex flex-col md:flex-row items-center justify-center md:justify-start space-y-1 md:space-y-0 md:space-x-3 p-2 md:px-4 md:py-3 rounded-lg transition-colors flex-1 md:flex-none min-w-[60px] ${adminTab === 'settings' ? 'bg-blue-600' : 'hover:bg-slate-800'}`}>
              <Settings size={20} /> <span className="text-[10px] md:text-base">الإعدادات</span>
            </button>
          </nav>
          <div className="hidden md:block p-4 border-t border-slate-800">
            <button onClick={logout} className="w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-red-400 hover:bg-slate-800 transition-colors">
              <LogOut size={20} /> <span>تسجيل الخروج</span>
            </button>
          </div>
          <div className="md:hidden flex items-center p-2 border-l border-slate-800">
            <button onClick={logout} className="p-2 rounded-lg text-red-400 hover:bg-slate-800 transition-colors flex flex-col items-center justify-center min-w-[60px]">
              <LogOut size={20} /> <span className="text-[10px]">تسجيل الخروج</span>
            </button>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 p-4 md:p-8 overflow-y-auto pb-24 md:pb-8">
          {/* Mobile Header */}
          <div className="md:hidden flex justify-between items-center mb-6 pb-4 border-b border-gray-200">
            <h1 className="text-xl font-bold text-gray-800">لوحة التحكم</h1>
          </div>
          {adminTab === 'dashboard' && (
            <div>
              <h1 className="text-3xl font-bold text-gray-800 mb-6">مرحباً بك في لوحة تحكم المدير</h1>
              <p className="text-gray-600">حدد خياراً من الشريط الجانبي لإدارة التطبيق.</p>
            </div>
          )}

          {adminTab === 'settings' && (
            <div className="max-w-2xl bg-white p-6 rounded-xl shadow-sm border border-gray-200">
              <h2 className="text-2xl font-bold text-gray-800 mb-6">إعدادات النظام</h2>
              {adminMessage && <p className={`text-sm mb-4 ${adminMessage.includes('error') || adminMessage.includes('فشل') ? 'text-red-500' : 'text-green-600'}`}>{adminMessage}</p>}
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">عنوان الامتحان</label>
                  <input
                    type="text"
                    value={adminExamTitle}
                    onChange={(e) => setAdminExamTitle(e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">مدة الامتحان (بالدقائق)</label>
                  <input
                    type="number"
                    value={adminDuration}
                    onChange={(e) => setAdminDuration(Number(e.target.value))}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                    min="1"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">الدرجة الافتراضية لكل سؤال</label>
                  <input
                    type="number"
                    value={adminQuestionMark}
                    onChange={(e) => setAdminQuestionMark(Number(e.target.value))}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                    min="1"
                  />
                  <p className="text-xs text-gray-500 mt-1">تغيير هذا سيؤدي إلى تحديث درجات جميع الأسئلة الحالية.</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">مجموع الدرجات النهائي للامتحان</label>
                  <input
                    type="number"
                    value={adminTotalMarks}
                    onChange={(e) => setAdminTotalMarks(Number(e.target.value))}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                    min="1"
                  />
                  <p className="text-xs text-gray-500 mt-1">سيتم احتساب النتيجة النهائية للطالب من هذا المجموع.</p>
                </div>
                <button onClick={saveSettings} className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700">
                  حفظ الإعدادات
                </button>
              </div>
            </div>
          )}

          {adminTab === 'users' && (
            <div className="space-y-6">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <h2 className="text-xl font-bold text-gray-800 mb-4">إضافة مستخدم جديد</h2>
                <form onSubmit={addUser} className="flex flex-col md:flex-row gap-4 items-start md:items-end">
                  <div className="w-full md:flex-1">
                    <label className="block text-sm font-medium text-gray-700">اسم المستخدم</label>
                    <input type="text" value={newUsername} onChange={e => setNewUsername(e.target.value)} required className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border" />
                  </div>
                  <div className="w-full md:flex-1">
                    <label className="block text-sm font-medium text-gray-700">كلمة المرور</label>
                    <input type="text" value={newPassword} onChange={e => setNewPassword(e.target.value)} required className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border" />
                  </div>
                  <div className="w-full md:w-32">
                    <label className="block text-sm font-medium text-gray-700">الدور</label>
                    <select value={newRole} onChange={e => setNewRole(e.target.value)} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border">
                      <option value="student">طالب</option>
                      <option value="admin">مدير</option>
                    </select>
                  </div>
                  <button type="submit" className="w-full md:w-auto px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 flex items-center justify-center gap-2">
                    <Plus size={16} /> إضافة
                  </button>
                </form>
              </div>
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">المعرف</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">اسم المستخدم</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">الدور</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {adminUsers.map(u => (
                      <tr key={u.id}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{u.id}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{u.username}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${u.role === 'admin' ? 'bg-purple-100 text-purple-800' : 'bg-green-100 text-green-800'}`}>
                            {u.role === 'admin' ? 'مدير' : 'طالب'}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-left text-sm font-medium">
                          <button onClick={() => deleteUser(u.id)} className="text-red-600 hover:text-red-900"><Trash2 size={18} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {adminTab === 'questions' && (
            <div className="space-y-6">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <h2 className="text-xl font-bold text-gray-800 mb-4">{editingQuestionId ? 'تعديل السؤال' : 'إضافة سؤال جديد'}</h2>
                <form onSubmit={addQuestion} className="space-y-4">
                  <div className="flex flex-col md:flex-row gap-4">
                    <div className="w-full md:w-1/4">
                      <label className="block text-sm font-medium text-gray-700">النوع</label>
                      <select value={newQType} onChange={e => {
                        setNewQType(e.target.value);
                        if (e.target.value === 'tf') {
                          setNewQOptions('صح,خطأ');
                          setNewQAnswer('صح');
                        } else if (newQType === 'tf') {
                          setNewQOptions('');
                          setNewQAnswer('');
                        }
                      }} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border">
                        <option value="mcq">اختيار من متعدد (mcq)</option>
                        <option value="tf">صح أو خطأ</option>
                        <option value="short">إجابة قصيرة</option>
                        <option value="blank">أكمل الفراغ</option>
                      </select>
                    </div>
                    <div className="w-full md:flex-1">
                      <label className="block text-sm font-medium text-gray-700">نص السؤال</label>
                      <input type="text" value={newQText} onChange={e => setNewQText(e.target.value)} required className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border" />
                    </div>
                    <div className="w-full md:w-24">
                      <label className="block text-sm font-medium text-gray-700">الدرجات</label>
                      <input type="number" value={newQMarks} onChange={e => setNewQMarks(Number(e.target.value))} required className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border" min="1" />
                    </div>
                  </div>
                  <div className="flex flex-col md:flex-row gap-4">
                    {newQType === 'mcq' && (
                      <div className="w-full md:flex-1">
                        <label className="block text-sm font-medium text-gray-700">الخيارات (مفصولة بفاصلة)</label>
                        <input type="text" value={newQOptions} onChange={e => setNewQOptions(e.target.value)} placeholder="أ,ب,ج,د" required className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border" />
                      </div>
                    )}
                    {newQType === 'tf' && (
                      <div className="w-full md:flex-1">
                        <label className="block text-sm font-medium text-gray-700">الخيارات</label>
                        <input type="text" value={newQOptions} disabled className="mt-1 block w-full rounded-md border-gray-300 shadow-sm bg-gray-100 sm:text-sm p-2 border" />
                      </div>
                    )}
                    <div className="w-full md:flex-1">
                      <label className="block text-sm font-medium text-gray-700">الإجابة الصحيحة</label>
                      {newQType === 'tf' ? (
                        <select value={newQAnswer} onChange={e => setNewQAnswer(e.target.value)} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border">
                          <option value="صح">صح</option>
                          <option value="خطأ">خطأ</option>
                        </select>
                      ) : (
                        <input type="text" value={newQAnswer} onChange={e => setNewQAnswer(e.target.value)} required className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border" />
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" className="w-full md:w-auto px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 flex items-center justify-center gap-2">
                      <Plus size={16} /> {editingQuestionId ? 'حفظ التعديلات' : 'إضافة سؤال'}
                    </button>
                    {editingQuestionId && (
                      <button type="button" onClick={cancelEditQuestion} className="w-full md:w-auto px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 flex items-center justify-center gap-2">
                        إلغاء التعديل
                      </button>
                    )}
                  </div>
                </form>
              </div>
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">المعرف</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">النوع</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">السؤال</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">الإجابة</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {adminQuestions.map(q => (
                      <tr key={q.id}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{q.id}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {q.type === 'mcq' ? 'اختيار من متعدد' : q.type === 'tf' ? 'صح أو خطأ' : q.type === 'short' ? 'إجابة قصيرة' : 'أكمل الفراغ'}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900 truncate max-w-xs">{q.question}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{q.answer}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-left text-sm font-medium flex gap-3">
                          <button onClick={() => handleEditQuestionClick(q)} className="text-blue-600 hover:text-blue-900"><Edit size={18} /></button>
                          <button onClick={() => deleteQuestion(q.id)} className="text-red-600 hover:text-red-900"><Trash2 size={18} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {adminTab === 'results' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">معرف النتيجة</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">الطالب</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">الدرجة</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {adminResults.length === 0 ? (
                    <tr><td colSpan={3} className="px-6 py-4 text-center text-gray-500">لا توجد نتائج بعد.</td></tr>
                  ) : adminResults.map(r => (
                    <tr key={r.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{r.id}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{r.username}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-blue-600">{r.score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {adminTab === 'analysis' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">السؤال</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">الإجابات الصحيحة</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">النسبة المئوية</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">أشهر الإجابات الخاطئة</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {adminAnalysis.length === 0 ? (
                    <tr><td colSpan={4} className="px-6 py-4 text-center text-gray-500">لا توجد بيانات تحليل بعد.</td></tr>
                  ) : adminAnalysis.map(a => (
                    <tr key={a.id}>
                      <td className="px-6 py-4 text-sm text-gray-900 max-w-xs">
                        <div className="font-medium">{a.question}</div>
                        <div className="text-xs text-green-600 mt-1">الإجابة الصحيحة: {a.correctAnswer}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {a.correctAnswers} / {a.totalAnswers}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-bold">
                        <div className="flex items-center gap-2">
                          <div className="w-16 bg-gray-200 rounded-full h-2 overflow-hidden">
                            <div className="bg-blue-600 h-full" style={{ width: `${a.percentage}%` }}></div>
                          </div>
                          <span>{a.percentage}%</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-red-500 italic">
                        {a.commonIncorrect || 'لا توجد'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      <div className="max-w-3xl w-full bg-white rounded-xl shadow-lg p-8">
        {view === 'login' && (
          <div className="max-w-md mx-auto">
            <h2 className="text-2xl font-bold text-center text-gray-800 mb-2">{examTitle}</h2>
            <p className="text-center text-gray-500 mb-6">الرجاء تسجيل الدخول للمتابعة</p>
            {loginError && <p className="text-red-500 text-sm mb-4 text-center">{loginError}</p>}
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">اسم المستخدم</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">كلمة المرور</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                  required
                />
              </div>
              <button
                type="submit"
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                تسجيل الدخول
              </button>
            </form>
            <div className="mt-6 text-sm text-gray-500 bg-gray-100 p-4 rounded-lg">
              <p className="font-semibold mb-2">حسابات تجريبية:</p>
              <ul className="space-y-1">
                <li><span className="font-medium text-gray-700">مدير:</span> admin / admin123</li>
                <li><span className="font-medium text-gray-700">طالب:</span> student1 / 123</li>
              </ul>
            </div>
          </div>
        )}

        {view === 'exam' && (
          <div>
            <div className="flex justify-between items-center mb-6 pb-4 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-800">{examTitle}</h2>
              <div className={`px-4 py-2 rounded-full font-mono font-bold text-lg ${timeLeft !== null && timeLeft < 60 ? 'bg-red-100 text-red-600 animate-pulse' : 'bg-blue-100 text-blue-600'}`}>
                {timeLeft !== null ? formatTime(timeLeft) : '--:--'}
              </div>
            </div>
            <div className="mb-6 bg-gray-100 rounded-full h-4 overflow-hidden">
              <div 
                className="bg-blue-500 h-full transition-all duration-300" 
                style={{ width: `${(Object.keys(answers).length / Math.max(questions.length, 1)) * 100}%` }}
              ></div>
            </div>
            <p className="text-center text-sm text-gray-600 mb-6 font-medium">
              تمت الإجابة على {Object.keys(answers).length} من {questions.length} سؤال
            </p>
            {submitError && <p className="text-red-500 text-sm mb-4 text-center">{submitError}</p>}
            <form onSubmit={handleManualSubmit} className="space-y-8">
              <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
                <label className="block text-sm font-medium text-blue-900 mb-2">رفع صورة (مطلوب قبل الإرسال)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                  className="block w-full text-sm text-gray-500 file:ml-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700"
                  required
                />
              </div>

              <div className="space-y-8 max-h-[60vh] overflow-y-auto pl-4 custom-scrollbar">
                {currentQuestions.map((q, index) => (
                  <div key={q.id} className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                    <p className="font-medium text-lg text-gray-800 mb-4">
                      <span className="text-blue-600 font-bold ml-2">س{indexOfFirstQuestion + index + 1}.</span> 
                      {q.question} 
                      <span className="mr-2 text-sm text-gray-500 font-normal bg-gray-100 px-2 py-1 rounded-full">{q.marks} درجات</span>
                    </p>
                    {q.type === 'mcq' || q.type === 'tf' ? (
                      <div className="space-y-3 pr-6">
                        {q.options.split(',').map((opt, i) => (
                          <label key={i} className="flex items-center space-x-3 p-3 rounded-lg border border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors">
                            <input
                              type="radio"
                              name={`q${q.id}`}
                              value={opt}
                              checked={answers[q.id] === opt}
                              onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                              className="h-5 w-5 text-blue-600 focus:ring-blue-500 border-gray-300"
                              required
                            />
                            <span className="text-gray-700 text-base">{opt}</span>
                          </label>
                        ))}
                      </div>
                    ) : (
                      <div className="pr-6">
                        <input
                          type="text"
                          value={answers[q.id] || ''}
                          onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                          placeholder="اكتب إجابتك هنا..."
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-base p-3 border"
                          required
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="pt-6 border-t border-gray-200 flex flex-col space-y-4">
                {totalPages > 1 && (
                  <div className="flex justify-between items-center mb-4">
                    <button
                      type="button"
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      disabled={currentPage === 1}
                      className="py-2 px-6 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      السابق
                    </button>
                    <span className="text-sm font-medium text-gray-600">
                      صفحة {currentPage} من {totalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                      disabled={currentPage === totalPages}
                      className="py-2 px-6 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      التالي
                    </button>
                  </div>
                )}
                <button
                  type="submit"
                  className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-lg font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-colors"
                >
                  إرسال الامتحان
                </button>
              </div>
            </form>
          </div>
        )}

        {view === 'result' && (
          <div className="text-center py-12">
            <h2 className="text-4xl font-bold text-gray-800 mb-8">نتيجة الامتحان</h2>
            <div className="bg-blue-50 rounded-full h-48 w-48 flex flex-col items-center justify-center mx-auto mb-8 shadow-inner border-4 border-blue-100">
              <span className="text-5xl font-bold text-blue-600">{score}</span>
              <span className="text-xl text-blue-400 mt-2">من {totalMarks}</span>
            </div>
            <p className="text-xl text-gray-600 mb-12">تم تسجيل مجموع درجاتك بنجاح.</p>
            <button
              onClick={logout}
              className="w-full max-w-sm mx-auto flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-lg font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              العودة لتسجيل الدخول
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
