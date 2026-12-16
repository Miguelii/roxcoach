begin;

-- PostgreSQL cannot use an enum value in the transaction that adds it. Same rebuild as 0020: keep
-- existing rows by going through text.
create type roxcoach.activity_source_with_coros as enum ('strava', 'manual', 'lyfta', 'zepp', 'coros');

alter table roxcoach.activities
    alter column source type text using source::text;

drop type roxcoach.activity_source;
alter type roxcoach.activity_source_with_coros rename to activity_source;

alter table roxcoach.activities
    alter column source type roxcoach.activity_source using source::roxcoach.activity_source;

-- COROS runs one OAuth server per region, and a client ID only exists in the region that issued it.
create table roxcoach.coros_connections (
    user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
    issuer text not null,
    client_id text not null,
    encrypted_access_token text not null,
    encrypted_refresh_token text not null,
    access_token_expires_at timestamptz not null,
    needs_reconnect boolean not null default false,
    synced_through date,
    last_synced_at timestamptz,
    sync_status roxcoach.sync_status not null default 'idle',
    sync_started_at timestamptz,
    sync_finished_at timestamptz,
    sync_run_id text,
    sync_result jsonb,
    sync_error text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- One pending authorization per athlete: starting again replaces the previous one.
create table roxcoach.coros_oauth_states (
    user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
    state_hash text not null,
    issuer text not null,
    client_id text not null,
    encrypted_verifier text not null,
    expires_at timestamptz not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- Apart from the connection, so disconnecting and connecting again does not reset the quota.
create table roxcoach.coros_fit_quotas (
    user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
    reserved_at timestamptz[] not null default '{}',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create trigger set_updated_at before update on roxcoach.coros_connections
    for each row execute function roxcoach.set_updated_at();
create trigger set_updated_at before update on roxcoach.coros_oauth_states
    for each row execute function roxcoach.set_updated_at();
create trigger set_updated_at before update on roxcoach.coros_fit_quotas
    for each row execute function roxcoach.set_updated_at();

alter table roxcoach.coros_connections enable row level security;
alter table roxcoach.coros_oauth_states enable row level security;
alter table roxcoach.coros_fit_quotas enable row level security;
revoke all on roxcoach.coros_connections from authenticated, anon;
revoke all on roxcoach.coros_oauth_states from authenticated, anon;
revoke all on roxcoach.coros_fit_quotas from authenticated, anon;

-- COROS allows 50 FIT downloads in 24 hours. True when this call reserved one of them. The row lock
-- of the upsert serializes parallel calls, and the condition is checked again on the locked row.
create function roxcoach.reserve_coros_fit_download(p_user_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
    insert into roxcoach.coros_fit_quotas as quota (user_id, reserved_at)
    values (p_user_id, array[now()])
    on conflict (user_id) do update
        set reserved_at = array(
            select reserved from unnest(quota.reserved_at) as reserved
            where reserved > now() - interval '24 hours'
        ) || now()
        where (
            select count(*) from unnest(quota.reserved_at) as reserved
            where reserved > now() - interval '24 hours'
        ) < 50;

    return found;
end;
$$;

revoke all on function roxcoach.reserve_coros_fit_download(uuid) from public, anon, authenticated;
grant execute on function roxcoach.reserve_coros_fit_download(uuid) to service_role;

insert into roxcoach.schema_migrations (filename) values ('0038_coros.sql');
commit;
