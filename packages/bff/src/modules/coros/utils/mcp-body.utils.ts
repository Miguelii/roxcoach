export function readMcpBody(body: string, contentType: string): string {
    if (!contentType.includes('text/event-stream')) return body
    const events = body
        .split(/\r?\n\r?\n/u)
        .map((event) =>
            event
                .split(/\r?\n/u)
                .filter((line) => line.startsWith('data:'))
                .map((line) => line.slice('data:'.length).trimStart())
                .join('\n')
        )
        .filter((data) => data.length > 0)
    return events.at(-1) ?? ''
}
