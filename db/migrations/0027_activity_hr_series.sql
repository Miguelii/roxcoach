begin;

-- Mean heart rate per 5 s bucket of one activity, built from the file's track points:
-- {"v": 1, "step_s": 5, "points": [[offset_s, bpm], ...]}, offsets from started_at. Null means not
-- computed yet; an empty points array means computed and the file had no usable heart rate. Read
-- by the heart rate chart of the free activity page.
alter table roxcoach.activities
    add column hr_series jsonb;

comment on column roxcoach.activities.hr_series is
    'Heart rate series {v: 1, step_s: 5, points: [[offset_s, bpm]]}; null = not computed.';

insert into roxcoach.schema_migrations (filename) values ('0027_activity_hr_series.sql');
commit;
