import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder";

export const supabase = createClient(supabaseUrl, supabaseKey);

export type Prospect = {
  id?: string;
  created_at?: string;
  company: string;
  industry?: string;
  location?: string;
  track?: string;
  priority?: string;
  contact_name?: string;
  contact_title?: string;
  contact_email?: string;
  stage?: string;
  outreach_angle?: string;
  pain_points?: string;
  notes?: string;
  last_contacted?: string;
  follow_up_date?: string;
  proposal_sent?: boolean;
  proposal_tier?: string;
  outcome?: string;
  initial_contact_date?: string;
  no_response_date?: string;
};
