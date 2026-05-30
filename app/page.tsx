"use client";
import { useState, useEffect, useCallback } from "react";
import { supabase, Prospect } from "@/lib/supabase";

const STAGES = ["Researched", "Email Drafted", "Email Sent", "Follow Up Sent", "Connection Request Sent", "No Response", "Connected", "Responded", "Call Booked", "Proposal Sent", "Follow Up", "Converted", "Not a Fit"];
const TRACKS = ["Track A — AI Advisory", "Track B — CMMC Compliance", "Both", "DoD Mentor-Protege"];
const PRIORITIES = ["High", "Medium", "Low"];
const TIERS = ["Starter — $1,500", "Professional — $3,500", "Advisory — $250/hr"];

const stageColors: Record<string, string> = {
  "Researched": "bg-slate-800 text-slate-300 border border-slate-600",
  "Email Drafted": "bg-violet-900/40 text-violet-300 border border-violet-700",
  "Email Sent": "bg-blue-900/40 text-blue-300 border border-blue-700",
  "Follow Up Sent": "bg-sky-900/40 text-sky-300 border border-sky-700",
  "Connection Request Sent": "bg-teal-900/40 text-teal-300 border border-teal-700",
  "No Response": "bg-slate-700 text-slate-300 border border-slate-500",
  "Connected": "bg-indigo-900/40 text-indigo-300 border border-indigo-700",
  "Responded": "bg-cyan-900/40 text-cyan-300 border border-cyan-700",
  "Call Booked": "bg-amber-900/40 text-amber-300 border border-amber-700",
  "Proposal Sent": "bg-purple-900/40 text-purple-300 border border-purple-700",
  "Follow Up": "bg-orange-900/40 text-orange-300 border border-orange-700",
  "Converted": "bg-emerald-900/40 text-emerald-300 border border-emerald-700",
  "Not a Fit": "bg-red-900/40 text-red-300 border border-red-700",
};

const priorityColors: Record<string, string> = {
  "High": "text-emerald-400",
  "Medium": "text-amber-400",
  "Low": "text-slate-400",
};

const trackColors: Record<string, string> = {
  "Track A — AI Advisory": "text-blue-400",
  "Track B — CMMC Compliance": "text-emerald-400",
  "DoD Mentor-Protege": "text-violet-400",
};

const emptyProspect = {
  company: "", industry: "", location: "", track: TRACKS[0],
  priority: "Medium", contact_name: "", contact_title: "",
  contact_email: "", stage: "Researched", outreach_angle: "",
  pain_points: "", notes: "", last_contacted: "", follow_up_date: "",
  proposal_sent: false, proposal_tier: "", outcome: "",
  initial_contact_date: "", no_response_date: "",
};

function todayLocalStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addSendDays(date: Date, days: number): string {
  const result = new Date(date);
  let added = 0;
  while (added < days) {
    result.setDate(result.getDate() + 1);
    const day = result.getDay();
    if (day !== 0 && day !== 6) added++;
  }
  while (![2, 3, 4].includes(result.getDay())) {
    result.setDate(result.getDate() + 1);
  }
  const y = result.getFullYear();
  const m = String(result.getMonth() + 1).padStart(2, "0");
  const d = String(result.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isFollowUpDue(followUpDate?: string): boolean {
  if (!followUpDate) return false;
  return followUpDate <= todayLocalStr();
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T12:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function Home() {
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"pipeline" | "list">("pipeline");
  const [showForm, setShowForm] = useState(false);
  const [editingProspect, setEditingProspect] = useState<Prospect | null>(null);
  const [selectedProspect, setSelectedProspect] = useState<Prospect | null>(null);
  const [form, setForm] = useState<Prospect & { initial_contact_date?: string; no_response_date?: string }>(emptyProspect as Prospect);
  const [saving, setSaving] = useState(false);
  const [draftEmail, setDraftEmail] = useState("");
  const [draftStage, setDraftStage] = useState("Email Sent");
  const [draftLoading, setDraftLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [filterTrack, setFilterTrack] = useState("All");
  const [filterStage, setFilterStage] = useState("All");
  const [search, setSearch] = useState("");

  const fetchProspects = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("prospects").select("*").order("created_at", { ascending: false });
    if (data) setProspects(data);
    setLoading(false);
  }, []);

  useEffect(() => { fetchProspects(); }, [fetchProspects]);

  async function saveProspect() {
    if (!form.company.trim()) return;
    setSaving(true);
    if (editingProspect?.id) {
      // Include new date fields in update
      const updateData = { ...form } as Record<string, unknown>;
      if (!updateData.initial_contact_date) updateData.initial_contact_date = null;
      if (!updateData.no_response_date) updateData.no_response_date = null;
      await supabase.from("prospects").update(updateData).eq("id", editingProspect.id);
    } else {
      const { id: _id, created_at: _ca, ...insertData } = form;
      const cleanData = Object.fromEntries(
        Object.entries(insertData).map(([k, v]) => [k, v === "" ? undefined : v])
      );
      await supabase.from("prospects").insert([cleanData]);
    }
    await fetchProspects();
    setShowForm(false);
    setEditingProspect(null);
    setForm(emptyProspect);
    setSaving(false);
  }

  async function updateStage(id: string, stage: string) {
    const today = new Date();
    const updates: Partial<Prospect> & { initial_contact_date?: string; no_response_date?: string } = { stage };

    // Initial contact -- only set when email actually sent or connection request sent
    if (stage === "Email Sent" || stage === "Connection Request Sent") {
      updates.initial_contact_date = todayLocalStr();
      updates.last_contacted = todayLocalStr();
      updates.follow_up_date = addSendDays(today, 4);
    }
    // Follow Up Sent -- second touch, updates last_contacted only (not initial_contact_date)
    if (stage === "Follow Up Sent") {
      updates.last_contacted = todayLocalStr();
      updates.follow_up_date = addSendDays(today, 5);
    }
    // Email Drafted -- never sets any dates, just tracks the stage
    // No Response -- log the date they went cold
    if (stage === "No Response") {
      updates.no_response_date = todayLocalStr();
      updates.follow_up_date = addSendDays(today, 3);
    }
    // Clear follow-up on positive outcomes
    if (stage === "Responded" || stage === "Call Booked" || stage === "Converted") {
      updates.follow_up_date = "";
      updates.no_response_date = "";
    }

    await supabase.from("prospects").update(updates).eq("id", id);
    await fetchProspects();
    if (selectedProspect?.id === id) setSelectedProspect(prev => prev ? { ...prev, ...updates } : null);
  }

  async function deleteProspect(id: string) {
    await supabase.from("prospects").delete().eq("id", id);
    await fetchProspects();
    setSelectedProspect(null);
  }

  async function generateDraft() {
    if (!selectedProspect) return;
    setDraftLoading(true);
    setDraftEmail("");
    try {
      const res = await fetch("/api/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prospect: selectedProspect, stage: draftStage }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Draft failed");
      if (data.email) setDraftEmail(data.email);
      else setDraftEmail("No email generated. Please try again.");
    } catch (err: unknown) {
      setDraftEmail(`Error: ${err instanceof Error ? err.message : "Draft failed. Check your API key in Vercel."}`);
    } finally {
      setDraftLoading(false);
    }
  }

  function copyDraft() {
    navigator.clipboard.writeText(draftEmail);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function openAdd() {
    setForm(emptyProspect);
    setEditingProspect(null);
    setShowForm(true);
  }

  function openEdit(p: Prospect) {
    const pAny = p as Prospect & { initial_contact_date?: string; no_response_date?: string };
    setForm({ ...pAny, initial_contact_date: pAny.initial_contact_date || "", no_response_date: pAny.no_response_date || "" } as Prospect);
    setEditingProspect(p);
    setShowForm(true);
    setSelectedProspect(null);
  }

  const filtered = prospects.filter(p => {
    const matchTrack = filterTrack === "All" || p.track === filterTrack;
    const matchStage = filterStage === "All" || p.stage === filterStage;
    const matchSearch = !search || p.company.toLowerCase().includes(search.toLowerCase()) || (p.contact_name || "").toLowerCase().includes(search.toLowerCase());
    return matchTrack && matchStage && matchSearch;
  });

  const pipelineStages = ["Researched", "Email Drafted", "Email Sent", "Follow Up Sent", "Connection Request Sent", "No Response", "Connected", "Responded", "Call Booked", "Proposal Sent"];
  const pipelineGroups = pipelineStages.map(s => ({ stage: s, prospects: filtered.filter(p => p.stage === s) }));

  const emailedStages = ["Email Sent", "Follow Up Sent", "No Response", "Connected", "Responded", "Call Booked", "Proposal Sent", "Follow Up", "Converted", "Not a Fit"];
  // Only count Follow Up Sent stage -- No Response doesn't guarantee a follow-up was sent
  const followedUpStages = ["Follow Up Sent", "Responded", "Call Booked", "Proposal Sent", "Converted", "No Response"];

  // Total emails = initial sends across ALL tracks including MPP
  // Total follow ups = follow up sends across ALL tracks including MPP
  const stats = {
    total: prospects.length,
    emailSent: prospects.filter(p => emailedStages.includes(p.stage || "") && p.stage !== "Connection Request Sent").length,
    followUpSent: prospects.filter(p => followedUpStages.includes(p.stage || "")).length,
    connectionSent: prospects.filter(p => p.stage === "Connection Request Sent").length,
    mpp: prospects.filter(p => p.track === "DoD Mentor-Protege").length,
    responded: prospects.filter(p => p.stage === "Responded").length,
    callBooked: prospects.filter(p => p.stage === "Call Booked").length,
    converted: prospects.filter(p => p.stage === "Converted").length,
    followUpDue: prospects.filter(p => isFollowUpDue(p.follow_up_date) && !["Converted", "Not a Fit", "Responded", "Call Booked", "Follow Up Sent"].includes(p.stage || "")).length,
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sp = selectedProspect as any;

  return (
    <main className="min-h-screen bg-[#0A0D12] text-slate-100">

      {/* Header */}
      <div className="bg-[#10141C] border-b border-[#1E2535] px-4 py-3 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="text-xs font-bold tracking-widest text-blue-400 uppercase">IBIZ Digital Solutions</div>
            <div className="font-mono text-xs text-slate-600">// outreach_tracker_v1.2</div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search company or contact..."
              className="bg-[#181D28] border border-[#252D40] rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500 w-48" />
            <select value={filterTrack} onChange={e => setFilterTrack(e.target.value)}
              className="bg-[#181D28] border border-[#252D40] rounded-lg px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-blue-500">
              <option value="All">All tracks</option>
              {TRACKS.map(t => <option key={t}>{t}</option>)}
            </select>
            <select value={filterStage} onChange={e => setFilterStage(e.target.value)}
              className="bg-[#181D28] border border-[#252D40] rounded-lg px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-blue-500">
              <option value="All">All stages</option>
              {STAGES.map(s => <option key={s}>{s}</option>)}
            </select>
            <div className="flex border border-[#252D40] rounded-lg overflow-hidden">
              {(["pipeline", "list"] as const).map(v => (
                <button key={v} onClick={() => setView(v)}
                  className={`px-3 py-1.5 text-xs font-mono transition-all ${view === v ? "bg-blue-600 text-white" : "bg-[#181D28] text-slate-400 hover:text-slate-200"}`}>
                  {v === "pipeline" ? "⬛ Pipeline" : "☰ List"}
                </button>
              ))}
            </div>
            <button onClick={openAdd} className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 rounded-lg text-xs font-bold transition-all">
              + Add Prospect
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-5">

        {/* Stats */}
        <div className="grid grid-cols-3 md:grid-cols-9 gap-2 mb-5">
          {[
            { label: "Total", value: stats.total, color: "text-slate-300" },
            { label: "Emailed", value: stats.emailSent, color: "text-blue-400" },
            { label: "Follow Ups", value: stats.followUpSent, color: "text-sky-400" },
            { label: "LinkedIn", value: stats.connectionSent, color: "text-teal-400" },
            { label: "MPP", value: stats.mpp, color: "text-violet-400" },
            { label: "Responded", value: stats.responded, color: "text-cyan-400" },
            { label: "Calls", value: stats.callBooked, color: "text-amber-400" },
            { label: "Converted", value: stats.converted, color: "text-emerald-400" },
            { label: "Due Today", value: stats.followUpDue, color: stats.followUpDue > 0 ? "text-red-400" : "text-slate-500" },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-[#10141C] border border-[#1E2535] rounded-xl p-3 text-center">
              <div className={`text-2xl font-black ${color}`}>{value}</div>
              <div className="text-xs text-slate-500 mt-0.5">{label}</div>
            </div>
          ))}
        </div>

        {loading ? (
          <div className="text-center py-16 text-slate-500 font-mono text-sm">Loading prospects...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-4xl mb-3">🎯</div>
            <div className="text-sm text-slate-400 mb-4">No prospects yet. Add your first one to get started.</div>
            <button onClick={openAdd} className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-bold transition-all">Add First Prospect</button>
          </div>
        ) : view === "pipeline" ? (
          <div className="overflow-x-auto pb-4">
            <div className="flex gap-3 min-w-max">
              {pipelineGroups.map(({ stage, prospects: group }) => (
                <div key={stage} className="w-64 flex-shrink-0">
                  <div className="flex items-center justify-between mb-2 px-1">
                    <span className={`text-xs font-mono px-2 py-1 rounded-md ${stageColors[stage]}`}>{stage}</span>
                    <span className="text-xs text-slate-500">{group.length}</span>
                  </div>
                  <div className="space-y-2">
                    {group.map(p => (
                      <div key={p.id} onClick={() => setSelectedProspect(p)}
                        className={`bg-[#10141C] border rounded-xl p-3 cursor-pointer transition-all hover:border-[#252D40] ${selectedProspect?.id === p.id ? "border-blue-600" : isFollowUpDue(p.follow_up_date) && !["Converted","Not a Fit","Responded","Call Booked","Follow Up Sent"].includes(p.stage||"") ? "border-red-700/60" : "border-[#1E2535]"}`}>
                        <div className="flex items-start justify-between gap-1 mb-0.5">
                          <div className="font-semibold text-sm text-slate-100 truncate flex-1">{p.company}</div>
                          {isFollowUpDue(p.follow_up_date) && !["Converted","Not a Fit","Responded","Call Booked","Follow Up Sent"].includes(p.stage||"") && (
                            <span className="text-xs bg-red-900/40 text-red-400 border border-red-700 px-1.5 py-0.5 rounded flex-shrink-0">Due</span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400 truncate mb-1">{p.contact_name || "No contact"}</div>
                        {p.follow_up_date && !["Converted","Not a Fit","Responded","Call Booked"].includes(p.stage||"") && (
                          <div className={`text-xs font-mono mb-1.5 ${isFollowUpDue(p.follow_up_date) ? "text-red-400" : "text-slate-500"}`}>
                            Follow up {formatDate(p.follow_up_date)}
                          </div>
                        )}
                        <div className="flex items-center justify-between">
                          <span className={`text-xs font-mono ${trackColors[p.track || ""] || "text-slate-400"}`}>
                            {p.track?.includes("CMMC") ? "CMMC" : p.track?.includes("AI") ? "AI" : p.track?.includes("Protege") ? "MPP" : "Both"}
                          </span>
                          <span className={`text-xs font-bold ${priorityColors[p.priority || ""] || "text-slate-400"}`}>{p.priority}</span>
                        </div>
                      </div>
                    ))}
                    {group.length === 0 && (
                      <div className="border border-dashed border-[#1E2535] rounded-xl p-4 text-center text-xs text-slate-600">Empty</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map(p => (
              <div key={p.id} onClick={() => setSelectedProspect(p)}
                className={`bg-[#10141C] border rounded-xl px-4 py-3 cursor-pointer transition-all hover:border-[#252D40] flex items-center gap-4 flex-wrap ${selectedProspect?.id === p.id ? "border-blue-600" : "border-[#1E2535]"}`}>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm text-slate-100">{p.company}</div>
                  <div className="text-xs text-slate-400">{p.contact_name} {p.contact_title ? `— ${p.contact_title}` : ""}</div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-xs font-mono ${trackColors[p.track || ""] || "text-slate-400"}`}>{p.track?.includes("Protege") ? "MPP" : p.track?.split("—")[1]?.trim() || p.track}</span>
                  <span className={`text-xs font-bold ${priorityColors[p.priority || ""] || ""}`}>{p.priority}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-md font-mono ${stageColors[p.stage || ""] || ""}`}>{p.stage}</span>
                  {p.last_contacted && <span className="text-xs text-slate-500 font-mono">Last: {p.last_contacted}</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Detail Panel */}
      {selectedProspect && (
        <div className="fixed inset-y-0 right-0 w-full md:w-[420px] bg-[#10141C] border-l border-[#1E2535] z-30 overflow-y-auto animate-slideIn">
          <div className="sticky top-0 bg-[#10141C] border-b border-[#1E2535] px-4 py-3 flex items-center justify-between">
            <div>
              <div className="font-bold text-slate-100">{selectedProspect.company}</div>
              <div className="text-xs text-slate-400">{selectedProspect.contact_name}</div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => openEdit(selectedProspect)} className="text-xs px-3 py-1.5 border border-[#252D40] rounded-lg text-slate-400 hover:border-blue-600 hover:text-blue-300 transition-all">Edit</button>
              <button onClick={() => setSelectedProspect(null)} className="text-xs px-3 py-1.5 border border-[#252D40] rounded-lg text-slate-400 hover:text-slate-200 transition-all">✕</button>
            </div>
          </div>

          <div className="p-4 space-y-4">

            {/* Follow-up due banner */}
            {isFollowUpDue(selectedProspect.follow_up_date) && !["Converted","Not a Fit","Responded","Call Booked","Follow Up Sent"].includes(selectedProspect.stage||"") && (
              <div className="bg-red-950/40 border border-red-700/60 rounded-xl p-3 flex items-center gap-3">
                <span className="text-lg">🔔</span>
                <div>
                  <div className="text-xs font-bold text-red-400">Follow-up due</div>
                  <div className="text-xs text-red-300">Due {formatDate(selectedProspect.follow_up_date)} — send follow-up and move to Follow Up Sent</div>
                </div>
              </div>
            )}

            {/* Touch Point Timeline */}
            {(sp?.initial_contact_date || selectedProspect.follow_up_date || sp?.no_response_date) && (
              <div className="bg-[#181D28] border border-[#252D40] rounded-xl p-3">
                <div className="text-xs font-mono text-slate-500 uppercase tracking-widest mb-3">Touch Point Timeline</div>
                <div className="space-y-2">
                  {sp?.initial_contact_date && (
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 rounded-full bg-blue-400 flex-shrink-0" />
                      <div className="flex-1">
                        <div className="text-xs text-slate-400">Initial Contact</div>
                        <div className="text-xs font-mono text-blue-400">{formatDate(sp.initial_contact_date)}</div>
                      </div>
                    </div>
                  )}
                  {selectedProspect.last_contacted && sp?.initial_contact_date !== selectedProspect.last_contacted && (
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 rounded-full bg-sky-400 flex-shrink-0" />
                      <div className="flex-1">
                        <div className="text-xs text-slate-400">Follow Up Sent</div>
                        <div className="text-xs font-mono text-sky-400">{formatDate(selectedProspect.last_contacted)}</div>
                      </div>
                    </div>
                  )}
                  {sp?.no_response_date && (
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 rounded-full bg-slate-400 flex-shrink-0" />
                      <div className="flex-1">
                        <div className="text-xs text-slate-400">No Response</div>
                        <div className="text-xs font-mono text-slate-400">{formatDate(sp.no_response_date)}</div>
                      </div>
                    </div>
                  )}
                  {selectedProspect.follow_up_date && !["Converted","Not a Fit","Responded","Call Booked"].includes(selectedProspect.stage||"") && (
                    <div className="flex items-center gap-3">
                      <div className={`w-2 h-2 rounded-full flex-shrink-0 ${isFollowUpDue(selectedProspect.follow_up_date) ? "bg-red-400" : "bg-slate-600"}`} />
                      <div className="flex-1">
                        <div className="text-xs text-slate-400">Next Follow Up</div>
                        <div className={`text-xs font-mono ${isFollowUpDue(selectedProspect.follow_up_date) ? "text-red-400" : "text-slate-500"}`}>{formatDate(selectedProspect.follow_up_date)}</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Stage Selector */}
            <div>
              <div className="text-xs font-mono text-slate-500 uppercase tracking-widest mb-2">Update Stage</div>
              <div className="flex flex-wrap gap-1.5">
                {STAGES.map(s => (
                  <button key={s} onClick={() => updateStage(selectedProspect.id!, s)}
                    className={`text-xs px-2.5 py-1 rounded-md font-mono transition-all ${selectedProspect.stage === s ? stageColors[s] : "bg-[#181D28] border border-[#252D40] text-slate-500 hover:border-[#3A4255]"}`}>
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Contact Info */}
            <div className="bg-[#181D28] border border-[#252D40] rounded-xl p-3 space-y-2">
              <div className="text-xs font-mono text-slate-500 uppercase tracking-widest mb-1">Contact</div>
              {[
                { label: "Name", value: selectedProspect.contact_name },
                { label: "Title", value: selectedProspect.contact_title },
                { label: "Email", value: selectedProspect.contact_email },
                { label: "Track", value: selectedProspect.track },
                { label: "Priority", value: selectedProspect.priority },
                { label: "Industry", value: selectedProspect.industry },
                { label: "Location", value: selectedProspect.location },
              ].filter(f => f.value).map(({ label, value }) => (
                <div key={label} className="flex gap-2">
                  <span className="text-xs text-slate-500 w-14 flex-shrink-0">{label}</span>
                  <span className="text-xs text-slate-200 break-all">{value}</span>
                </div>
              ))}
            </div>

            {/* Pain Points */}
            {selectedProspect.pain_points && (
              <div>
                <div className="text-xs font-mono text-slate-500 uppercase tracking-widest mb-2">Pain Points</div>
                <p className="text-xs text-slate-300 leading-relaxed bg-[#181D28] border border-[#252D40] rounded-lg p-3">{selectedProspect.pain_points}</p>
              </div>
            )}

            {/* Outreach Angle */}
            {selectedProspect.outreach_angle && (
              <div>
                <div className="text-xs font-mono text-slate-500 uppercase tracking-widest mb-2">Outreach Angle</div>
                <p className="text-xs text-slate-300 leading-relaxed bg-blue-950/20 border border-blue-800/30 rounded-lg p-3 italic">{selectedProspect.outreach_angle}</p>
              </div>
            )}

            {/* Notes */}
            {selectedProspect.notes && (
              <div>
                <div className="text-xs font-mono text-slate-500 uppercase tracking-widest mb-2">Notes</div>
                <p className="text-xs text-slate-300 leading-relaxed bg-[#181D28] border border-[#252D40] rounded-lg p-3">{selectedProspect.notes}</p>
              </div>
            )}

            {/* Email Draft Generator */}
            <div>
              <div className="text-xs font-mono text-slate-500 uppercase tracking-widest mb-2">Draft Email</div>
              <div className="flex gap-2 mb-2">
                <select value={draftStage} onChange={e => setDraftStage(e.target.value)}
                  className="flex-1 bg-[#181D28] border border-[#252D40] rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-blue-500">
                  {STAGES.slice(0, 8).map(s => <option key={s}>{s}</option>)}
                </select>
                <button onClick={generateDraft} disabled={draftLoading}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg text-xs font-bold transition-all whitespace-nowrap">
                  {draftLoading ? "Writing..." : "⚡ Draft"}
                </button>
              </div>
              {draftEmail && (
                <div className="bg-[#0A0D12] border border-[#1E2535] rounded-xl p-3 animate-fadeIn">
                  {draftEmail.split("\n").map((line, i) => (
                    <p key={i} className={`text-xs leading-relaxed ${line.startsWith("Subject:") ? "font-bold text-blue-300 mb-2" : line === "---" ? "hidden" : "text-slate-200"} ${line === "" ? "mt-2" : ""}`}>
                      {line === "---" ? "" : line}
                    </p>
                  ))}
                  <button onClick={copyDraft} className={`mt-3 text-xs font-mono px-3 py-1.5 rounded-lg border transition-all ${copied ? "bg-emerald-900/40 border-emerald-700 text-emerald-400" : "border-[#252D40] text-slate-400 hover:border-blue-600 hover:text-blue-300"}`}>
                    {copied ? "✓ Copied!" : "Copy email"}
                  </button>
                </div>
              )}
            </div>

            {/* Danger Zone */}
            <div className="pt-2 border-t border-[#1E2535]">
              <button onClick={() => { if (confirm("Delete this prospect?")) deleteProspect(selectedProspect.id!); }}
                className="text-xs text-red-500 hover:text-red-400 font-mono transition-all">
                Delete prospect
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/70 z-40 flex items-center justify-center p-4">
          <div className="bg-[#10141C] border border-[#1E2535] rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-fadeIn">
            <div className="sticky top-0 bg-[#10141C] border-b border-[#1E2535] px-5 py-4 flex items-center justify-between">
              <div className="font-bold text-slate-100">{editingProspect ? "Edit Prospect" : "Add New Prospect"}</div>
              <button onClick={() => { setShowForm(false); setEditingProspect(null); }} className="text-slate-400 hover:text-slate-200 text-lg">✕</button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { label: "Company *", key: "company", placeholder: "e.g. MedFirst Health Systems" },
                  { label: "Industry", key: "industry", placeholder: "e.g. Healthcare" },
                  { label: "Location", key: "location", placeholder: "e.g. Atlanta, Georgia" },
                  { label: "Contact Name", key: "contact_name", placeholder: "e.g. Sarah Mitchell" },
                  { label: "Contact Title", key: "contact_title", placeholder: "e.g. VP of Operations" },
                  { label: "Contact Email", key: "contact_email", placeholder: "e.g. smitchell@company.com" },
                  { label: "Initial Contact Date", key: "initial_contact_date", placeholder: "", type: "date" },
                  { label: "No Response Date", key: "no_response_date", placeholder: "", type: "date" },
                  { label: "Next Follow Up Date", key: "follow_up_date", placeholder: "", type: "date" },
                  { label: "Proposal Tier", key: "proposal_tier", placeholder: "", type: "select", options: ["", ...TIERS] },
                  { label: "Outcome", key: "outcome", placeholder: "e.g. Interested, revisit Q3" },
                ].map(({ label, key, placeholder, type, options }) => (
                  <div key={key}>
                    <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5">{label}</label>
                    {type === "select" ? (
                      <select value={(form as unknown as Record<string, string>)[key] || ""} onChange={e => setForm(prev => ({ ...prev, [key]: e.target.value }))}
                        className="w-full bg-[#181D28] border border-[#252D40] rounded-lg px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-blue-500">
                        {options?.map(o => <option key={o} value={o}>{o || "None"}</option>)}
                      </select>
                    ) : (
                      <input type={type || "text"} value={(form as unknown as Record<string, string>)[key] || ""} onChange={e => setForm(prev => ({ ...prev, [key]: e.target.value }))} placeholder={placeholder}
                        className="w-full bg-[#181D28] border border-[#252D40] rounded-lg px-3 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500" />
                    )}
                  </div>
                ))}
                <div>
                  <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5">Track</label>
                  <select value={form.track || TRACKS[0]} onChange={e => setForm(prev => ({ ...prev, track: e.target.value }))}
                    className="w-full bg-[#181D28] border border-[#252D40] rounded-lg px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-blue-500">
                    {TRACKS.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5">Priority</label>
                  <select value={form.priority || "Medium"} onChange={e => setForm(prev => ({ ...prev, priority: e.target.value }))}
                    className="w-full bg-[#181D28] border border-[#252D40] rounded-lg px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-blue-500">
                    {PRIORITIES.map(p => <option key={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5">Stage</label>
                  <select value={form.stage || "Researched"} onChange={e => setForm(prev => ({ ...prev, stage: e.target.value }))}
                    className="w-full bg-[#181D28] border border-[#252D40] rounded-lg px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-blue-500">
                    {STAGES.map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5">Pain Points</label>
                <textarea value={form.pain_points || ""} onChange={e => setForm(prev => ({ ...prev, pain_points: e.target.value }))}
                  placeholder="Key pain points from the research tool..."
                  rows={3} className="w-full bg-[#181D28] border border-[#252D40] rounded-lg px-3 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500 resize-none" />
              </div>
              <div>
                <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5">Outreach Angle</label>
                <textarea value={form.outreach_angle || ""} onChange={e => setForm(prev => ({ ...prev, outreach_angle: e.target.value }))}
                  placeholder="Paste the recommended outreach opening from the research tool..."
                  rows={3} className="w-full bg-[#181D28] border border-[#252D40] rounded-lg px-3 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500 resize-none" />
              </div>
              <div>
                <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5">Notes</label>
                <textarea value={form.notes || ""} onChange={e => setForm(prev => ({ ...prev, notes: e.target.value }))}
                  placeholder="Any additional notes..."
                  rows={2} className="w-full bg-[#181D28] border border-[#252D40] rounded-lg px-3 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500 resize-none" />
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={saveProspect} disabled={saving || !form.company.trim()}
                  className="flex-1 py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-xl text-sm font-bold transition-all">
                  {saving ? "Saving..." : editingProspect ? "Save Changes" : "Add Prospect"}
                </button>
                <button onClick={() => { setShowForm(false); setEditingProspect(null); }}
                  className="px-6 py-3 border border-[#252D40] rounded-xl text-sm text-slate-400 hover:text-slate-200 transition-all">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
