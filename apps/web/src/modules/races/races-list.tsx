'use client'

import { PlusIcon } from 'lucide-react'
import { useState } from 'react'
import type { HyroxDivision } from '@roxcoach/bff/core/constants/hyrox.constants'
import type { RaceDTO, RaceInput } from '@roxcoach/bff/modules/races/types'
import { Button } from '@/components/ui/button'
import { CompleteRaceDialog } from '@/modules/races/complete-race-dialog'
import { RaceCardView } from '@/modules/races/race-card-view'
import { RaceFormDrawer } from '@/modules/races/race-form-drawer'
import { raceToFormValues } from '@/modules/races/use-race-form'

type Props = {
    races: RaceDTO[]
    today: string
    defaultDivision: HyroxDivision | null
    onCreate: (input: RaceInput) => Promise<void>
    onUpdate: (id: string, input: RaceInput) => Promise<void>
    onComplete: (id: string, resultTimeS: number) => Promise<void>
    onCancel: (id: string) => Promise<void>
    onRestore: (id: string) => Promise<void>
    onDelete: (id: string) => Promise<void>
}

type Dialog =
    | { kind: 'create' }
    | { kind: 'edit'; race: RaceDTO }
    | { kind: 'complete'; race: RaceDTO }

// Upcoming races by date, then a collapsed history (completed and cancelled, newest first).
export function RacesList({
    races,
    today,
    defaultDivision,
    onCreate,
    onUpdate,
    onComplete,
    onCancel,
    onRestore,
    onDelete,
}: Props) {
    const [pendingId, setPendingId] = useState<string | null>(null)
    const [dialog, setDialog] = useState<Dialog | null>(null)
    const [formInstance, setFormInstance] = useState(0)
    // Keeps the last dialog content mounted while the closing animation runs.
    const [last, setLast] = useState<Dialog>({ kind: 'create' })
    const open = (next: Dialog) => {
        setLast(next)
        setDialog(next)
        if (next.kind === 'create' || next.kind === 'edit')
            setFormInstance((current) => current + 1)
    }
    const withPending = async (id: string, action: (id: string) => Promise<void>) => {
        setPendingId(id)
        try {
            await action(id)
        } finally {
            setPendingId(null)
        }
    }
    const close = () => setDialog(null)

    const upcoming = races
        .filter((race) => race.status === 'upcoming')
        .toSorted((a, b) => a.raceDate.localeCompare(b.raceDate) || a.id.localeCompare(b.id))
    const history = races
        .filter((race) => race.status !== 'upcoming')
        .toSorted((a, b) => b.raceDate.localeCompare(a.raceDate) || a.id.localeCompare(b.id))

    const card = (race: RaceDTO) => (
        <RaceCardView
            key={race.id}
            race={race}
            today={today}
            pending={pendingId === race.id}
            onEdit={(item) => open({ kind: 'edit', race: item })}
            onComplete={(item) => open({ kind: 'complete', race: item })}
            onCancel={(item) => withPending(item.id, onCancel)}
            onRestore={(item) => withPending(item.id, onRestore)}
            onDelete={(item) => withPending(item.id, onDelete)}
        />
    )

    return (
        <div className="space-y-6">
            <div className="flex justify-end">
                <Button
                    className="w-full md:max-w-37.5"
                    data-testid="race-new"
                    onClick={() => open({ kind: 'create' })}
                >
                    <PlusIcon />
                    New event
                </Button>
            </div>

            {races.length === 0 ? (
                <p data-testid="races-empty" className="text-sm text-muted-foreground">
                    No events yet. Add one so your coach knows your goal.
                </p>
            ) : null}

            {upcoming.length > 0 ? (
                <div data-testid="races-upcoming" className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {upcoming.map((race) => card(race))}
                </div>
            ) : null}

            {history.length > 0 ? (
                <details data-testid="races-history" className="space-y-4">
                    <summary className="cursor-pointer text-sm font-medium">
                        History ({history.length})
                    </summary>
                    <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                        {history.map((race) => card(race))}
                    </div>
                </details>
            ) : null}

            <RaceFormDrawer
                key={formInstance}
                mode={last.kind === 'edit' ? 'edit' : 'create'}
                defaults={last.kind === 'edit' ? raceToFormValues(last.race) : null}
                status={last.kind === 'edit' ? last.race.status : undefined}
                today={today}
                defaultDivision={defaultDivision}
                open={dialog?.kind === 'create' || dialog?.kind === 'edit'}
                onOpenChange={(next) => {
                    if (!next) close()
                }}
                onSubmit={async (input) => {
                    if (last.kind === 'edit') await onUpdate(last.race.id, input)
                    else await onCreate(input)
                }}
            />
            <CompleteRaceDialog
                race={last.kind === 'complete' ? last.race : null}
                open={dialog?.kind === 'complete'}
                onOpenChange={(next) => {
                    if (!next) close()
                }}
                onSubmit={onComplete}
            />
        </div>
    )
}
