begin;

-- Weekly goals (0025) replaced it: the app no longer reads or writes this column.
alter table roxcoach.athlete_profiles drop column weekly_hours_cap;

insert into roxcoach.schema_migrations (filename) values ('0039_remove_weekly_hours_cap.sql');
commit;
