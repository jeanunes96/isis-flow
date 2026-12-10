-- Preparação aditiva. Não altera nem importa qualquer cofre local.
-- Payloads são envelopes criptografados pelo cliente, nunca registros em claro.
begin;

create table public.clinic_vaults (
    owner_id uuid primary key references auth.users(id) on delete restrict,
    vault_id uuid not null unique,
    key_envelope jsonb not null,
    revision bigint not null default 0 check (revision >= 0),
    created_at timestamptz not null default now(),
    constraint key_envelope_object check (jsonb_typeof(key_envelope) = 'object')
);

create table public.clinic_records (
    owner_id uuid not null references public.clinic_vaults(owner_id) on delete restrict,
    collection text not null check (collection in (
      'Patients','Appointments','ClinicalRecords','ClinicalRecordRevisions',
      'AnamnesisTemplates','AnamnesisResponses','ConsentTemplates','SignedDocuments',
      'Procedures','ProcedureSessions','FacialMappings','Photos','TreatmentPlans',
      'Quotes','FinancialTransactions','PaymentInstallments','Products','ProductBatches',
      'InventoryMovements','Suppliers','Tasks','AuditEvents','Settings','BackupMetadata')),
    record_id text not null check (record_id ~ '^[a-zA-Z0-9_-]{1,100}$'),
    version bigint not null check (version > 0),
    envelope jsonb not null check (jsonb_typeof(envelope) = 'object'),
    updated_at timestamptz not null default now(),
    primary key (owner_id, collection, record_id)
);

create table public.clinic_imports (
    owner_id uuid not null references public.clinic_vaults(owner_id) on delete restrict,
    import_id uuid not null,
    source_vault_id uuid not null,
    source_revision bigint not null check (source_revision >= 0),
    expected_records integer not null check (expected_records between 0 and 100000),
    manifest_envelope jsonb not null check (jsonb_typeof(manifest_envelope) = 'object'),
    status text not null default 'staging' check (status in ('staging','verified','committed')),
    created_at timestamptz not null default now(),
    primary key(owner_id, import_id),
    unique(owner_id, source_vault_id, source_revision)
);

alter table public.clinic_vaults enable row level security;
alter table public.clinic_records enable row level security;
alter table public.clinic_imports enable row level security;

create policy own_vault_read on public.clinic_vaults for select to authenticated
    using (owner_id = (select auth.uid()));
create policy own_records_read on public.clinic_records for select to authenticated
    using (owner_id = (select auth.uid()));
create policy own_imports_read on public.clinic_imports for select to authenticated
    using (owner_id = (select auth.uid()));

-- Escrita permanece fechada até implementar e testar RPCs atômicas/versionadas.
revoke all on public.clinic_vaults, public.clinic_records, public.clinic_imports from anon, authenticated;
grant select on public.clinic_vaults, public.clinic_records, public.clinic_imports to authenticated;

-- RPCs own all mutations. No caller-supplied owner identifier is accepted.
create table public.clinic_transactions (
    owner_id uuid not null references public.clinic_vaults(owner_id) on delete restrict,
    operation_id uuid not null,
    request_hash text not null,
    result_revision bigint not null,
    primary key(owner_id, operation_id)
);
alter table public.clinic_transactions enable row level security;
revoke all on public.clinic_transactions from anon, authenticated;

create function public.clinic_initialize(p_vault uuid, p_key jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare owner uuid := auth.uid(); existing public.clinic_vaults;
begin
    if owner is null then raise exception 'authentication_required'; end if;
    if jsonb_typeof(p_key) is distinct from 'object'
       or p_key->>'owner' is distinct from owner::text
       or p_key->>'project' is distinct from 'hvfvetprmcteajibwgxq'
       or p_key->>'protocol' is distinct from '1'
       or octet_length(p_key::text) > 16384 then raise exception 'invalid_key'; end if;
    insert into public.clinic_vaults(owner_id, vault_id, key_envelope)
        values(owner, p_vault, p_key) on conflict(owner_id) do nothing;
    select * into strict existing from public.clinic_vaults where owner_id = owner;
    -- Retry never replaces an existing account key, even on a second device.
    return jsonb_build_object('vault', existing.vault_id, 'key', existing.key_envelope, 'revision', existing.revision);
end $$;

create function public.clinic_snapshot()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare owner uuid := auth.uid(); result jsonb;
begin
    if owner is null then raise exception 'authentication_required'; end if;
    -- A single SQL statement gives one consistent MVCC snapshot.
    select jsonb_build_object('vault', v.vault_id, 'key', v.key_envelope, 'revision', v.revision,
        'records', coalesce((select jsonb_agg(jsonb_build_object('collection', r.collection,
            'id', r.record_id, 'version', r.version, 'envelope', r.envelope) order by r.collection, r.record_id)
            from public.clinic_records r where r.owner_id = owner), '[]'::jsonb))
        into result from public.clinic_vaults v where v.owner_id = owner;
    return result;
end $$;

create function public.clinic_commit(p_operation uuid, p_revision bigint, p_mutations jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare owner uuid := auth.uid(); current_revision bigint; prior public.clinic_transactions;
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

-- Key rotation is independent of the clinical revision. CAS allows an interrupted
-- password change to retain both wrappers until Auth accepts the new password.
create function public.clinic_replace_key(p_expected jsonb, p_replacement jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare owner uuid := auth.uid();
begin
    if owner is null then raise exception 'authentication_required'; end if;
    if jsonb_typeof(p_replacement) is distinct from 'object'
       or p_replacement->>'owner' is distinct from owner::text
       or p_replacement->>'project' is distinct from 'hvfvetprmcteajibwgxq'
       or p_replacement->>'protocol' is distinct from '1'
       or octet_length(p_replacement::text) > 16384 then raise exception 'invalid_key'; end if;
    update public.clinic_vaults set key_envelope=p_replacement
        where owner_id=owner and key_envelope=p_expected;
    if not found then raise exception 'key_conflict'; end if;
end $$;

revoke all on function public.clinic_initialize(uuid,jsonb), public.clinic_snapshot(),
    public.clinic_commit(uuid,bigint,jsonb), public.clinic_replace_key(jsonb,jsonb) from public, anon;
grant execute on function public.clinic_initialize(uuid,jsonb), public.clinic_snapshot(),
    public.clinic_commit(uuid,bigint,jsonb), public.clinic_replace_key(jsonb,jsonb) to authenticated;

create table public.clinic_import_records (
    like public.clinic_records including constraints including defaults,
    import_id uuid not null,
    primary key(owner_id,import_id,collection,record_id),
    foreign key(owner_id,import_id) references public.clinic_imports(owner_id,import_id)
);
alter table public.clinic_import_records enable row level security;
revoke all on public.clinic_import_records from anon,authenticated;

create function public.clinic_import_begin(p_import uuid,p_source uuid,p_source_revision bigint,p_count integer,p_manifest jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare owner uuid:=auth.uid(); existing public.clinic_imports; current_revision bigint;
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

create function public.clinic_import_stage(p_import uuid,p_records jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare owner uuid:=auth.uid(); batch jsonb; existing public.clinic_import_records; import_state public.clinic_imports; amount integer;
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

create function public.clinic_import_read(p_import uuid,p_offset integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare owner uuid:=auth.uid(); result jsonb;
begin
    if owner is null then raise exception 'authentication_required'; end if;
    if p_offset is null or p_offset<0 or p_offset>100000 then raise exception 'invalid_offset'; end if;
    select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) into result from
        (select collection,record_id as id,version,envelope from public.clinic_import_records
        where owner_id=owner and import_id=p_import order by collection,record_id limit 250 offset p_offset) r;
    return result;
end $$;

create function public.clinic_import_finish(p_import uuid,p_manifest jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare owner uuid:=auth.uid(); import_state public.clinic_imports; current_revision bigint; amount integer;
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

revoke all on function public.clinic_import_begin(uuid,uuid,bigint,integer,jsonb),public.clinic_import_stage(uuid,jsonb),
    public.clinic_import_read(uuid,integer),public.clinic_import_finish(uuid,jsonb) from public,anon;
grant execute on function public.clinic_import_begin(uuid,uuid,bigint,integer,jsonb),public.clinic_import_stage(uuid,jsonb),
    public.clinic_import_read(uuid,integer),public.clinic_import_finish(uuid,jsonb) to authenticated;

commit;
