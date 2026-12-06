import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellOff, CheckCheck, Bike, Wallet, Star, Inbox } from 'lucide-react';
import { useNotif } from '../context';
import { PageHeader, EmptyState } from '../components/ui';
import { timeAgo } from '../lib';

const ICONS: Record<string, React.ReactNode> = {
  order: <Bike size={16} />,
  money: <Wallet size={16} />,
  review: <Star size={16} />,
  info: <Inbox size={16} />,
};

export default function Notifications() {
  const { items, unread, refresh, markAllRead } = useNotif();
  const nav = useNavigate();

  useEffect(() => {
    const t = setTimeout(() => markAllRead(), 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="pb-6">
      <PageHeader
        title="Уведомления"
        subtitle={unread > 0 ? `${unread} новых` : 'Все прочитаны'}
        right={
          <button onClick={() => { markAllRead(); refresh(); }} className="rounded-full bg-white p-2.5 shadow-card">
            <CheckCheck size={17} />
          </button>
        }
      />
      <div className="px-4 pt-1">
        {items.length === 0 ? (
          <EmptyState icon={<BellOff size={26} />} title="Уведомлений нет" text="Здесь появятся статусы заказов, пополнения и другие события." />
        ) : (
          <div className="card divide-y divide-ink-100/70">
            {items.map((n) => (
              <button
                key={n.id}
                onClick={() => n.link && nav(n.link)}
                className={`flex w-full items-start gap-3 p-3.5 text-left transition active:bg-ink-100/40 ${!n.read ? 'bg-brand-50/40' : ''}`}
              >
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-brand-500 shadow-card">
                  {ICONS[n.kind] ?? <Bell size={16} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className={`text-[13.5px] ${n.read ? 'font-medium' : 'font-bold'}`}>{n.title}</span>
                    {!n.read && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />}
                  </span>
                  {n.body && <span className="mt-0.5 block text-[12px] leading-snug text-ink-500">{n.body}</span>}
                  <span className="mt-0.5 block text-[10.5px] text-ink-300">{timeAgo(n.createdAt)}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
