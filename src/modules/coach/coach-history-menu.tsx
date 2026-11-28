import { CheckIcon, HistoryIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { POPOVER_DRAWER_ROW_CLASSES, PopoverDrawer } from '@/components/ui/popover-drawer'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { formatConversationDate } from '@/modules/coach/utils'

export type ConversationSummary = { id: string; title: string | null; updatedAt: string }

type Props = {
    // Undefined while the list loads.
    conversations: ConversationSummary[] | undefined
    currentId: string | null
    onNew: () => void
    onOpen: (id: string) => void
    onDelete: (id: string) => void
}

type ListProps = {
    conversations: ConversationSummary[] | undefined
    currentId: string | null
    onOpen: (id: string) => void
    onAskDelete: (conversation: ConversationSummary) => void
}

// A conversation is untitled until its first exchange names it.
const titleOf = (title: string | null) => title ?? 'Untitled conversation'

function ConversationList({ conversations, currentId, onOpen, onAskDelete }: ListProps) {
    if (conversations === undefined) {
        return (
            <div data-testid="coach-history-loading" aria-busy="true" className="space-y-1 p-1">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-4/5" />
            </div>
        )
    }

    if (conversations.length === 0) {
        return (
            <p
                data-testid="coach-history-empty"
                className="px-3 py-2 text-sm text-muted-foreground"
            >
                No past conversations yet. Your chats with the coach will show up here.
            </p>
        )
    }

    return (
        <ul className="max-h-80 space-y-0.5 overflow-y-auto overscroll-contain">
            {conversations.map((conversation) => {
                const current = conversation.id === currentId
                const title = titleOf(conversation.title)
                return (
                    <li
                        key={conversation.id}
                        data-testid="coach-history-item"
                        className="group/row flex items-center gap-1"
                    >
                        <button
                            type="button"
                            data-testid="coach-history-open"
                            aria-current={current ? 'true' : undefined}
                            className={cn(
                                POPOVER_DRAWER_ROW_CLASSES,
                                'min-w-0 flex-1',
                                current && 'bg-muted'
                            )}
                            onClick={() => onOpen(conversation.id)}
                        >
                            <span className="grid min-w-0 flex-1">
                                <span
                                    data-testid="coach-history-title"
                                    className={cn('truncate', current && 'font-medium')}
                                >
                                    {title}
                                </span>
                                <span
                                    data-testid="coach-history-date"
                                    className="text-xs text-muted-foreground tabular-nums"
                                >
                                    {formatConversationDate(conversation.updatedAt)}
                                </span>
                            </span>
                            {current ? (
                                <CheckIcon
                                    className="size-4 shrink-0 text-muted-foreground"
                                    aria-hidden="true"
                                />
                            ) : null}
                        </button>
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete ${title}`}
                            data-testid="coach-history-delete"
                            className={cn(
                                'size-11 text-muted-foreground transition-opacity hover:text-destructive md:size-9',
                                'pointer-fine:opacity-0 pointer-fine:group-hover/row:opacity-100 pointer-fine:group-focus-within/row:opacity-100'
                            )}
                            onClick={() => onAskDelete(conversation)}
                        >
                            <Trash2Icon />
                        </Button>
                    </li>
                )
            })}
        </ul>
    )
}

export function CoachHistoryMenu({ conversations, currentId, onNew, onOpen, onDelete }: Props) {
    const [open, setOpen] = useState(false)
    const [confirmOpen, setConfirmOpen] = useState(false)
    // Kept after the dialog closes so its copy does not change during the exit animation.
    const [toDelete, setToDelete] = useState<ConversationSummary | null>(null)

    return (
        <>
            <PopoverDrawer
                open={open}
                onOpenChange={setOpen}
                title="Conversations"
                description="Start a new conversation or pick up a past one."
                testId="coach-menu"
                align="end"
                trigger={{
                    testId: 'coach-menu-trigger',
                    ariaLabel: 'Conversations',
                    className: cn(
                        buttonVariants({ variant: 'ghost', size: 'icon' }),
                        open && 'bg-muted'
                    ),
                    children: <HistoryIcon aria-hidden="true" />,
                }}
            >
                <button
                    type="button"
                    data-testid="coach-new-conversation"
                    className={cn(POPOVER_DRAWER_ROW_CLASSES, 'font-medium')}
                    onClick={() => {
                        setOpen(false)
                        onNew()
                    }}
                >
                    <PlusIcon className="size-4 shrink-0" aria-hidden="true" />
                    New conversation
                </button>
                <Separator className="my-1.5" />
                <p className="px-3 pt-1 pb-1.5 text-xs font-medium text-muted-foreground">Recent</p>
                <ConversationList
                    conversations={conversations}
                    currentId={currentId}
                    onOpen={(id) => {
                        setOpen(false)
                        if (id !== currentId) onOpen(id)
                    }}
                    onAskDelete={(conversation) => {
                        setOpen(false)
                        setToDelete(conversation)
                        setConfirmOpen(true)
                    }}
                />
            </PopoverDrawer>
            <ConfirmDialog
                open={confirmOpen}
                onOpenChange={setConfirmOpen}
                title="Delete conversation?"
                description={`"${titleOf(toDelete?.title ?? null)}" and its messages will be deleted. This cannot be undone.`}
                descriptionTestId="coach-delete-description"
                testId="coach-delete-dialog"
                cancelLabel="Cancel"
                cancelTestId="coach-delete-cancel"
                primaryAction={
                    <Button
                        type="button"
                        variant="destructive"
                        data-testid="coach-delete-confirm"
                        onClick={() => {
                            setConfirmOpen(false)
                            if (toDelete) onDelete(toDelete.id)
                        }}
                    >
                        Delete
                    </Button>
                }
            />
        </>
    )
}
