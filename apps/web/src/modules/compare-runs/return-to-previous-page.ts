import type { MouseEvent } from 'react'

type WindowWithNavigation = Window & { navigation?: { canGoBack: boolean } }

type LinkClick = Pick<MouseEvent, 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'preventDefault'>

// `navigation.canGoBack` counts only pages of this app. Safari before 26.2 does not have it, and there
// the length of the history is the closest answer.
const hasPreviousPage = () => {
    const { navigation }: WindowWithNavigation = window
    return navigation?.canGoBack ?? window.history.length > 1
}

export const returnToPreviousPage = (click: LinkClick) => {
    const opensElsewhere = click.metaKey || click.ctrlKey || click.shiftKey || click.altKey
    if (opensElsewhere || !hasPreviousPage()) return
    click.preventDefault()
    window.history.back()
}
