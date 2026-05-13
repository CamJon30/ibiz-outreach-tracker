import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(req: NextRequest) {
  try {
    const { prospect, stage } = await req.json();

    const stageContext: Record<string, string> = {
      "Email Drafted": "This is the first cold outreach email being drafted before sending. Keep it short, lead with their pain, and end with a single ask for a 30-minute free consultation.",
      "Email Sent": "This is the first cold outreach email. Keep it short, lead with their pain, and end with a single ask for a 30-minute free consultation.",
      "No Response": "They didn't respond to the first email. Write a brief, friendly follow-up. One paragraph, one question, easy to respond to.",
      "Connected": "They connected but haven't responded to a message yet. This is the first follow-up message after connecting.",
      "Responded": "They responded positively. This email should move toward booking a call.",
      "Call Booked": "Confirming the upcoming call and setting expectations.",
      "Follow Up": "Following up after no response to the first email. One last gentle touch before moving on.",
      "Proposal Sent": "Following up on a proposal that was sent. Keep it brief and make it easy to respond.",
    };

    const prompt = `You are writing a cold outreach email for Cameron Jones, founder and CIO of IBIZ Digital Solutions, an AI advisory and cybersecurity consulting firm based in Lawrenceville, Georgia.

Cameron's positioning: "Helping growing organizations move from AI interest to practical, governed implementation."

Prospect details:
- Name: ${prospect.contact_name || "Decision maker"}
- Title: ${prospect.contact_title || "Unknown"}
- Company: ${prospect.company}
- Industry: ${prospect.industry || "Unknown"}
- Track: ${prospect.track || "AI Advisory"}
- Priority: ${prospect.priority || "Medium"}
- Pain points: ${prospect.pain_points || "Not specified"}
- Outreach angle: ${prospect.outreach_angle || "Not specified"}
- Stage: ${stage}

Context for this email: ${stageContext[stage] || stageContext["Email Sent"]}

Write the email using this format:
Subject: [sharp subject line]
---
[email body]

Sign off as:
Cameron Jones
Founder & CIO, IBIZ Digital Solutions
ibizdigitalsolutions.com

Rules:
- Under 200 words
- Lead with their specific situation not Cameron's credentials
- One clear ask at the end
- Human and direct tone
- Reference something specific about their company or industry
- Never use bullet points in the email body
- Introduce Cameron and IBIZ naturally in the second paragraph`;

    const response = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 600,
      messages: [{ role: "user", content: prompt }],
    });

    const text = response.content
      .filter((b) => b.type === "text")
      .map((b) => (b as { type: "text"; text: string }).text)
      .join("");

    return NextResponse.json({ email: text });
  } catch (err: unknown) {
    console.error("Draft error:", err);
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
