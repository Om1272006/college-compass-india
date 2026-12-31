# Data Migration Notes — Lovable → Supabase

## Context
- Lovable platform database exported as `pg_dump` to `lovable_backup.backup`
- Target: Your existing Supabase project `egbmwgnrpikpwrgftdun`
- Your Supabase schema already has all tables created via migrations (0001-0004) with RLS policies
- Lovable's schema differs from your current schema in several ways

## Key Schema Differences

### 1. `erp_leads` Table
**Lovable columns** (from pg_dump):
```
id, assigned_to, name, phone, email, company, status, follow_up_date, notes, source, created_by, last_call_at, last_note_at, last_activity_at, next_follow_up_at, call_count, is_complete, inactivity_days, created_at, updated_at
```

**Your current schema** (from types.ts):
```
assigned_to: string | null
call_count: number | null
company: string | null
created_at: string
created_by: string | null
email: string | null
follow_up_date: string | null
id: string
inactivity_days: number | null
is_complete: boolean | null
last_activity_at: string | null
last_call_at: string | null
last_note_at: string | null
name: string
next_follow_up_at: string | null
notes: string | null
phone: string | null
source: string | null
status: Database["public"]["Enums"]["lead_status"]
lead_source: string | null  ← NEW (added by migration 4)
upload_batch_name: string | null  ← NEW (added by migration 4)
uploaded_by: string | null  ← NEW (added by migration 4)
upload_date: string | null  ← NEW (added by migration 4)
updated_at: string
```

**Action**: Your schema has MORE columns (`lead_source`, `upload_batch_name`, `uploaded_by`, `upload_date`). Lovable data has `source` (which maps to `lead_source`). Insert Lovable rows with default values for new columns or map `source` → `lead_source`.

### 2. `leads` Table (Public Lead Capture)
**Lovable columns**:
```
id, name, email, phone, course_interest, city, source_page, status, assigned_to, notes, created_at, updated_at, deleted_at, follow_up_date, reminder_flag, lead_stage, is_duplicate, merged_into
```

**Your current schema**: Not yet in types.ts explicitly, but typically has different columns for the public capture form.

### 3. `profiles` Table
**Lovable columns**:
```
id, user_id, display_name, email, avatar_url, created_at, updated_at, full_name, phone, is_active
```

**Your current schema**: Similar but may have different column names/constraints.

## Migration Strategy

### Option A: Map and Import Lovable Data (Recommended if you want historical data)
1. **Extract data** from pg_dump COPY blocks for `erp_leads` and `leads`
2. **Transform rows** to match your schema:
   - Map `erp_leads.source` → `erp_leads.lead_source`
   - Set `erp_leads.upload_batch_name` = 'lovable_migration'
   - Set `erp_leads.uploaded_by` = 'system_migration'
   - Set `erp_leads.upload_date` = current timestamp
   - For `leads`: determine which columns map to your public lead capture form
3. **Run SQL** against Supabase via SQL Editor (batches of 1000 rows due to query limits)

### Option B: Start Fresh + Lovable Features Integration
1. Your current schema is clean and optimized for the Aarambh Veda app
2. Only import data that's critical (e.g., existing leads/users)
3. Leave non-essential historical data in Lovable and use the new system going forward

## Recommended Next Steps

1. **Test your application**: Confirm `npm run dev` is working and Supabase connection is live
2. **Schema audit**: Verify all tables exist and RLS policies are correct
3. **Data import decision**: Decide between Option A (full map/import) or Option B (fresh start)
4. **If Option A**: I can help extract specific rows and generate SQL import scripts
5. **If Option B**: Just proceed with the new app — the Lovable backup is a fallback

---
*Generated on 2026-12-30 as part of Supabase migration*