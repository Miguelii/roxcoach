begin;

-- One point per 5 s bucket of a run, built from the samples of the file or the Zepp detail:
-- {"v": 1, "step_s": 5, "points": [[offset_s, distance_m, lat, lon, hr, speed_mps], ...]}, offsets
-- from started_at, lat/lon/hr/speed null when unknown. Null means not computed yet (or not a run);
-- an empty points array means computed with no usable samples. Read by the run page map and chart.
alter table roxcoach.activities
    add column track jsonb;

comment on column roxcoach.activities.track is
    'Run track {v: 1, step_s: 5, points: [[offset_s, distance_m, lat, lon, hr, speed_mps]]}; null = not computed.';

insert into roxcoach.schema_migrations (filename) values ('0028_activity_track.sql');
commit;
