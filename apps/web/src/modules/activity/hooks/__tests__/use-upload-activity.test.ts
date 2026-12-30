import { describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useUploadActivity } from '@/modules/activity/hooks/use-upload-activity'

describe('useUploadActivity', () => {
    it('uploads once when submit is called twice', async () => {
        let resolve: (r: Response) => void = () => {}
        const upload = vi.fn(
            () =>
                new Promise<Response>((r) => {
                    resolve = r
                })
        )
        const { result } = renderHook(() => useUploadActivity({ upload }))
        await act(async () => {
            await result.current.selectFile(new File(['x'], 'a.fit'))
        })
        await act(async () => {
            const a = result.current.submit()
            const b = result.current.submit()
            await vi.waitFor(() => expect(upload).toHaveBeenCalled())
            resolve(new Response('{}'))
            await Promise.all([a, b])
        })
        expect(upload).toHaveBeenCalledTimes(1)
    })
})
