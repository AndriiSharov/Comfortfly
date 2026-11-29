import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  MessageCircle, X, Send, Sparkles, RotateCcw, MapPin, Luggage,
  ShieldCheck, AlertTriangle, UserCheck, Building2, KeyRound
} from 'lucide-react';

export default function AiChatWidget({
  token,
  theme = 'light',
  visible = true,
  onNavigatePoi,
  onTrackLuggage,
  onOpenTab,
  onOpenSos
}) {
  const { t, i18n } = useTranslation();
  const STARTER_PROMPTS = t('aiChat.starterPrompts', { returnObjects: true });
  const isDark = theme === 'dark';
  const [open, setOpen] = useState(false);
  const [rendered, setRendered] = useState(false);
  const [closing, setClosing] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [needsKeySetup, setNeedsKeySetup] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState('');
  const [keyBusy, setKeyBusy] = useState(false);
  const [keyMsg, setKeyMsg] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: t('aiChat.welcomeMessage'),
      actions: []
    }
  ]);

  const scrollEndRef = useRef(null);

  useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
    } else if (rendered) {
      setClosing(true);
      const t = setTimeout(() => {
        setRendered(false);
        setClosing(false);
      }, 210);
      return () => clearTimeout(t);
    }
  }, [open, rendered]);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, busy]);

  const sendMessage = async textOverride => {
    const text = (textOverride ?? input).trim();
    if (!text || busy) return;

    const nextMessages = [...messages, { role: 'user', content: text }];
    setMessages(nextMessages);
    setInput('');
    setBusy(true);

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          messages: nextMessages.map(m => ({ role: m.role, content: m.content })),
          language: i18n.language
        })
      });
      const data = await res.json();
      if (data.needsKey) setNeedsKeySetup(true);
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: data.reply || t('aiChat.noResponse'),
          actions: data.actions || []
        }
      ]);
    } catch {
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: t('aiChat.connectionError'),
          actions: []
        }
      ]);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveServerKey = async e => {
    e.preventDefault();
    const cleaned = apiKeyDraft.trim();
    if (!cleaned || keyBusy) return;
    setKeyBusy(true);
    setKeyMsg('');
    try {
      const res = await fetch('/api/ai/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          cleaned.includes('PERUN_API_KEY=') ? { envText: cleaned } : { apiKey: cleaned }
        )
      });
      const data = await res.json();
      if (!res.ok) {
        setKeyMsg(data.error || t('aiChat.couldNotSaveKey'));
      } else {
        setNeedsKeySetup(false);
        setApiKeyDraft('');
        const lastQuestion = [...messages].reverse().find(m => m.role === 'user')?.content;
        if (lastQuestion) {
          setMessages(prev => [
            ...prev,
            { role: 'assistant', content: t('aiChat.keySavedAnswering'), actions: [] }
          ]);
          setBusy(true);
          try {
            const headers = { 'Content-Type': 'application/json' };
            if (token) headers.Authorization = `Bearer ${token}`;
            const retryRes = await fetch('/api/ai/chat', {
              method: 'POST',
              headers,
              body: JSON.stringify({
                messages: messages.map(m => ({ role: m.role, content: m.content })),
                language: i18n.language
              })
            });
            const retryData = await retryRes.json();
            if (retryData.needsKey) setNeedsKeySetup(true);
            setMessages(prev => [
              ...prev,
              {
                role: 'assistant',
                content: retryData.reply || t('aiChat.ready'),
                actions: retryData.actions || []
              }
            ]);
          } finally {
            setBusy(false);
          }
        } else {
          setMessages(prev => [
            ...prev,
            {
              role: 'assistant',
              content: t('aiChat.keySavedLive'),
              actions: []
            }
          ]);
        }
      }
    } catch {
      setKeyMsg(t('aiChat.networkErrorSavingKey'));
    } finally {
      setKeyBusy(false);
    }
  };

  const handleActionClick = action => {
    if (action.type === 'map' && action.poi) {
      onNavigatePoi?.(action.poi);
      return;
    }
    if (action.type === 'luggage') {
      onTrackLuggage?.(action.query || '');
      return;
    }
    if (action.type === 'flights') {
      onOpenTab?.('flights');
      return;
    }
    if (action.type === 'passport') {
      onOpenTab?.('passport');
      return;
    }
    if (action.type === 'cabinet') {
      onOpenTab?.('cabinet');
      return;
    }
    if (action.type === 'terminals') {
      onOpenTab?.('terminals');
      return;
    }
    if (action.type === 'lost-found') {
      onOpenTab?.('lost-found');
      return;
    }
    if (action.type === 'sos') {
      onOpenSos?.();
    }
  };

  const actionIcon = type => {
    if (type === 'map') return MapPin;
    if (type === 'luggage') return Luggage;
    if (type === 'passport') return ShieldCheck;
    if (type === 'sos') return AlertTriangle;
    if (type === 'cabinet') return UserCheck;
    return Building2;
  };

  return (
    <div
      className={`fixed bottom-5 right-5 z-[85] flex flex-col items-end gap-3 transition-all duration-500 ${
        visible || open
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-6 pointer-events-none'
      }`}
    >
      {/* Chat Drawer Window */}
      {rendered && (
        <div
          className={`w-[calc(100vw-24px)] sm:w-[400px] h-[540px] max-h-[80vh] bg-white rounded-2xl shadow-2xl border border-[#dedad0] flex flex-col overflow-hidden ${
            closing ? 'cf-ai-panel-close' : 'cf-ai-panel-open'
          }`}
        >
          {/* Header */}
          <div className="bg-[#081f5c] text-white px-4 py-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-[#1a3a58] border border-white/15 flex items-center justify-center shadow">
                <svg viewBox="0 0 36 34" className="w-6 h-5" fill="none" aria-hidden="true">
                  <path
                    d="M4 29.5L29.5 3.5C30.1 2.9 31.1 3.3 30.9 4.2L27.5 22H29.4C30.0 22 30.3 22.7 29.8 23.2L23.5 29.8C23.1 30.2 22.6 30.4 22.0 30.4H4.6C3.9 30.4 3.5 29.9 4 29.5Z"
                    fill="#f4f7fb"
                  />
                  <rect x="14" y="21.5" width="7.5" height="2.4" rx="0.5" fill="#1a3a58" />
                </svg>
              </div>
              <div>
                <div className="font-display font-bold text-sm leading-tight flex items-center gap-1.5">
                  <span>Comfortfly AI</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                </div>
                <div className="text-[10px] text-sky-200/85">{t('aiChat.subtitle')}</div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() =>
                  setMessages([
                    {
                      role: 'assistant',
                      content: t('aiChat.chatCleared'),
                      actions: []
                    }
                  ])
                }
                title={t('aiChat.resetConversation')}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={() => setOpen(false)}
                title={t('aiChat.closeChat')}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Stream */}
          <div className={`flex-1 overflow-y-auto p-4 space-y-3 ${isDark ? 'bg-[#0f2033]' : 'bg-slate-50'}`}>
            {messages.map((m, idx) => (
              <div key={idx} className={`cf-ai-msg-in flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-[#081f5c] text-white rounded-br-sm'
                      : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                  }`}
                >
                  {m.content}
                </div>

                {/* Action Shortcut Buttons */}
                {m.role === 'assistant' && m.actions?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-1.5 max-w-[90%]">
                    {m.actions.map((act, aIdx) => {
                      const Icon = actionIcon(act.type);
                      return (
                        <button
                          key={aIdx}
                          onClick={() => handleActionClick(act)}
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 shadow-sm border transition cursor-pointer ${
                            act.type === 'sos'
                              ? 'bg-red-50 hover:bg-red-100 text-red-700 border-red-200'
                              : 'bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-200'
                          }`}
                        >
                          <Icon className="w-3 h-3" />
                          <span>{act.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}

            {/* Quick Starter Chips when conversation is fresh */}
            {messages.length === 1 && !busy && (
              <div className="pt-1 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{t('aiChat.tryAsking')}</div>
                <div className="flex flex-col gap-1.5">
                  {STARTER_PROMPTS.map(sp => (
                    <button
                      key={sp}
                      onClick={() => sendMessage(sp)}
                      className="text-left px-3 py-2 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-xs font-medium text-slate-700 transition cursor-pointer"
                    >
                      {sp}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {busy && (
              <div className="flex items-start">
                <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs text-slate-500 flex items-center gap-2 shadow-sm">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600 animate-spin" />
                  <span>{t('aiChat.checkingData')}</span>
                </div>
              </div>
            )}

            {needsKeySetup && (
              <form
                onSubmit={handleSaveServerKey}
                className="p-3 rounded-2xl bg-amber-50 border border-amber-200 space-y-2 text-xs"
              >
                <div className="font-bold text-amber-800 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{t('aiChat.activateKey')}</span>
                </div>
                <p className="text-[11px] text-amber-700 leading-snug">
                  {t('aiChat.pasteKeyDesc')}
                </p>
                <div className="flex items-center gap-1.5">
                  <input
                    type="password"
                    value={apiKeyDraft}
                    onChange={e => setApiKeyDraft(e.target.value)}
                    placeholder="sk-... or PERUN_API_KEY=sk-..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-xs outline-none"
                  />
                  <button
                    type="submit"
                    disabled={keyBusy || !apiKeyDraft.trim()}
                    className="px-3 py-1.5 rounded-lg bg-[#10253a] text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    {keyBusy ? '...' : t('aiChat.save')}
                  </button>
                </div>
                {keyMsg && <div className="text-[11px] text-red-600 font-semibold">{keyMsg}</div>}
              </form>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={e => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder={t('aiChat.inputPlaceholder')}
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-100 focus:bg-white border border-transparent focus:border-blue-500 text-xs sm:text-sm outline-none transition"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="w-10 h-10 rounded-xl bg-[#081f5c] hover:bg-[#14327a] disabled:opacity-40 text-white flex items-center justify-center transition cursor-pointer shrink-0"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Lower-Right Corner Floating AI Chat Launcher */}
      <button
        onClick={() => setOpen(v => !v)}
        aria-label="Toggle Comfortfly AI Chat"
        className="group inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#081f5c] hover:bg-[#14327a] text-white shadow-lg border border-white/15 active:scale-95 transition cursor-pointer"
      >
        <div className="relative flex items-center justify-center">
          {open ? (
            <X className="w-4 h-4 text-[#c9994a]" />
          ) : (
            <MessageCircle className="w-4 h-4 text-[#c9994a]" />
          )}
          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#2b6e5b] border border-[#081f5c]" />
        </div>
        <span className="font-display font-semibold text-xs sm:text-sm tracking-tight pr-0.5">
          {open ? t('aiChat.closeAi') : t('aiChat.comfortflyAi')}
        </span>
      </button>
    </div>
  );
}
