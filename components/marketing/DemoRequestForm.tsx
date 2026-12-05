"use client";

import React, { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Field } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { CheckCircle2 } from "lucide-react";

export function DemoRequestForm() {
  const [name, setName] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [contact, setContact] = useState("");
  const [studentCount, setStudentCount] = useState("100-300");
  const [note, setNote] = useState("");
  const [website, setWebsite] = useState(""); // Honeypot
  const [submitting, setSubmitting] = useState(false);
  const [doneMsg, setDoneMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrMsg("");
    setDoneMsg("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/public/demo-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, collegeName, contact, studentCount, note, website }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to send request.");
      setDoneMsg(data.message || "Thank you! We will contact you shortly.");
      setName("");
      setCollegeName("");
      setContact("");
      setNote("");
    } catch (err: any) {
      setErrMsg(err?.message || "Unable to send request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="p-5 bg-[#FFFFFF]">
      <h3 className="font-serif text-lg font-semibold text-[#1C1F23]">
        Prefer a callback instead of WhatsApp?
      </h3>
      <p className="text-xs text-[#5F6670] mt-1 mb-4">
        Leave your college details and we will arrange a walkthrough.
      </p>

      {doneMsg ? (
        <div
          role="status"
          className="p-4 rounded-[6px] border border-[#C2DDD4] bg-[#E6F0EC] text-[#1F5C4D] text-xs flex items-start gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} aria-hidden="true" />
          <span>{doneMsg}</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Honeypot */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="demo-website">Website</label>
            <input
              id="demo-website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <Field id="demo-name" label="Your Name" required>
            <Input
              id="demo-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Nimal Perera"
              required
            />
          </Field>
          <Field id="demo-college" label="College Name" required>
            <Input
              id="demo-college"
              value={collegeName}
              onChange={(e) => setCollegeName(e.target.value)}
              placeholder="e.g. Royal Tutorial College"
              required
            />
          </Field>
          <Field id="demo-contact" label="Phone or Email" required>
            <Input
              id="demo-contact"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="+94 77 ... or email"
              required
            />
          </Field>
          <Field id="demo-students" label="Approximate Students">
            <select
              id="demo-students"
              value={studentCount}
              onChange={(e) => setStudentCount(e.target.value)}
              className="w-full min-h-[44px] h-[44px] px-3 py-2 text-sm bg-[#FFFFFF] text-[#1C1F23] border border-[#E4E1DA] rounded-[6px]"
            >
              <option value="Under 100">Under 100</option>
              <option value="100-300">100 – 300</option>
              <option value="300+">300+</option>
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field id="demo-note" label="Note (optional)">
              <Input
                id="demo-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Preferred time for a call"
              />
            </Field>
          </div>
          {errMsg && (
            <div className="sm:col-span-2 text-xs text-[#A32A2A]" role="alert">
              {errMsg}
            </div>
          )}
          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit" loading={submitting}>
              Request Callback
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

