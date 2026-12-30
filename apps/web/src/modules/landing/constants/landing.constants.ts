type TextItem = { title: string; description: string }

type FaqItem = { question: string; answer: string }

type CoachQuestion = { question: string; source: string }

export const NAV_LINKS = [
    { href: '#features', label: 'Features' },
    { href: '#faq', label: 'FAQ' },
]

export const PREVIEW_CARDS: TextItem[] = [
    {
        title: 'Follow your progress',
        description: 'Weekly goals, volume and trends for your runs, rides and strength.',
    },
    {
        title: 'See every workout',
        description: 'One calendar for all your training and the races you are building to.',
    },
    {
        title: 'Ask your coach',
        description: 'An AI coach that answers from your own training, goals and races.',
    },
]

export const CAPABILITIES: TextItem[] = [
    {
        title: 'Set your race goal',
        description: 'Add a race with a target time and see the days left to the start line.',
    },
    {
        title: 'Plan your week',
        description: 'Choose weekly targets for distance, run types and strength sessions.',
    },
    {
        title: 'Compare two runs',
        description: 'Put two runs side by side: the differences, the charts and the splits.',
    },
]

export const COACH_QUESTIONS: CoachQuestion[] = [
    {
        question: 'Am I on track for my next event?',
        source: 'Looks at your race, its target time and your recent training',
    },
    {
        question: 'How is my training going?',
        source: 'Looks at your weekly goals and the workouts you logged',
    },
    {
        question: 'What should I do this week?',
        source: 'Looks at what you have done so far and what your goals ask for',
    },
]

export const FAQ_ITEMS: FaqItem[] = [
    {
        question: 'What is Roxcoach and who is it for?',
        answer: 'Roxcoach is a training coach for endurance and strength athletes. It keeps runs, rides, strength sessions and races in one place and helps you see where your training is going.',
    },
    {
        question: 'How do I bring in my workouts?',
        answer: 'Connect the apps you already train with, upload the activity files from your watch, or log strength sets by hand.',
    },
    {
        question: 'Does it sync on its own?',
        answer: 'No. A sync starts only when you press Sync. It then runs in the background while you keep using the app.',
    },
    {
        question: 'What does the coach know about me?',
        answer: 'Your training profile, weekly goals, races with their target times and your workouts. Your account name, email and user id are not sent to the AI model.',
    },
    {
        question: 'Can the coach change my data?',
        answer: 'No. The coach can only read. Races, goals and workouts change only when you edit them.',
    },
    {
        question: 'How do I get started?',
        answer: 'Sign in, add your weekly goals and your next race, then upload a workout or connect an integration.',
    },
]
