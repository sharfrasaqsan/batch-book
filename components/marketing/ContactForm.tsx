"use client";

import React, { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { TurnstileWidget } from "@/components/marketing/TurnstileWidget";
import { CheckCircle2 } from "lucide-react";

const TOPIC_PRESETS = [
  "Onboarding & Setup",
  "Pricing & Plans",
  "Bank Transfer Verification",
  "Technical Support",
  "Other",
];

export function ContactForm() {
  const [name, setName] = useState("");
  const [emailOrPhone, setEmailOrPhone] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [topic, setTopic] = useState(TOPIC_PRESETS[0]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // Honeypot
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [doneMsg, setDoneMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrMsg("");
    setDoneMsg("");
    setSubmitting(true);

    const finalSubject = subject.trim() ? `[${topic}] ${subject.trim()}` : topic;

    try {
      const res = await fetch("/api/public/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          emailOrPhone,
          collegeName,
          subject: finalSubject,
          message,
          website,
          turnstileToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to send message.");
      setDoneMsg(data.message || "Thank you! Your message has been sent.");
      setName("");
      setEmailOrPhone("");
      setCollegeName("");
      setSubject("");
      setMessage("");
      setTurnstileReset((n) => n + 1);
    } catch (err: any) {
      setErrMsg(err?.message || "Unable to send message.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="p-5 sm:p-6 bg-surface">
      <h2 className="font-serif text-lg sm:text-xl font-semibold text-text-main">
        Send us a message
      </h2>
      <p className="text-xs text-text-muted mt-1 mb-4">
        Questions about pricing, onboarding, or migrating your existing college? Write to us below.
      </p>

      {doneMsg ? (
        <div
          role="status"
          className="p-4 rounded-[6px] border border-primary/30 bg-primary-soft text-primary text-xs sm:text-sm flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} aria-hidden="true" />
          <div className="space-y-2">
            <div>{doneMsg}</div>
            <button
              type="button"
              onClick={() => setDoneMsg("")}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Send another message
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Honeypot */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="contact-website">Website</label>
            <input
              id="contact-website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <Field id="contact-name" label="Your Name" required>
            <Input
              id="contact-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Kamal Silva"
              required
            />
          </Field>
          <Field id="contact-info" label="Email or Phone" required>
            <Input
              id="contact-info"
              value={emailOrPhone}
              onChange={(e) => setEmailOrPhone(e.target.value)}
              placeholder="077 123 4567 or email"
              required
            />
          </Field>
          <Field id="contact-topic" label="Topic" required>
            <select
              id="contact-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full min-h-[44px] h-[44px] px-3 py-2 text-sm bg-surface text-text-main border border-border rounded-[6px]"
            >
              {TOPIC_PRESETS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Field>
          <Field id="contact-college" label="College Name (optional)">
            <Input
              id="contact-college"
              value={collegeName}
              onChange={(e) => setCollegeName(e.target.value)}
              placeholder="e.g. Horizon Institute"
            />
          </Field>
          <div className="sm:col-span-2">
            <Field id="contact-subject" label="Subject" required>
              <Input
                id="contact-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Setting up 2026 academic year"
                required
              />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field id="contact-message" label="Message" required>
              <Textarea
                id="contact-message"
                value={message}
                onChange={(e) => setMessage(e.target.value.slice(0, 1500))}
                rows={4}
                placeholder="Tell us how we can help..."
                required
              />
            </Field>
            <div className="text-[11px] text-text-muted text-right mt-1 tabular-nums">
              {message.length} / 1500
            </div>
          </div>
          <div className="sm:col-span-2">
            <TurnstileWidget onToken={setTurnstileToken} resetSignal={turnstileReset} />
          </div>
          {errMsg && (
            <div className="sm:col-span-2 text-xs text-danger-text" role="alert">
              {errMsg}
            </div>
          )}
          <div className="sm:col-span-2 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-[11px] text-text-muted">
              Delivered directly to our Super Admin inbox.
            </span>
            <Button type="submit" loading={submitting}>
              Send Message
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
