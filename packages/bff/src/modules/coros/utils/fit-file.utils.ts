const FIT_SIGNATURE = '.FIT'
const FIT_SIGNATURE_OFFSET = 8

export const hasFitSignature = (bytes: Uint8Array): boolean =>
    new TextDecoder('latin1').decode(
        bytes.subarray(FIT_SIGNATURE_OFFSET, FIT_SIGNATURE_OFFSET + FIT_SIGNATURE.length)
    ) === FIT_SIGNATURE

// Null when the body is larger. The size header is not trusted, so the bytes are counted on arrival.
export async function readBytesUpTo(
    response: Response,
    maxBytes: number
): Promise<Uint8Array | null> {
    const reader = response.body?.getReader()
    if (reader === undefined) return new Uint8Array()
    const chunks: Uint8Array[] = []
    let size = 0
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
        size += next.value.byteLength
        if (size > maxBytes) {
            await reader.cancel()
            return null
        }
        chunks.push(next.value)
    }
    const bytes = new Uint8Array(size)
    let offset = 0
    for (const chunk of chunks) {
        bytes.set(chunk, offset)
        offset += chunk.byteLength
    }
    return bytes
}
