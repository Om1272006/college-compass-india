// Shared lead status constants used across admin and ERP modules

// ===== ADMIN LEADS (leads table - uses TEXT columns, no enum constraint) =====
export const adminStageLabels: Record<string, string> = {
  new: "New",
  contacted: "Contacted",
  interested: "Interested",
  connected: "Connected",
  call_back: "Call Back",
  wrong_number: "Wrong Number",
  no_answer: "No Answer",
  connected_other_counselor: "Connected with Other Counselor",
  future_prospects: "Future Prospects",
  switch_off: "Switch Off",
  no_service: "No Service",
  admission_another_university: "Admission Taken Another University",
  not_interested: "Not Interested",
  lost: "Lost",
};

export const adminStageColors: Record<string, string> = {
  new: "bg-blue-100 text-blue-800",
  contacted: "bg-yellow-100 text-yellow-800",
  interested: "bg-purple-100 text-purple-800",
  connected: "bg-emerald-100 text-emerald-800",
  call_back: "bg-orange-100 text-orange-800",
  wrong_number: "bg-red-100 text-red-800",
  no_answer: "bg-pink-100 text-pink-800",
  connected_other_counselor: "bg-cyan-100 text-cyan-800",
  future_prospects: "bg-indigo-100 text-indigo-800",
  switch_off: "bg-gray-200 text-gray-800",
  no_service: "bg-slate-200 text-slate-800",
  admission_another_university: "bg-rose-100 text-rose-800",
  not_interested: "bg-red-200 text-red-900",
  lost: "bg-muted text-muted-foreground",
};

// ===== ERP LEADS (erp_leads table - uses lead_status enum) =====
// DB enum: new, contacted, interested, follow_up, converted, not_interested
// We map extra UI statuses to the closest enum values
export const erpStatusLabels: Record<string, string> = {
  new: "New Lead",
  interested: "Interested",
  connected: "Connected",
  call_back: "Call Back",
  wrong_number: "Wrong Number",
  no_answer: "No Answer",
  connected_other_counselor: "Connected with Other Counselor",
  future_prospects: "Future Prospects",
  switch_off: "Switch Off",
  no_service: "No Service",
  admission_another_university: "Admission Taken Another University",
  follow_up: "Follow Up",
  converted: "Admission Done",
  not_interested: "Not Interested",
};

export const erpStatusColors: Record<string, string> = {
  new: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  interested: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  connected: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
  call_back: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  wrong_number: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  no_answer: "bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-400",
  connected_other_counselor: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-400",
  future_prospects: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400",
  switch_off: "bg-gray-200 text-gray-800 dark:bg-gray-800/30 dark:text-gray-400",
  no_service: "bg-slate-200 text-slate-800 dark:bg-slate-800/30 dark:text-slate-400",
  admission_another_university: "bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-400",
  follow_up: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
  converted: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  not_interested: "bg-red-200 text-red-900 dark:bg-red-900/30 dark:text-red-400",
};

// For ERP funnel overview on dashboard
export const erpFunnelStages = [
  "new", "interested", "connected", "contacted", "call_back", "wrong_number",
  "no_answer", "connected_other_counselor", "future_prospects", "switch_off",
  "no_service", "admission_another_university", "follow_up", "converted", "not_interested",
];
export const erpFunnelColors = [
  "#3b82f6", "#a855f7", "#10b981", "#14b8a6", "#f97316", "#ef4444",
  "#ec4899", "#06b6d4", "#6366f1", "#6b7280", "#64748b",
  "#f43f5e", "#f59e0b", "#22c55e", "#dc2626",
];
