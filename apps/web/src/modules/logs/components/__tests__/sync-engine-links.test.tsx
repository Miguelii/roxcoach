import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SyncEngineLinks } from '@/modules/logs/components/sync-engine-links'

describe('SyncEngineLinks', () => {
    it('links to the BullMQ dashboard and the API docs of the sync engine', () => {
        render(<SyncEngineLinks syncApiUrl="https://roxcoach.fly.dev" />)

        expect(screen.getByTestId('sync-engine-board-link')).toHaveAttribute(
            'href',
            'https://roxcoach.fly.dev/admin/queues'
        )
        expect(screen.getByTestId('sync-engine-board-link')).toHaveTextContent(
            'https://roxcoach.fly.dev/admin/queues'
        )
        expect(screen.getByTestId('sync-engine-docs-link')).toHaveAttribute(
            'href',
            'https://roxcoach.fly.dev/docs'
        )
        expect(screen.getByTestId('sync-engine-links')).toHaveTextContent('BullMQ Dashboard:')
        expect(screen.getByTestId('sync-engine-links')).toHaveTextContent('API docs:')
    })

    it('drops a trailing slash of the base URL', () => {
        render(<SyncEngineLinks syncApiUrl="http://localhost:3001/" />)

        expect(screen.getByTestId('sync-engine-board-link')).toHaveAttribute(
            'href',
            'http://localhost:3001/admin/queues'
        )
    })

    it('renders nothing without a sync engine URL', () => {
        render(<SyncEngineLinks syncApiUrl={undefined} />)

        expect(screen.queryByTestId('sync-engine-links')).toBeNull()
    })
})
