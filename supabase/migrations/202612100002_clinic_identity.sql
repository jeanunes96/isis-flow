-- Additive pilot: one owner per clinic; existing ciphertext stays untouched.
begin;
create table public.clinics (
  id uuid primary key,
  created_at timestamptz not null default now()
);
create table public.clinic_memberships (
  user_id uuid primary key references auth.users(id) on delete restrict,
  clinic_id uuid not null unique references public.clinics(id) on delete restrict,
  role text not null default 'owner' check(role='owner'),
  active boolean not null default true
);
alter table public.clinics enable row level security;
alter table public.clinic_memberships enable row level security;
revoke all on public.clinics, public.clinic_memberships from public,anon,authenticated;
do $$ begin
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant select,insert,update on public.clinics,public.clinic_memberships to service_role;
  end if;
end $$;

create function public.clinic_membership_identity_immutable() returns trigger
language plpgsql set search_path='' as $$
begin
  if TG_OP='DELETE' then raise exception 'deactivate_membership_instead'; end if;
  if new.user_id<>old.user_id or new.clinic_id<>old.clinic_id then
    raise exception 'membership_identity_immutable';
  end if;
  return new;
end $$;
create trigger immutable_membership before update or delete on public.clinic_memberships
for each row execute function public.clinic_membership_identity_immutable();
revoke all on function public.clinic_membership_identity_immutable() from public,anon,authenticated;

create function public.clinic_context() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare membership public.clinic_memberships;
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  select * into membership from public.clinic_memberships where user_id=auth.uid() and active;
  if not found then raise exception 'clinic_membership_required'; end if;
  return jsonb_build_object('owner',membership.user_id,'clinic',membership.clinic_id,'role',membership.role);
end $$;
revoke all on function public.clinic_context() from public,anon;
grant execute on function public.clinic_context() to authenticated;

create function public.clinic_active_owner() returns uuid
language sql stable security definer set search_path='' as $$
  select (public.clinic_context()->>'owner')::uuid
$$;
revoke all on function public.clinic_active_owner() from public,anon;
grant execute on function public.clinic_active_owner() to authenticated;

-- RLS also denies direct reads after membership suspension.
drop policy own_vault_read on public.clinic_vaults;
drop policy own_records_read on public.clinic_records;
drop policy own_imports_read on public.clinic_imports;
create policy own_vault_read on public.clinic_vaults for select to authenticated using(owner_id=(select public.clinic_active_owner()));
create policy own_records_read on public.clinic_records for select to authenticated using(owner_id=(select public.clinic_active_owner()));
create policy own_imports_read on public.clinic_imports for select to authenticated using(owner_id=(select public.clinic_active_owner()));

create or replace function public.clinic_initialize(p_vault uuid, p_key jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare owner uuid := public.clinic_active_owner(); existing public.clinic_vaults;
begin
    if owner is null then raise exception 'authentication_required'; end if;
    if jsonb_typeof(p_key) is distinct from 'object'
       or p_key->>'owner' is distinct from owner::text
       or p_key->>'clinic' is distinct from public.clinic_context()->>'clinic'
       or p_key->>'project' is distinct from 'hvfvetprmcteajibwgxq'
       or p_key->>'protocol' is distinct from '2'
       or octet_length(p_key::text) > 16384 then raise exception 'invalid_key'; end if;
    insert into public.clinic_vaults(owner_id, vault_id, key_envelope)
        values(owner, p_vault, p_key) on conflict(owner_id) do nothing;
    select * into strict existing from public.clinic_vaults where owner_id = owner;
    -- Retry never replaces an existing account key, even on a second device.
    return jsonb_build_object('owner',owner,'clinic',public.clinic_context()->>'clinic','vault', existing.vault_id, 'key', existing.key_envelope, 'revision', existing.revision);
end $$;

create or replace function public.clinic_snapshot()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare owner uuid := public.clinic_active_owner(); result jsonb;
begin
    if owner is null then raise exception 'authentication_required'; end if;
    -- A single SQL statement gives one consistent MVCC snapshot.
    select jsonb_build_object('owner',owner,'clinic',public.clinic_context()->>'clinic','vault', v.vault_id, 'key', v.key_envelope, 'revision', v.revision,
        'records', coalesce((select jsonb_agg(jsonb_build_object('collection', r.collection,
            'id', r.record_id, 'version', r.version, 'envelope', r.envelope) order by r.collection, r.record_id)
            from public.clinic_records r where r.owner_id = owner), '[]'::jsonb))
        into result from public.clinic_vaults v where v.owner_id = owner;
    return result;
end $$;

create or replace function public.clinic_commit(p_operation uuid, p_revision bigint, p_mutations jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare owner uuid := public.clinic_active_owner(); current_revision bigint; prior public.clinic_transactions;
    fingerprint text; mutation jsonb; old_version bigint; next_revision bigint;
begin
    if owner is null then raise exception 'authentication_required'; end if;
    if p_operation is null or p_revision is null or p_revision < 0
       or jsonb_typeof(p_mutations) is distinct from 'array'
       or jsonb_array_length(p_mutations) not between 1 and 1000
       or octet_length(p_mutations::text) > 33554432 then raise exception 'invalid_batch'; end if;
    fingerprint := encode(sha256(convert_to(jsonb_build_array(p_revision,p_mutations)::text,'UTF8')), 'hex');
    select revision into strict current_revision from public.clinic_vaults where owner_id = owner for update;
    select * into prior from public.clinic_transactions where owner_id = owner and operation_id = p_operation;
    if found then
        if prior.request_hash <> fingerprint then raise exception 'operation_reused'; end if;
        return prior.result_revision;
    end if;
    if current_revision <> p_revision then raise exception 'revision_conflict'; end if;
    if exists (select 1 from jsonb_array_elements(p_mutations) m
        group by m->>'collection',m->>'id' having count(*) > 1) then raise exception 'duplicate_mutation'; end if;
    for mutation in select value from jsonb_array_elements(p_mutations) loop
        if mutation->>'id' is null or mutation->>'collection' is null
           or coalesce(mutation->>'expectedVersion','') !~ '^[0-9]{1,15}$'
           or (mutation ? 'delete' and jsonb_typeof(mutation->'delete') <> 'boolean') then raise exception 'invalid_mutation'; end if;
        select version into old_version from public.clinic_records
            where owner_id = owner and collection = mutation->>'collection' and record_id = mutation->>'id';
        old_version := coalesce(old_version, 0);
        if old_version <> (mutation->>'expectedVersion')::bigint then raise exception 'record_conflict'; end if;
        if coalesce((mutation->>'delete')::boolean,false) then
            if mutation->>'collection' in ('ClinicalRecords','ClinicalRecordRevisions','SignedDocuments','AuditEvents') then
                raise exception 'immutable_record'; end if;
            delete from public.clinic_records where owner_id = owner and collection = mutation->>'collection' and record_id = mutation->>'id';
        else
            if old_version > 0 and mutation->>'collection' in ('ClinicalRecordRevisions','SignedDocuments','AuditEvents') then
                raise exception 'immutable_record'; end if;
            if jsonb_typeof(mutation->'envelope') is distinct from 'object'
                or coalesce(mutation->'envelope'->>'iv','') !~ '^[A-Za-z0-9+/]{16}$'
                or coalesce(mutation->'envelope'->>'data','') !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'invalid_envelope'; end if;
            insert into public.clinic_records(owner_id,collection,record_id,version,envelope)
                values(owner,mutation->>'collection',mutation->>'id',old_version+1,mutation->'envelope')
                on conflict(owner_id,collection,record_id) do update
                    set version=excluded.version,envelope=excluded.envelope,updated_at=now();
        end if;
    end loop;
    next_revision := current_revision+1;
    update public.clinic_vaults set revision=next_revision where owner_id=owner;
    insert into public.clinic_transactions values(owner,p_operation,fingerprint,next_revision);
    return next_revision;
end $$;

create or replace function public.clinic_replace_key(p_expected jsonb, p_replacement jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare owner uuid := public.clinic_active_owner();
begin
    if owner is null then raise exception 'authentication_required'; end if;
    if jsonb_typeof(p_replacement) is distinct from 'object'
       or p_replacement->>'owner' is distinct from owner::text
       or p_replacement->>'clinic' is distinct from public.clinic_context()->>'clinic'
       or p_replacement->>'project' is distinct from 'hvfvetprmcteajibwgxq'
       or p_replacement->>'protocol' is distinct from '2'
       or octet_length(p_replacement::text) > 16384 then raise exception 'invalid_key'; end if;
    update public.clinic_vaults set key_envelope=p_replacement
        where owner_id=owner and key_envelope=p_expected;
    if not found then raise exception 'key_conflict'; end if;
end $$;

create or replace function public.clinic_import_begin(p_import uuid,p_source uuid,p_source_revision bigint,p_count integer,p_manifest jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare owner uuid:=public.clinic_active_owner(); existing public.clinic_imports; current_revision bigint;
begin
    if owner is null then raise exception 'authentication_required'; end if;
    select revision into strict current_revision from public.clinic_vaults where owner_id=owner for update;
    select * into existing from public.clinic_imports where owner_id=owner and source_vault_id=p_source and source_revision=p_source_revision;
    if found then return jsonb_build_object('id',existing.import_id,'status',existing.status,'count',existing.expected_records); end if;
    if current_revision<>0 or exists(select 1 from public.clinic_records where owner_id=owner)
        or exists(select 1 from public.clinic_imports where owner_id=owner) then raise exception 'account_not_empty'; end if;
    if octet_length(p_manifest::text)>1048576 then raise exception 'invalid_manifest'; end if;
    insert into public.clinic_imports(owner_id,import_id,source_vault_id,source_revision,expected_records,manifest_envelope)
        values(owner,p_import,p_source,p_source_revision,p_count,p_manifest);
    return jsonb_build_object('id',p_import,'status','staging','count',p_count);
end $$;

create or replace function public.clinic_import_stage(p_import uuid,p_records jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare owner uuid:=public.clinic_active_owner(); batch jsonb; existing public.clinic_import_records; import_state public.clinic_imports; amount integer;
begin
    if owner is null then raise exception 'authentication_required'; end if;
    if jsonb_typeof(p_records) is distinct from 'array' or jsonb_array_length(p_records) not between 1 and 250
        or octet_length(p_records::text)>33554432 then raise exception 'invalid_batch'; end if;
    select * into strict import_state from public.clinic_imports where owner_id=owner and import_id=p_import for update;
    if import_state.status<>'staging' then raise exception 'import_closed'; end if;
    for batch in select value from jsonb_array_elements(p_records) loop
        if coalesce(batch->>'version','') !~ '^[1-9][0-9]{0,14}$'
            or jsonb_typeof(batch->'envelope') is distinct from 'object'
            or coalesce(batch->'envelope'->>'iv','') !~ '^[A-Za-z0-9+/]{16}$'
            or coalesce(batch->'envelope'->>'data','') !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'invalid_record'; end if;
        select * into existing from public.clinic_import_records where owner_id=owner and import_id=p_import
            and collection=batch->>'collection' and record_id=batch->>'id';
        if found then
            if existing.version<>(batch->>'version')::bigint or existing.envelope<>batch->'envelope' then raise exception 'import_record_changed'; end if;
        else
            insert into public.clinic_import_records(owner_id,import_id,collection,record_id,version,envelope)
                values(owner,p_import,batch->>'collection',batch->>'id',(batch->>'version')::bigint,batch->'envelope');
        end if;
    end loop;
    select count(*) into amount from public.clinic_import_records where owner_id=owner and import_id=p_import;
    if amount>import_state.expected_records then raise exception 'import_count_exceeded'; end if;
    return amount;
end $$;

create or replace function public.clinic_import_read(p_import uuid,p_offset integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare owner uuid:=public.clinic_active_owner(); result jsonb;
begin
    if owner is null then raise exception 'authentication_required'; end if;
    if p_offset is null or p_offset<0 or p_offset>100000 then raise exception 'invalid_offset'; end if;
    select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) into result from
        (select collection,record_id as id,version,envelope from public.clinic_import_records
        where owner_id=owner and import_id=p_import order by collection,record_id limit 250 offset p_offset) r;
    return result;
end $$;

create or replace function public.clinic_import_finish(p_import uuid,p_manifest jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare owner uuid:=public.clinic_active_owner(); import_state public.clinic_imports; current_revision bigint; amount integer;
begin
    if owner is null then raise exception 'authentication_required'; end if;
    select revision into strict current_revision from public.clinic_vaults where owner_id=owner for update;
    select * into strict import_state from public.clinic_imports where owner_id=owner and import_id=p_import for update;
    if import_state.manifest_envelope is distinct from p_manifest then raise exception 'manifest_changed'; end if;
    if import_state.status='committed' then return 1; end if;
    if current_revision<>0 or exists(select 1 from public.clinic_records where owner_id=owner) then raise exception 'account_not_empty'; end if;
    select count(*) into amount from public.clinic_import_records where owner_id=owner and import_id=p_import;
    if amount<>import_state.expected_records then raise exception 'import_incomplete'; end if;
    insert into public.clinic_records(owner_id,collection,record_id,version,envelope)
        select owner_id,collection,record_id,version,envelope from public.clinic_import_records where owner_id=owner and import_id=p_import;
    update public.clinic_vaults set revision=1 where owner_id=owner;
    update public.clinic_imports set status='committed' where owner_id=owner and import_id=p_import;
    -- Staging ciphertext is retained for retry verification. No clinical source is deleted.
    return 1;
end $$;

commit;
