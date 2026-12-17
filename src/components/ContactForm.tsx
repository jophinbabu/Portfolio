"use client";

import { useState } from "react";
import emailjs from "@emailjs/browser";
import { sendGAEvent } from "@next/third-parties/google";

const EMPTY = { name: "", email: "", message: "" };

export default function ContactForm() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [form, setForm] = useState(EMPTY);

  const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    try {
      await emailjs.send(
        process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID || "service_placeholder",
        process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID || "template_placeholder",
        { ...form, title: "Portfolio Inquiry" },
        process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY || "public_key_placeholder"
      );
      setStatus("sent");
      sendGAEvent("event", "generate_lead", { method: "contact_form" });
      setForm(EMPTY);
    } catch (error) {
      console.error("Failed to send email:", error);
      setStatus("error");
    }
  };

  return (
    <form className="contact-form" onSubmit={onSubmit}>
      <label>
        Name
        <input name="name" autoComplete="name" required value={form.name} onChange={onChange} />
      </label>
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required value={form.email} onChange={onChange} />
      </label>
      <label>
        Message
        <textarea name="message" rows={5} required value={form.message} onChange={onChange} />
      </label>
      <button type="submit" className="button button-primary" disabled={status === "sending"}>
        {status === "sending" ? "Sending message" : "Send message"}
      </button>
      <p className="form-status" role="status">
        {status === "sent" && "Message sent. I'll reply by email."}
        {status === "error" && (
          <>
            Your message didn&apos;t send. Email me at{" "}
            <a href="mailto:jophin735@gmail.com" onClick={() => sendGAEvent("event", "contact_email", { link_url: "mailto:jophin735@gmail.com" })}>
              jophin735@gmail.com
            </a>{" "}
            instead.
          </>
        )}
      </p>
    </form>
  );
}
