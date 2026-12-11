type Props = { syncApiUrl: string | undefined }

type SyncEngineLinkProps = { label: string; href: string; testId: string }

const BOARD_PATH = '/admin/queues'
const DOCS_PATH = '/docs'

function SyncEngineLink({ label, href, testId }: SyncEngineLinkProps) {
    return (
        <span>
            {label}{' '}
            <a
                data-testid={testId}
                href={href}
                target="_blank"
                rel="noreferrer"
                className="break-all underline underline-offset-4"
            >
                {href}
            </a>
        </span>
    )
}

export function SyncEngineLinks({ syncApiUrl }: Props) {
    if (!syncApiUrl) return null
    const baseUrl = syncApiUrl.replace(/\/+$/u, '')

    return (
        <p
            data-testid="sync-engine-links"
            className="flex flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-6"
        >
            <SyncEngineLink
                label="BullMQ Dashboard:"
                href={`${baseUrl}${BOARD_PATH}`}
                testId="sync-engine-board-link"
            />
            <SyncEngineLink
                label="API docs:"
                href={`${baseUrl}${DOCS_PATH}`}
                testId="sync-engine-docs-link"
            />
        </p>
    )
}
