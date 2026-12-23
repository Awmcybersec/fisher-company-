import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, ChevronLeft, MessageSquare, Send } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';
import { EmptyState } from '../components/common/CommonUI';
import { formatRelativeTime } from '../utils/image';

export const MessagesScreen: React.FC = () => {
  const { db, currentUser, selectedId, lang, sendMessage, markConversationRead } = useApp();
  const [activeConvId, setActiveConvId] = useState<string | null>(selectedId);
  const [draft, setDraft] = useState('');

  const myConvs = currentUser
    ? db.conversations
        .filter((c) => c.participantIds.includes(currentUser.id))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    : [];

  useEffect(() => {
    if (selectedId) setActiveConvId(selectedId);
    else if (!activeConvId && myConvs.length > 0 && window.innerWidth >= 1024) {
      setActiveConvId(myConvs[0].id);
    }
  }, [selectedId, activeConvId, myConvs]);

  useEffect(() => {
    if (activeConvId) markConversationRead(activeConvId);
  }, [activeConvId, markConversationRead, db.messages.length]);

  if (!currentUser) return null;

  const activeConv = myConvs.find((c) => c.id === activeConvId) ?? null;
  const activeMessages = activeConv
    ? db.messages.filter((m) => m.conversationId === activeConv.id)
    : [];
  const otherParticipant = activeConv
    ? db.users.find((u) => u.id === activeConv.participantIds.find((id) => id !== currentUser.id))
    : null;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !draft.trim()) return;
    sendMessage(activeConv.id, draft);
    setDraft('');
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-[#073B5C]">{t(lang, 'navMessages')}</h1>

      <div className="overflow-hidden rounded-3xl border border-[#DCE6EC] bg-white lg:grid lg:min-h-[540px] lg:grid-cols-12">
        {/* Conversation List */}
        <div
          className={`border-b border-[#DCE6EC] lg:col-span-4 lg:border-b-0 lg:border-r ${
            activeConv ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="border-b border-[#DCE6EC] px-4 py-3">
            <p className="text-xs font-semibold text-[#4A6577]">{t(lang, 'conversationsTitle')}</p>
          </div>
          {myConvs.length === 0 ? (
            <div className="p-6 text-sm text-[#4A6577]">{t(lang, 'selectConversation')}</div>
          ) : (
            <div className="divide-y divide-[#DCE6EC]">
              {myConvs.map((c) => {
                const other = db.users.find((u) => u.id === c.participantIds.find((id) => id !== currentUser.id));
                const convMsgs = db.messages.filter((m) => m.conversationId === c.id);
                const last = convMsgs[convMsgs.length - 1];
                const unread = convMsgs.filter((m) => !m.readBy.includes(currentUser.id)).length;
                const active = c.id === activeConv?.id;

                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveConvId(c.id)}
                    className={`flex w-full flex-col gap-1 p-4 text-left transition-colors cursor-pointer ${
                      active ? 'bg-[#F4F8FA]' : 'hover:bg-[#F4F8FA]/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-[#073B5C]">
                        {other?.businessName ?? 'Partner'}
                      </span>
                      <span className="text-[11px] text-[#4A6577] shrink-0">
                        {formatRelativeTime(c.updatedAt)}
                      </span>
                    </div>
                    <p className="truncate text-xs font-medium text-[#087EAA]">{c.subject}</p>
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs text-[#4A6577]">
                        {last?.body ?? (lang === 'so' ? 'Fariin cusub...' : 'Start chatting...')}
                      </p>
                      {unread > 0 && (
                        <span className="font-mono text-[11px] font-bold text-[#087EAA] tabular-nums">
                          {unread}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Chat */}
        <div className={`flex flex-col lg:col-span-8 ${activeConv ? 'flex min-h-[460px]' : 'hidden lg:flex'}`}>
          {!activeConv ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-[#4A6577]">
              <MessageSquare className="h-8 w-8 text-[#087EAA]/50" />
              <p className="mt-2 text-sm">{t(lang, 'selectConversation')}</p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b border-[#DCE6EC] px-4 py-3">
                <button
                  type="button"
                  onClick={() => setActiveConvId(null)}
                  className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg text-[#073B5C] hover:bg-[#F4F8FA] cursor-pointer"
                  aria-label={t(lang, 'back')}
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#073B5C]">
                    {otherParticipant?.businessName ?? 'Partner'}
                  </p>
                  <p className="truncate text-xs text-[#4A6577]">{activeConv.subject}</p>
                </div>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto bg-[#F4F8FA]/60 p-4">
                {activeMessages.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#4A6577]">
                    {lang === 'so' ? 'Dir fariintaada koowaad.' : 'Send the first message below.'}
                  </p>
                ) : (
                  activeMessages.map((m) => {
                    const isMe = m.senderId === currentUser.id;
                    return (
                      <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                            isMe
                              ? 'bg-[#073B5C] text-white'
                              : 'border border-[#DCE6EC] bg-white text-[#073B5C]'
                          }`}
                        >
                          <p>{m.body}</p>
                          <p
                            className={`mt-1 text-[10px] ${
                              isMe ? 'text-white/70' : 'text-[#4A6577]'
                            }`}
                          >
                            {formatRelativeTime(m.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-[#DCE6EC] bg-white p-3">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={t(lang, 'typeMessage')}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#DCE6EC] bg-[#F4F8FA] px-4 text-sm focus:border-[#087EAA] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#087EAA] px-4 text-white hover:bg-[#066387] disabled:opacity-40 cursor-pointer"
                  aria-label={t(lang, 'send')}
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export const NotificationsScreen: React.FC = () => {
  const { db, currentUser, lang, markNotificationRead, markAllNotificationsRead, navigate } = useApp();
  if (!currentUser) return null;

  const items = db.notifications
    .filter((n) => n.userId === currentUser.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-[#073B5C]">{t(lang, 'navAlerts')}</h1>
        {items.some((n) => !n.read) && (
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DCE6EC] bg-white px-3.5 text-xs font-semibold text-[#073B5C] hover:bg-[#F4F8FA] cursor-pointer"
          >
            <CheckCheck className="h-4 w-4 text-[#087EAA]" />
            {t(lang, 'markRead')}
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState icon={<Bell className="h-6 w-6" />} title={t(lang, 'noNotifications')} />
      ) : (
        <div className="divide-y divide-[#DCE6EC] overflow-hidden rounded-2xl border border-[#DCE6EC] bg-white">
          {items.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                markNotificationRead(n.id);
                if (n.targetScreen) navigate(n.targetScreen, n.targetId ?? null);
              }}
              className={`flex w-full items-start justify-between gap-4 p-4 text-left transition-colors hover:bg-[#F4F8FA] cursor-pointer ${
                n.read ? 'opacity-75' : 'bg-[#087EAA]/[0.03]'
              }`}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#073B5C]">
                  {lang === 'so' ? n.titleSo : n.titleEn}
                  {!n.read && (
                    <span className="ml-2 text-xs font-semibold text-[#087EAA]">
                      {lang === 'so' ? 'Cusub' : 'New'}
                    </span>
                  )}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#4A6577]">
                  {lang === 'so' ? n.bodySo : n.bodyEn}
                </p>
              </div>
              <span className="shrink-0 text-[11px] text-[#4A6577]">
                {formatRelativeTime(n.createdAt)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
