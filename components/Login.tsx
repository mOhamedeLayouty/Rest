
import React, { useState } from 'react';
import { Landmark, Lock, User, ArrowRight, ShieldCheck, Info } from 'lucide-react';
import { login } from '../api';
import { AppUser } from '../types';

interface Props {
  onLogin: (user: AppUser) => void;
}

const Login: React.FC<Props> = ({ onLogin }) => {
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // مسح الخطأ عند البدء في الكتابة
  const handleInputChange = (setter: React.Dispatch<React.SetStateAction<string>>, value: string) => {
    setter(value);
    if (error) setError('');
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    login(username, pin)
      .then((user) => onLogin(user))
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'فشل تسجيل الدخول');
        setLoading(false);
      });
  };

  return (
    <div className="min-h-screen bg-[#F0F2F5] flex items-center justify-center p-6 relative overflow-hidden">
      {/* عناصر ديكورية للخلفية */}
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-blue-500/10 rounded-full blur-[120px] -mr-64 -mt-64 animate-pulse"></div>
      <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-indigo-500/10 rounded-full blur-[120px] -ml-64 -mb-64 animate-pulse"></div>

      <div className="w-full max-w-md bg-white rounded-[3.5rem] p-12 shadow-2xl relative z-10 border border-white/20 animate-in fade-in zoom-in duration-500">
        <div className="flex flex-col items-center mb-10 text-center">
          <div className="bg-blue-600 p-6 rounded-[2.2rem] text-white shadow-2xl shadow-blue-600/30 mb-6">
            <Landmark size={48} />
          </div>
          <h1 className="text-4xl font-black text-[#1E293B] mb-2 tracking-tight">خالد Pro</h1>
          <p className="text-slate-400 font-bold text-sm">نظام الإدارة الشامل للمطاعم</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div className="space-y-2">
            <div className="flex justify-between items-center px-4">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">اسم المستخدم</label>
            </div>
            <div className="relative">
              <User className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-300" size={20} />
              <input
                type="text"
                value={username}
                onChange={e => handleInputChange(setUsername, e.target.value)}
                className="w-full pr-14 pl-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-black text-slate-700 outline-none focus:ring-4 focus:ring-blue-500/10 transition-all shadow-inner"
                placeholder="أدخل اسم المستخدم"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center px-4">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">رمز الدخول (PIN)</label>
            </div>
            <div className="relative">
              <Lock className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-300" size={20} />
              <input
                type="password"
                value={pin}
                onChange={e => handleInputChange(setPin, e.target.value)}
                className="w-full pr-14 pl-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-black text-slate-700 outline-none focus:ring-4 focus:ring-blue-500/10 transition-all shadow-inner tracking-[0.5em]"
                placeholder="****"
                maxLength={32}
                required
              />
            </div>
          </div>

          {error && (
            <div className="bg-rose-50 text-rose-600 p-4 rounded-2xl text-[11px] font-black flex items-center gap-3 border border-rose-100 animate-in shake duration-300">
              <ShieldCheck size={18} />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className={`w-full py-5 rounded-[1.8rem] bg-blue-600 text-white font-black text-lg shadow-2xl shadow-blue-600/20 flex items-center justify-center gap-3 transition-all hover:bg-blue-700 active:scale-95 ${loading ? 'opacity-70 cursor-wait' : ''}`}
          >
            {loading ? 'جاري التحقق...' : (
              <>
                تسجيل الدخول <ArrowRight size={22} className="rotate-180" />
              </>
            )}
          </button>
        </form>

        <div className="mt-12 text-center">
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex items-start gap-3 text-right mb-6">
            <Info className="text-blue-500 shrink-0 mt-0.5" size={16} />
            <div className="space-y-1">
              <p className="text-[10px] font-black text-slate-600">تنبيه أمني:</p>
              <p className="text-[9px] font-bold text-slate-400 leading-relaxed">
                لا توجد حسابات افتراضية في الواجهة. <br/>
                استخدم حسابات منشأة من الخادم فقط.
              </p>
            </div>
          </div>
          <p className="text-[9px] font-black text-slate-300 uppercase tracking-[0.3em]">نسخة العرض v2.1.0 • تم التطوير بواسطة خالد</p>
        </div>
      </div>
    </div>
  );
};

export default Login;
