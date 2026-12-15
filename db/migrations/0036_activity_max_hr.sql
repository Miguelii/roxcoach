begin;

create function roxcoach.update_athlete_max_hr_from_activity()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
    activity_max_hr integer;
begin
    if new.max_hr is null then
        return new;
    end if;

    activity_max_hr := round(new.max_hr)::integer;
    if activity_max_hr < 120 or activity_max_hr > 230 then
        return new;
    end if;

    update roxcoach.athlete_profiles
    set max_hr = activity_max_hr
    where user_id = new.user_id
      and (max_hr is null or max_hr < activity_max_hr)
      and (resting_hr is null or resting_hr < activity_max_hr);

    return new;
end;
$$;

create trigger update_athlete_max_hr_from_activity
    after insert or update of max_hr on roxcoach.activities
    for each row execute function roxcoach.update_athlete_max_hr_from_activity();

insert into roxcoach.schema_migrations (filename) values ('0036_activity_max_hr.sql');
commit;
