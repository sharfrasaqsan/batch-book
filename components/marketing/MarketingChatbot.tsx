"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  MessageSquare,
  MessageCircle,
  X,
  Send,
  RotateCcw,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";
import { getMarketingBotReply, type ChatLink } from "@/lib/marketing-chatbot";

interface ChatMessage {
  id: string;
  sender: "bot" | "user";
  text: string;
  topicId?: string;
  links?: ChatLink[];
  followUps?: string[];
}

const STORAGE_KEY = "bb_marketing_chat_v1";

function createWelcomeMessage(): ChatMessage {
  return {
    id: "welcome",
    sender: "bot",
    text: "Hi! I'm the BatchBook Assistant. Ask me anything about LKR pricing, 14-day free trials, bank transfers, clash-free timetables, or teacher salaries.",
    followUps: [
      "What are the pricing plans?",
      "How does the one-time plan work?",
      "How do I pay by bank transfer?",
      "How are teacher salaries calculated?",
    ],
  };
}

export function MarketingChatbot({
  productName,
  demoUrl,
}: {
  productName: string;
  demoUrl: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>(() => [createWelcomeMessage()]);
  const [isThinking, setIsThinking] = useState(false);
  const [thinkingLabel, setThinkingLabel] = useState("Thinking...");
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [streamedText, setStreamedText] = useState("");

  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const idCounterRef = useRef(0);
  const thinkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTimers = () => {
    if (thinkTimerRef.current) {
      clearTimeout(thinkTimerRef.current);
      thinkTimerRef.current = null;
    }
    if (typeTimerRef.current) {
      clearInterval(typeTimerRef.current);
      typeTimerRef.current = null;
    }
  };

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
        }
      }
    } catch {}
    return () => clearTimers();
  }, []);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    } catch {}
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open, isThinking, streamedText]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  function sendText(rawText: string) {
    const text = rawText.trim();
    if (!text || isThinking || streamingId) return;

    clearTimers();

    idCounterRef.current += 1;
    const userId = `u-${idCounterRef.current}`;
    idCounterRef.current += 1;
    const botId = `b-${idCounterRef.current}`;

    const userMsg: ChatMessage = {
      id: userId,
      sender: "user",
      text,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsThinking(true);
    setThinkingLabel(
      text.toLowerCase().includes("price") || text.toLowerCase().includes("plan")
        ? "Checking LKR plans..."
        : text.toLowerCase().includes("salary") || text.toLowerCase().includes("fee")
          ? "Checking payroll & fees..."
          : "Thinking..."
    );

    const lastBotMsg = [...messages].reverse().find((m) => m.sender === "bot");
    const reply = getMarketingBotReply(text, demoUrl, {
      lastTopicId: lastBotMsg?.topicId ?? null,
    });

    thinkTimerRef.current = setTimeout(() => {
      setIsThinking(false);
      const botMsg: ChatMessage = {
        id: botId,
        sender: "bot",
        topicId: reply.topicId,
        text: reply.answer,
        links: reply.links,
        followUps: reply.followUps,
      };
      setMessages((prev) => [...prev, botMsg]);

      // Stream the reply chunk-by-chunk like an AI typewriter
      setStreamingId(botId);
      setStreamedText("");
      let cursor = 0;
      const full = reply.answer;

      typeTimerRef.current = setInterval(() => {
        cursor = Math.min(full.length, cursor + 4);
        setStreamedText(full.slice(0, cursor));
        if (cursor >= full.length) {
          if (typeTimerRef.current) {
            clearInterval(typeTimerRef.current);
            typeTimerRef.current = null;
          }
          setStreamingId(null);
          setStreamedText("");
        }
      }, 16);
    }, 520);
  }

  function handleReset() {
    clearTimers();
    setIsThinking(false);
    setStreamingId(null);
    setStreamedText("");
    const fresh = [createWelcomeMessage()];
    setMessages(fresh);
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
  }

  const busy = isThinking || Boolean(streamingId);

  return (
    <>
      {/* Floating Chat Panel */}
      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label={`${productName} Assistant`}
          className="fixed bottom-20 right-3 md:bottom-20 md:right-6 z-50 print:hidden w-[calc(100vw-24px)] sm:w-[380px] max-h-[72vh] rounded-2xl border border-border bg-surface shadow-2xl flex flex-col overflow-hidden animate-scale-in"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-primary text-on-primary flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-surface/15 flex items-center justify-center shrink-0">
                <Sparkles
                  className={`w-4 h-4 ${busy ? "animate-spin" : ""}`}
                  style={busy ? { animationDuration: "2.2s" } : undefined}
                  aria-hidden="true"
                />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{productName} Assistant</div>
                <div className="text-[10px] text-primary-soft truncate">
                  {isThinking
                    ? thinkingLabel
                    : streamingId
                      ? "Typing reply..."
                      : "Instant answers • Browser-only chat"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                className="w-7 h-7 rounded-[6px] hover:bg-surface/15 flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Reset chat"
                title="Reset chat"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-7 h-7 rounded-[6px] hover:bg-surface/15 flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Close chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-background">
            {messages.map((msg) => {
              const isUser = msg.sender === "user";
              const isStreamingThis = msg.id === streamingId;
              const visibleText = isStreamingThis ? streamedText : msg.text;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"} gap-2 animate-fade-in`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                      isUser
                        ? "bg-primary text-on-primary rounded-br-xs"
                        : "bg-surface border border-border text-text-main rounded-bl-xs shadow-xs"
                    }`}
                  >
                    {visibleText}
                    {isStreamingThis && (
                      <span
                        aria-hidden="true"
                        className="inline-block w-1.5 h-3.5 ml-0.5 align-middle bg-primary animate-pulse"
                      />
                    )}
                  </div>

                  {!isUser && !isStreamingThis && msg.links && msg.links.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 max-w-[92%] animate-fade-in">
                      {msg.links.map((lnk) =>
                        lnk.external ? (
                          <a
                            key={lnk.href}
                            href={lnk.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-primary/30 bg-primary-soft text-primary text-[11px] font-semibold hover:bg-primary hover:text-on-primary transition-colors"
                          >
                            <span>{lnk.label}</span>
                            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                          </a>
                        ) : (
                          <Link
                            key={lnk.href}
                            href={lnk.href}
                            onClick={() => setOpen(false)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-primary/30 bg-primary-soft text-primary text-[11px] font-semibold hover:bg-primary hover:text-on-primary transition-colors"
                          >
                            <span>{lnk.label}</span>
                            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                          </Link>
                        )
                      )}
                    </div>
                  )}

                  {!isUser && !isStreamingThis && msg.followUps && msg.followUps.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 max-w-[95%] animate-fade-in">
                      {msg.followUps.map((q) => (
                        <button
                          key={q}
                          type="button"
                          disabled={busy}
                          onClick={() => sendText(q)}
                          className="px-2.5 py-1 rounded-full border border-border bg-surface text-[11px] text-text-muted hover:text-primary hover:border-primary disabled:opacity-50 transition-colors cursor-pointer text-left"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {/* AI Thinking Bubble */}
            {isThinking && (
              <div className="flex items-start animate-fade-in">
                <div className="rounded-xl rounded-bl-xs border border-border bg-surface px-3.5 py-2.5 shadow-xs flex items-center gap-2">
                  <div className="flex items-center gap-1" aria-hidden="true">
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce"
                      style={{ animationDelay: "0ms" }}
                    />
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce"
                      style={{ animationDelay: "150ms" }}
                    />
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce"
                      style={{ animationDelay: "300ms" }}
                    />
                  </div>
                  <span className="text-[11px] text-text-muted">{thinkingLabel}</span>
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendText(input);
            }}
            className="p-2.5 border-t border-border bg-surface flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={busy ? "Assistant is replying..." : "Ask about pricing, trial, timetable..."}
              aria-label="Ask BatchBook Assistant"
              className="flex-1 min-w-0 h-9 px-3 rounded-lg border border-border bg-background text-xs text-text-main placeholder:text-text-muted focus:outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={!input.trim() || busy}
              aria-label="Send message"
              className="w-9 h-9 rounded-lg bg-primary text-on-primary flex items-center justify-center hover:bg-primary-hover disabled:opacity-40 cursor-pointer transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Launcher Group (Desktop: WhatsApp + Chat; Mobile: Chat above sticky bar) */}
      <div className="fixed bottom-16 right-3 md:bottom-6 md:right-6 z-40 print:hidden flex items-center gap-2">
        {demoUrl && (
          <a
            href={demoUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat on WhatsApp"
            className="hidden md:inline-flex min-h-[44px] items-center gap-2 px-4 py-2.5 rounded-full border border-border bg-surface text-text-main text-xs font-semibold shadow-lg hover:border-primary hover:text-primary transition-all duration-200 hover:-translate-y-0.5"
          >
            <MessageCircle className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
            <span>WhatsApp</span>
          </a>
        )}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? "Close assistant chat" : `Ask ${productName} Assistant`}
          className="min-h-[44px] px-4 py-2.5 inline-flex items-center gap-2 rounded-full bg-primary text-on-primary text-xs font-semibold shadow-lg hover:bg-primary-hover transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
        >
          {open ? (
            <X className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{open ? "Close" : "Ask BatchBook"}</span>
        </button>
      </div>
    </>
  );
}
