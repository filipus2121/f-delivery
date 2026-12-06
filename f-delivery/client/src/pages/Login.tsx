import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Lock, UserRound, ChevronDown } from 'lucide-react';
import { useAuth, useToast } from '../context';
import { Logo } from '../components/ui';
import { DEMO_ACCOUNTS } from '../lib';

const HOME: Record<string, string> = { customer: '/', courier: '/courier', company: '/company/orders', admin: '/admin' };

export default function Login() {
  const { login } = useAuth();
  const { toast } = useToast();
  const nav = useNavigate();
  const [loginName, setLoginName] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  const submit = async (e?: React.FormEvent, l = loginName, p = password) => {
    e?.preventDefault();
    if (!l || !p) return toast('Введите логин и пароль', 'error');
    setLoading(true);
    try {
      const user = await login(l.trim(), p);
      toast(`С возвращением, ${user.name}!`, 'success');
      nav(HOME[user.role] ?? '/', { replace: true });
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-gradient-to-b from-brand-500 via-brand-500 to-[#FF7A5C]">
      <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-8 pt-[max(48px,env(safe-area-inset-top))]">
        <div className="flex flex-col items-center text-white">
          <div className="animate-pop rounded-[28px] bg-white/15 p-4 backdrop-blur-sm">
            <Logo size={64} withText={false} />
          </div>
          <h1 className="mt-5 text-[30px] font-extrabold tracking-tight">
            F<span className="text-white/70">.</span>Доставка
          </h1>
          <p className="mt-1.5 text-[14.5px] text-white/85">Еда и товары для RP-проекта FRP</p>
        </div>

        <form onSubmit={submit} className="mt-9 rounded-3xl bg-white p-5 shadow-2xl">
          <h2 className="text-[19px] font-bold">Вход в аккаунт</h2>
          <p className="mt-0.5 text-[13px] text-ink-500">Аккаунты выдаёт администратор проекта.</p>

          <label className="label mt-5">Логин</label>
          <div className="relative">
            <UserRound size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-300" />
            <input
              className="input pl-10"
              placeholder="Ваш логин"
              autoCapitalize="none"
              autoCorrect="off"
              value={loginName}
              onChange={(e) => setLoginName(e.target.value)}
            />
          </div>

          <label className="label mt-3">Пароль</label>
          <div className="relative">
            <Lock size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-300" />
            <input
              className="input px-10"
              type={show ? 'text' : 'password'}
              placeholder="Ваш пароль"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-ink-300 hover:text-ink-500">
              {show ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>

          <button className="btn-primary mt-5 w-full py-3.5 text-[15px]" disabled={loading}>
            {loading ? <Loader2 size={18} className="animate-spin" /> : 'Войти'}
          </button>

          <button
            type="button"
            onClick={(e) => submit(e, 'ivan', 'ivan12345')}
            disabled={loading}
            className="mt-2.5 w-full rounded-xl bg-ink-100 py-3 text-[14px] font-semibold text-ink-700 transition hover:bg-gray-200"
          >
            Войти как демо-заказчик
          </button>

          <button type="button" onClick={() => setDemoOpen((v) => !v)} className="mt-3 flex w-full items-center justify-center gap-1 text-[12.5px] font-medium text-ink-500">
            Тестовые аккаунты <ChevronDown size={14} className={demoOpen ? 'rotate-180 transition' : 'transition'} />
          </button>
          {demoOpen && (
            <div className="mt-2 divide-y divide-ink-100 rounded-xl bg-ink-100/50 text-[12.5px]">
              {DEMO_ACCOUNTS.map((a) => (
                <button
                  key={a.login}
                  type="button"
                  onClick={(e) => submit(e, a.login, a.password)}
                  className="flex w-full items-center justify-between px-3 py-2 hover:bg-white"
                >
                  <span className="font-semibold">{a.role}</span>
                  <span className="text-ink-500">
                    {a.login} / {a.password}
                  </span>
                </button>
              ))}
            </div>
          )}
        </form>

        <p className="mt-auto pt-6 text-center text-[11.5px] leading-relaxed text-white/70">
          Нет аккаунта? Обратитесь к администратору FRP в Discord.
          <br />
          Регистрация в приложении недоступна.
        </p>
      </div>
    </div>
  );
}
