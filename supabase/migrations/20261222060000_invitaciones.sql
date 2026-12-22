-- Los links pendientes de alguien se anulan cuando deja de ser dueño;
-- si no, podría volver a entrar con uno que se guardó.
create function private.revoke_invitations() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner') then
    update public.pet_invitations set revoked_at = now()
      where pet_id = old.pet_id and created_by = old.user_id
        and accepted_at is null and revoked_at is null;
  end if;
  return null;
end $$;

create trigger pet_members_revoke_invitations after update of role or delete on public.pet_members
  for each row execute function private.revoke_invitations();

-- Al borrar una cuenta, created_by queda vacío y el disparador anterior ya no la encuentra.
create function private.revoke_orphan_invitation() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.accepted_at is null then new.revoked_at := coalesce(new.revoked_at, now()); end if;
  return new;
end $$;

create trigger pet_invitations_orphan before update of created_by on public.pet_invitations
  for each row when (new.created_by is null and old.created_by is not null)
  execute function private.revoke_orphan_invitation();

revoke execute on function private.revoke_invitations(), private.revoke_orphan_invitation()
  from public, anon, authenticated;
