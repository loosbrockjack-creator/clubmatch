-- Owner outreach list for /admin: Iowa State club exec contacts, plus what has
-- been sent to them. Server only (service role): no policies, all client access
-- revoked, so the browser can never read these addresses. Additive.

create table public.outreach_contacts (
  id uuid primary key default gen_random_uuid(),
  club text not null check (char_length(club) between 1 and 200),
  college text,
  first_name text not null default '',
  last_name text not null default '',
  role text,
  person_type text,
  key_officer boolean not null default false,
  email text not null check (email = lower(email) and email like '%@iastate.edu'),
  status text not null default 'new'
    check (status in ('new', 'contacted', 'replied', 'joined', 'not_interested', 'opted_out')),
  last_contacted_at timestamptz,
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  unique (club, email)
);

create index outreach_contacts_club_idx on public.outreach_contacts (club);
create index outreach_contacts_email_idx on public.outreach_contacts (email);

create table public.outreach_messages (
  id bigint generated always as identity primary key,
  contact_id uuid not null references public.outreach_contacts (id) on delete cascade,
  channel text not null check (channel in ('app', 'outlook', 'mailto')),
  subject text not null check (char_length(subject) <= 300),
  sent_at timestamptz not null default now()
);

create index outreach_messages_contact_idx on public.outreach_messages (contact_id, sent_at desc);

alter table public.outreach_contacts enable row level security;
alter table public.outreach_messages enable row level security;
revoke all on public.outreach_contacts, public.outreach_messages from anon, authenticated;
