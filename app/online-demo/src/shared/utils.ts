import { LOCAL_STORAGE_THEME_KEY, ThemeMode } from './constants'

export function isSystemDarkMode() {
	return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches
}

export function isLocalStorageDarkMode() {
	try {
		return localStorage.getItem(LOCAL_STORAGE_THEME_KEY) === ThemeMode.dark
	} catch {
		return false
	}
}

export function getThemeMode(): ThemeMode {
	if (isLocalStorageDarkMode()) {
		return ThemeMode.dark
	}
	return ThemeMode.light
}

export function encodeURIComponentPlus(str: string) {
	return encodeURIComponent(str).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
}

export function decodeURIComponentPlus(str: string) {
	try {
		return decodeURIComponent(
			str.replace(/%(21|28|29|2A|27)/g, (_match: string, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)))
		)
	} catch {
		return str
	}
}

export function getHighlightText(str: string) {
	return `\x1b[33m${str}\x1b[0m`
}
