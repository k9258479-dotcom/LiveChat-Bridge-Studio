import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Headphones,
  Headset,
  MessageSquare,
  MoreHorizontal,
  RotateCcw,
  Send,
  ShieldCheck,
  User,
} from 'lucide-react';
import { Campaign, MetaAttribution } from '../types';
import { buildDestinationUrlWithParams } from '../lib/attribution';

interface CustomerSupportViewProps {
  campaign: Campaign;
  attribution: MetaAttribution;
  isPreviewMode: boolean;
  isCrawlerShielded?: boolean;
  onExitPreview?: () => void;
  onCtaClick: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  onNotify?: (msg: string) => void;
}

interface RenderedMessage {
  id: string;
  sender: 'agent' | 'visitor';
  text: string;
  includeLink?: boolean;
}

export const CustomerSupportView: React.FC<CustomerSupportViewProps> = ({
  campaign,
  attribution,
  isPreviewMode,
  isCrawlerShielded = false,
  onExitPreview,
  onCtaClick,
}) => {
  const shielded = Boolean(isCrawlerShielded && !isPreviewMode);
  const [messages, setMessages] = useState<RenderedMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [quickInput, setQuickInput] = useState('');
  const [replayTrigger, setReplayTrigger] = useState(0);
  const [timeLabel] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const brandColor = campaign.brandColor || '#1D5CE6';
  const finalDestUrl = buildDestinationUrlWithParams(campaign.redirectUrl, attribution);

  useEffect(() => {
    document.title = `${campaign.brandName || 'Customer Support'} — Live Assistance`;
  }, [campaign.brandName]);

  useEffect(() => {
    const timers: number[] = [];
    const bubbles = shielded
      ? [{ text: 'Hello. How may I help you today?', includeLink: false }]
      : Array.isArray(campaign.bubbles) && campaign.bubbles.length > 0
      ? campaign.bubbles
      : [{ text: 'Hello. How may I help you?', includeLink: false }];

    setMessages([]);
    setIsTyping(false);

    let delayAccumulator = 0;
    const stepDelay = 700;

    bubbles.forEach((b, index) => {
      const showTypingTimer = window.setTimeout(() => {
        setIsTyping(true);
      }, delayAccumulator);
      timers.push(showTypingTimer);

      delayAccumulator += stepDelay;

      const showMsgTimer = window.setTimeout(() => {
        setIsTyping(false);
        setMessages((prev) => [
          ...prev,
          {
            id: `agent-init-${index}-${Date.now()}`,
            sender: 'agent',
            text: b.text,
            includeLink: !shielded && Boolean(b.includeLink),
          },
        ]);
      }, delayAccumulator);
      timers.push(showMsgTimer);

      delayAccumulator += 220;
    });

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [campaign.id, campaign.bubbles, replayTrigger, shielded]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, isTyping]);

  const handleVisitorSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickInput.trim();
    if (!trimmed) return;

    setQuickInput('');
    setMessages((prev) => [
      ...prev,
      { id: `visitor-${Date.now()}`, sender: 'visitor', text: trimmed },
    ]);

    window.setTimeout(() => {
      setIsTyping(true);
      window.setTimeout(() => {
        setIsTyping(false);
        const reply = shielded
          ? 'Thank you for your message. A support agent will review your inquiry shortly.'
          : `Thank you for reaching out! Please tap the "${
              campaign.ctaLabel || 'Get App'
            }" button below to continue with our specialist.`;
        setMessages((prev) => [
          ...prev,
          { id: `agent-reply-${Date.now()}`, sender: 'agent', text: reply },
        ]);
      }, 650);
    }, 220);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white">
      {isPreviewMode && (
        <div className="bg-slate-900 text-white px-5 py-2.5 text-xs flex items-center justify-between gap-4 sticky top-0 z-40 border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-semibold text-emerald-400 whitespace-nowrap">Live Preview</span>
            <span className="text-slate-400 hidden sm:inline truncate">
              Exact customer view rendered for visitors opening your generated link.
            </span>
          </div>
          <button
            type="button"
            onClick={onExitPreview}
            className="px-3.5 py-1.5 rounded-lg bg-white text-slate-900 font-semibold hover:bg-slate-100 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </button>
        </div>
      )}

      {/* Clean Top Navigation */}
      <header className="w-full bg-white border-b border-slate-200/80 px-6 sm:px-10 py-3.5 flex items-center justify-between gap-8">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <div
            className="w-8 h-8 rounded-lg text-white flex items-center justify-center"
            style={{ backgroundColor: brandColor }}
          >
            <MessageSquare className="w-4 h-4" />
          </div>
          <span className="font-display font-bold text-slate-900 text-base tracking-tight">
            {campaign.brandName || 'Customer Support'}
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600 whitespace-nowrap shrink-0">
          <span className="font-medium text-slate-700">Support Online 24/7</span>
        </div>
      </header>

      {/* Main Split-Screen Support Layout */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-2 items-stretch">
        {/* Left Column: Hero Messaging */}
        <section className="flex flex-col justify-center px-6 sm:px-14 lg:px-20 py-12 lg:py-16 bg-white">
          <div className="max-w-md mx-auto lg:mx-0">
            <div
              className="w-12 h-12 rounded-2xl text-white flex items-center justify-center shadow-sm mb-6"
              style={{ backgroundColor: brandColor }}
            >
              <Headphones className="w-6 h-6" />
            </div>
            <p className="text-xs font-semibold tracking-wider text-slate-500 mb-2">
              {campaign.eyebrow || 'Chat with our support team'}
            </p>
            <h1
              className="font-display text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight mb-4"
              style={{ textWrap: 'balance' }}
            >
              {campaign.headline || 'Hello!'}
            </h1>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              {campaign.subtext ||
                'Get instant, personalized support with our live chat desk. Tap the button in the chat window to connect with our team or access the official app.'}
            </p>

            {/* Clean unboxed trust metadata */}
            <div className="mt-8 pt-6 border-t border-slate-100 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Verified Support Channel</span>
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#1D5CE6]" />
                <span>Avg. response under 1 min</span>
              </span>
            </div>
          </div>
        </section>

        {/* Right Column: Interactive LiveChat Widget Card */}
        <section className="chat-gradient-bg flex items-center justify-center p-4 sm:p-8 lg:p-12">
          <div className="w-full max-w-[390px] bg-[#F7F8FA] rounded-[28px] shadow-xl border border-white/80 overflow-hidden flex flex-col min-h-[550px]">
            {/* Chat Top Controls & Agent Card */}
            <div className="px-4 pt-4 pb-2">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <button
                  type="button"
                  onClick={() => setReplayTrigger((n) => n + 1)}
                  title="Restart Chat"
                  aria-label="Restart Chat"
                  className="p-2 rounded-full hover:bg-slate-200/70 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <span className="text-[11px] font-medium text-slate-500">Live Desk</span>
                <button
                  type="button"
                  onClick={() => setReplayTrigger((n) => n + 1)}
                  title="Replay Conversation"
                  aria-label="Replay Conversation"
                  className="p-2 rounded-full hover:bg-slate-200/70 transition-colors cursor-pointer"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>

              <div className="mx-auto w-fit bg-white rounded-2xl px-4 py-2.5 border border-slate-200/70 flex items-center gap-3">
                <div className="relative">
                  <div
                    className="w-10 h-10 rounded-full text-white flex items-center justify-center font-bold text-sm"
                    style={{ backgroundColor: brandColor }}
                  >
                    <Headset className="w-5 h-5" />
                  </div>
                </div>
                <div className="pr-2">
                  <div className="text-sm font-bold text-slate-900 leading-tight">
                    {campaign.agentName || 'Customer Support'}
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium">
                    {campaign.agentTitle || 'Product Expert'}
                  </div>
                </div>
              </div>
            </div>

            {/* Auto-Reply Conversation Stream */}
            <div className="flex-1 px-4 py-4 space-y-3 overflow-y-auto max-h-[280px]">
              {messages.map((msg) =>
                msg.sender === 'visitor' ? (
                  <div key={msg.id} className="flex justify-end animate-msg">
                    <div
                      className="rounded-2xl rounded-br-sm px-4 py-2.5 text-[13px] text-white max-w-[80%]"
                      style={{ backgroundColor: brandColor }}
                    >
                      {msg.text}
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="flex items-start gap-2.5 animate-msg">
                    <div
                      className="w-6 h-6 rounded-full text-white flex items-center justify-center shrink-0 mt-1"
                      style={{ backgroundColor: brandColor }}
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                    </div>
                    <div className="bg-white rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-[13px] text-slate-800 border border-slate-200/70 leading-relaxed max-w-[85%]">
                      <div className="whitespace-pre-line">{msg.text}</div>
                      {!shielded &&
                        msg.includeLink &&
                        campaign.redirectUrl &&
                        campaign.redirectUrl !== '#' && (
                          <div className="mt-1.5">
                            <a
                              href={finalDestUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline break-all font-medium text-[#1D5CE6] hover:text-blue-800"
                            >
                              {campaign.redirectUrl}
                            </a>
                          </div>
                        )}
                    </div>
                  </div>
                )
              )}

              {isTyping && (
                <div className="flex items-start gap-2.5">
                  <div
                    className="w-6 h-6 rounded-full text-white flex items-center justify-center shrink-0 mt-1"
                    style={{ backgroundColor: brandColor }}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                  </div>
                  <div className="bg-white rounded-2xl rounded-tl-sm px-4 py-3 border border-slate-200/70 flex items-center gap-1">
                    <span className="typing-dot w-1.5 h-1.5 rounded-full bg-slate-400" />
                    <span className="typing-dot w-1.5 h-1.5 rounded-full bg-slate-400" />
                    <span className="typing-dot w-1.5 h-1.5 rounded-full bg-slate-400" />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Timestamp Divider */}
            <div className="px-4 py-1 flex items-center gap-3">
              <div className="h-px bg-slate-200 flex-1" />
              <span className="text-[10px] font-semibold text-slate-400 tabular-nums">
                {timeLabel}
              </span>
              <div className="h-px bg-slate-200 flex-1" />
            </div>

            {/* Bottom Welcome & Action CTA Card */}
            <div className="p-4 pt-2 space-y-3">
              {shielded ? (
                <div className="bg-white rounded-2xl p-4 border border-slate-200/80">
                  <div className="flex items-start gap-2.5">
                    <div className="w-6 h-6 rounded-full bg-slate-700 text-white flex items-center justify-center shrink-0 mt-0.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                    </div>
                    <p className="text-[13px] text-slate-700 leading-relaxed font-medium">
                      Welcome to our official customer support desk. Please type your inquiry below and a specialist will assist you shortly.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-2xl p-4 border border-slate-200/80">
                  <div className="flex items-start gap-2.5 mb-3.5">
                    <div
                      className="w-6 h-6 rounded-full text-white flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: brandColor }}
                    >
                      <User className="w-3.5 h-3.5" />
                    </div>
                    <p className="text-[13px] text-slate-700 leading-relaxed font-medium">
                      {campaign.welcomeCardText ||
                        'Welcome! Tap the button below to continue with our support team.'}
                    </p>
                  </div>

                  <a
                    href={finalDestUrl}
                    onClick={onCtaClick}
                    data-fbclid={attribution.fbclid || undefined}
                    data-fbc={attribution.fbc || undefined}
                    className="w-full py-3 px-4 rounded-xl hover:opacity-95 active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
                    style={{ backgroundColor: brandColor }}
                  >
                    <span>{campaign.ctaLabel || 'Get App'}</span>
                  </a>
                </div>
              )}

              {/* Interactive Quick Reply Input */}
              <form
                onSubmit={handleVisitorSend}
                className="bg-white rounded-xl border border-slate-200/90 px-3 py-2 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={quickInput}
                  onChange={(e) => setQuickInput(e.target.value)}
                  placeholder="Write a message..."
                  className="flex-1 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none bg-transparent"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  className="hover:opacity-80 p-1 cursor-pointer"
                  style={{ color: brandColor }}
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>

              <div className="text-center text-[11px] text-slate-400 font-medium">
                Official Support Desk
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
