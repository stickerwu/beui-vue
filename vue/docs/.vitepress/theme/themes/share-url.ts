// replaceState does not emit popstate. Notify locale links only when the theme studio edits the URL.
export const THEME_URL_CHANGE = 'beui:theme-url-change'

export function replaceThemeUrl(url: URL) {
  history.replaceState(history.state, '', url)
  window.dispatchEvent(new Event(THEME_URL_CHANGE))
}
