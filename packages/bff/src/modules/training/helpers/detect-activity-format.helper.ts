import type { ActivityFormat } from '@roxcoach/bff/modules/training/types'

const FIT_SIGNATURE = '.FIT'

// Detects the format from the content, never from the file name.
export function detectActivityFormat(bytes: Uint8Array): ActivityFormat | null {
    if (bytes.length >= 12) {
        const signature = String.fromCodePoint(...bytes.slice(8, 12))
        if (signature === FIT_SIGNATURE) return 'fit'
    }
    const head = new TextDecoder('utf-8').decode(bytes.slice(0, 2048)).replace(/^﻿/u, '')
    if (/<TrainingCenterDatabase[\s>]/u.test(head)) return 'tcx'
    if (/<gpx[\s>]/u.test(head)) return 'gpx'
    return null
}
