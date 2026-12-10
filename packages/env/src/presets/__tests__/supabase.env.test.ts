// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createSupabaseEnv } from '@roxcoach/env/presets/supabase.env'

const SUPABASE_SOURCE = {
    NEXT_SUPABASE_URL: 'http://localhost:54321',
    NEXT_SUPABASE_PUBLISHABLE_KEY: 'publishable-key',
    NEXT_SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
}

describe('createSupabaseEnv', () => {
    it('reads the three Supabase variables', () => {
        expect(createSupabaseEnv(SUPABASE_SOURCE)).toMatchObject(SUPABASE_SOURCE)
    })

    it('requires the service role key', () => {
        expect(() =>
            createSupabaseEnv({ ...SUPABASE_SOURCE, NEXT_SUPABASE_SERVICE_ROLE_KEY: '' })
        ).toThrow()
    })
})
