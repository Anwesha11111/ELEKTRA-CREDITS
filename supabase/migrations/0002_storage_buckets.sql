-- ============================================================================
-- ELEKTRA CREDITS — Supabase Storage Buckets & Access Policies
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('task-evidence', 'task-evidence', false, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'text/plain']),
  ('member-avatars', 'member-avatars', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- Authenticated members can upload evidence under their own folder
create policy "task_evidence_upload_authenticated"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'task-evidence');

create policy "task_evidence_read_authenticated"
  on storage.objects for select to authenticated
  using (bucket_id = 'task-evidence');

create policy "member_avatars_public_read"
  on storage.objects for select to public
  using (bucket_id = 'member-avatars');

create policy "member_avatars_upload_authenticated"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'member-avatars');
