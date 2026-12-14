import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const { PGlite } = await import(process.env.PGLITE_MODULE || '../.tools/pglite/package/dist/index.js');
const db = new PGlite();
const a = '11111111-1111-4111-8111-111111111111', b = '22222222-2222-4222-8222-222222222222';
const clinicA='aaaaaaaa-1111-4111-8111-111111111111', clinicB='bbbbbbbb-2222-4222-8222-222222222222';
const protocol = process.env.ACCOUNT_PROTOCOL === '1' ? 1 : 2;
try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
        create table auth.users(id uuid primary key);
        create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
        grant usage on schema auth,public to anon,authenticated;
        grant execute on function auth.uid() to anon,authenticated;
        insert into auth.users values('${a}'),('${b}');`);
    await db.exec(await readFile(new URL('../supabase/migrations/202612080001_account_storage.sql', import.meta.url), 'utf8'));
    if (protocol === 2) {
        await db.exec(await readFile(new URL('../supabase/migrations/202612100002_clinic_identity.sql', import.meta.url), 'utf8'));
        await db.query('insert into clinics(id) values($1),($2)',[clinicA,clinicB]);
        await db.query('insert into clinic_memberships(user_id,clinic_id) values($1,$2),($3,$4)',[a,clinicA,b,clinicB]);
    }
    async function as(owner, action, role = 'authenticated') {
        await db.exec(`set role ${role}`);
        await db.query("select set_config('request.jwt.claim.sub',$1,false)", [owner || '']);
        try { return await action(); } finally { await db.exec('reset role'); }
    }
    const key = owner => ({ owner, project: 'hvfvetprmcteajibwgxq', protocol, ...(protocol===2?{clinic:owner===a?clinicA:clinicB}:{}) });
    const init = (owner, vault) => as(owner, () => db.query('select clinic_initialize($1,$2::jsonb)', [vault, JSON.stringify(key(owner))]));
    await init(a, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    await init(b, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
    await assert.rejects(as(null, () => db.query('select clinic_snapshot()'), 'anon'));
    await assert.rejects(as(null, () => db.query('select clinic_snapshot()')));
    await assert.rejects(as(a, () => db.query('insert into clinic_vaults(owner_id,vault_id,key_envelope) values($1,$2,$3)', [a,a,'{}'])));
    const row = { collection: 'Patients', id: 'patient-1', expectedVersion: 0,
        envelope: { iv: 'AAAAAAAAAAAAAAAA', data: 'Y2lwaGVydGV4dA==' } };
    const operation = '33333333-3333-4333-8333-333333333333';
    const commit = (owner, id, revision, rows) => as(owner, () => db.query('select clinic_commit($1,$2,$3::jsonb) as revision', [id,revision,JSON.stringify(rows)]));
    assert.equal((await commit(a,operation,0,[row])).rows[0].revision,1);
    assert.equal((await commit(a,operation,0,[row])).rows[0].revision,1);
    await assert.rejects(commit(a,operation,0,[{...row,id:'changed'}]), /operation_reused/);
    const next = () => crypto.randomUUID();
    await assert.rejects(commit(a,next(),0,[{...row,id:'stale'}]), /revision_conflict/);
    await assert.rejects(commit(a,next(),1,[row]), /record_conflict/);
    const bRows = await as(b, () => db.query('select * from clinic_records'));
    assert.equal(bRows.rows.length,0);
    const aRows = await as(a, () => db.query('select * from clinic_records where owner_id=$1',[b]));
    assert.equal(aRows.rows.length,0);
    // Failed second mutation must roll back the entire clinical transaction.
    await assert.rejects(commit(a,next(),1,[{...row,id:'rollback'}, {...row,collection:'Unknown',id:'invalid'}]));
    const snapshot = await as(a, () => db.query('select clinic_snapshot() as value'));
    assert.equal(snapshot.rows[0].value.revision,1);
    assert.deepEqual(snapshot.rows[0].value.records.map(r => r.id),['patient-1']);
    await commit(a,next(),1,[{...row,collection:'SignedDocuments',id:'signed-1'}]);
    await assert.rejects(commit(a,next(),2,[{...row,collection:'SignedDocuments',id:'signed-1',expectedVersion:1}]), /immutable_record/);
    await assert.rejects(commit(a,next(),2,[{...row,collection:'SignedDocuments',id:'signed-1',expectedVersion:1,delete:true}]), /immutable_record/);
    await assert.rejects(as(a, () => db.query('select clinic_replace_key($1,$2)',[key(a),key(b)])), /invalid_key/);
    const changed = {...key(a), pending: 'encrypted-placeholder'};
    await as(a, () => db.query('select clinic_replace_key($1,$2)',[key(a),changed]));
    await assert.rejects(as(a, () => db.query('select clinic_replace_key($1,$2)',[key(a),changed])), /key_conflict/);
    await init(a,'cccccccc-cccc-4ccc-8ccc-cccccccccccc');
    const preserved = await as(a, () => db.query('select clinic_snapshot() as value'));
    assert.deepEqual(preserved.rows[0].value.key,changed);
    // Stage import into the other, empty account. It stays invisible until promoted.
    const importId = next(), sourceId = next(), manifest = { iv:'AAAAAAAAAAAAAAAA',data:'bWFuaWZlc3Q=' };
    const beginImport = () => as(b,()=>db.query('select clinic_import_begin($1,$2,7,2,$3)',[importId,sourceId,manifest]));
    await beginImport();
    const staged = [{...row,version:4}, {...row,id:'patient-2',version:8}];
    const stage = rows => as(b,()=>db.query('select clinic_import_stage($1,$2)',[importId,rows]));
    const finish = () => as(b,()=>db.query('select clinic_import_finish($1,$2)',[importId,manifest]));
    await stage([staged[0]]);
    await stage([staged[0]]);
    await assert.rejects(finish(), /import_incomplete/);
    assert.equal((await as(b,()=>db.query('select * from clinic_records'))).rows.length,0);
    assert.deepEqual((await as(a,()=>db.query('select clinic_import_read($1,0) as rows',[importId]))).rows[0].rows,[]);
    await assert.rejects(stage([{...staged[0],version:5}]), /import_record_changed/);
    await stage([staged[1]]);
    await finish();
    await finish();
    await beginImport();
    const imported = (await as(b,()=>db.query('select clinic_snapshot() as snapshot'))).rows[0].snapshot;
    assert.equal(imported.revision,1);
    assert.deepEqual(imported.records.map(r=>r.version),[4,8]);
    await assert.rejects(stage([staged[0]]), /import_closed/);
    if (protocol===2) {
        const outsider=crypto.randomUUID();
        await db.query('insert into auth.users(id) values($1)',[outsider]);
        await assert.rejects(as(outsider,()=>db.query('select clinic_context()')), /clinic_membership_required/);
        await assert.rejects(as(a,()=>db.query('select clinic_initialize($1,$2)',[crypto.randomUUID(),{...key(a),clinic:clinicB}])), /invalid_key/);
        assert.equal(imported.clinic,clinicB);
        assert.equal(imported.owner,b);
        assert.equal((await as(a,()=>db.query('select clinic_context() as c'))).rows[0].c.clinic,clinicA);
        await assert.rejects(as(a,()=>db.query('update clinic_memberships set clinic_id=$1 where user_id=$2',[clinicB,a])));
        await assert.rejects(db.query('update clinic_memberships set clinic_id=$1 where user_id=$2',[crypto.randomUUID(),a]), /membership_identity_immutable/);
        await assert.rejects(db.query('delete from clinic_memberships where user_id=$1',[a]), /deactivate_membership_instead/);
        await db.query('update clinic_memberships set active=false where user_id=$1',[a]);
        await assert.rejects(as(a,()=>db.query('select clinic_snapshot()')), /clinic_membership_required/);
        await assert.rejects(as(a,()=>db.query('select * from clinic_records')), /clinic_membership_required/);
        await assert.rejects(commit(a,next(),2,[{...row,id:'revoked'}]), /clinic_membership_required/);
    }
    console.log('PASS: PostgreSQL local, RLS com duas contas, anônimo bloqueado, RPC atômica, repetição, conflitos, imutabilidade e CAS de chave.');
} finally { await db.close(); }
