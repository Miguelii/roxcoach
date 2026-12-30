import { IconChevronDown } from '@tabler/icons-react'
import { FAQ_ITEMS } from '@/modules/landing/constants/landing.constants'

export function LandingFaq() {
    return (
        <section
            id="faq"
            className="grid scroll-mt-6 gap-8 px-4 py-16 md:grid-cols-2 md:gap-12 lg:px-12 lg:py-20"
        >
            <div className="flex flex-col gap-4 lg:pt-5">
                <h2 className="text-4xl leading-[1.22] font-semibold tracking-tight text-balance">
                    Frequently asked questions
                </h2>
                <p className="max-w-85 leading-7 text-muted-foreground">
                    What to know before you bring your training here.
                </p>
            </div>
            <div>
                {FAQ_ITEMS.map((item) => (
                    <details
                        key={item.question}
                        data-testid="landing-faq-item"
                        className="group faq-accordion border-b border-hairline"
                    >
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-5 rounded-sm px-5 py-4.5 font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                            {item.question}
                            <IconChevronDown
                                className="size-5 shrink-0 text-muted-foreground transition-transform duration-300 ease-spring group-open:rotate-180"
                                stroke={1.75}
                                aria-hidden="true"
                            />
                        </summary>
                        <p className="px-5 pb-5 text-sm leading-6 text-muted-foreground">
                            {item.answer}
                        </p>
                    </details>
                ))}
            </div>
        </section>
    )
}
