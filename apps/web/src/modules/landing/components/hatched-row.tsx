import type { ReactNode } from 'react'

type Props = { children: ReactNode }

export function HatchedRow({ children }: Props) {
    return (
        <div className="grid grid-cols-[16px_minmax(0,1fr)_16px] border-y border-hairline lg:grid-cols-[48px_minmax(0,1fr)_48px]">
            <div className="landing-hatch border-r border-hairline" aria-hidden="true" />
            {children}
            <div className="landing-hatch border-l border-hairline" aria-hidden="true" />
        </div>
    )
}
