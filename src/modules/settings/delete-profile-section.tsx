'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { AUTH_PAGE_PATH } from '@/_bff/core/constants/auth.constants'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useTRPC } from '@/lib/trpc'

// Toasted for every failure; the server error is an internal code.
const DELETE_ERROR_COPY = 'Could not delete your profile. Nothing was removed, try again.'

// Danger zone at the end of the profile tab. Deleting removes the account and every piece of data
// the athlete has in Roxcoach (profile, goals, events, workouts and files, coach chats, Lyfta
// connection), so it always asks first.
export function DeleteProfileSection() {
    const trpc = useTRPC()
    const router = useRouter()
    const queryClient = useQueryClient()
    const deleteAccount = useMutation(trpc.athlete.deleteAccount.mutationOptions())
    const [open, setOpen] = useState(false)

    const onConfirm = async () => {
        const request: Promise<{ status: 200 }> = deleteAccount.mutateAsync()
        try {
            await request
        } catch {
            toast.error(DELETE_ERROR_COPY)
            return
        }
        // Drop everything cached for this user before leaving the app.
        queryClient.clear()
        router.replace(AUTH_PAGE_PATH)
        router.refresh()
    }

    const deleting = deleteAccount.isPending

    return (
        <section
            data-testid="profile-delete-section"
            className="mt-10 max-w-xl space-y-3 border-t border-hairline pt-6"
        >
            <h2 className="text-sm font-medium text-ink">Delete profile</h2>
            <p className="text-sm text-muted-foreground">
                Permanently deletes your account and all your data: workouts, events, goals, coach
                conversations, uploaded files and your Lyfta connection.
            </p>
            <Button
                type="button"
                variant="destructive"
                data-testid="profile-delete"
                onClick={() => setOpen(true)}
            >
                Delete profile
            </Button>

            <ConfirmDialog
                open={open}
                onOpenChange={setOpen}
                title="Delete your profile?"
                description="This permanently deletes your account, profile, goals, events, workouts, uploaded files, coach conversations and your Lyfta connection. This cannot be undone."
                descriptionTestId="profile-delete-description"
                testId="profile-delete-dialog"
                cancelLabel="Keep my profile"
                cancelTestId="profile-delete-cancel"
                busy={deleting}
                primaryAction={
                    <Button
                        type="button"
                        variant="destructive"
                        data-testid="profile-delete-confirm"
                        disabled={deleting}
                        onClick={() => void onConfirm()}
                    >
                        {deleting ? <Loader2Icon className="animate-spin" /> : null}
                        {deleting ? 'Deleting...' : 'Delete everything'}
                    </Button>
                }
            />
        </section>
    )
}
