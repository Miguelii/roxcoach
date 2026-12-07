type IronmanDay = { day: string; sessions: string }

export const IRONMAN_WEEK: IronmanDay[] = [
    { day: 'Monday', sessions: 'Easy swim + gym, lower body' },
    { day: 'Tuesday', sessions: 'Hard bike + optional easy run' },
    { day: 'Wednesday', sessions: 'Tempo run + upper body' },
    { day: 'Thursday', sessions: 'Rest or mobility' },
    { day: 'Friday', sessions: 'VO2max swim + aerobic bike' },
    { day: 'Saturday', sessions: 'Long ride + run off the bike' },
    { day: 'Sunday', sessions: 'Long run + upper body' },
]

// Sent in the system prompt only while the context has the Ironman week section.
export const IRONMAN_WEEK_RULE =
    '- The athlete is training for an Ironman: the Ironman week section of the ATHLETE DATA is written by the app, not the athlete. When suggesting a session or planning the week, start from the session of that weekday, then adapt it to what the athlete already did this week and to the weekly goals, keep the hard runs cap, and never make up a missed hard session (hard bike, tempo run, VO2max swim) by adding it on top of another day.'
