create table public.professional_request_followups (
  professional_id uuid not null references public.profiles(id) on delete cascade,
  request_id bigint not null,
  status text not null default 'not_contacted' check (status in ('not_contacted', 'attended', 'no_contact', 'not_interested')),
  is_hidden boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (request_id, professional_id),
  constraint professional_request_followups_unlock_fk
    foreign key (request_id, professional_id)
    references public.professional_request_unlocks(request_id, professional_id)
    on delete cascade
);

create index professional_request_followups_professional_idx
  on public.professional_request_followups (professional_id, is_hidden, updated_at desc);

alter table public.professional_request_followups enable row level security;

create policy "Professionals can read their own followups"
  on public.professional_request_followups for select
  to authenticated
  using ((select auth.uid()) = professional_id);

create policy "Professionals can create their own followups"
  on public.professional_request_followups for insert
  to authenticated
  with check ((select auth.uid()) = professional_id);

create policy "Professionals can update their own followups"
  on public.professional_request_followups for update
  to authenticated
  using ((select auth.uid()) = professional_id)
  with check ((select auth.uid()) = professional_id);

grant select, insert, update on public.professional_request_followups to authenticated;
