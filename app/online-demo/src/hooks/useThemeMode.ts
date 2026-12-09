import { useEffect, useState } from 'react'
import { LOCAL_STORAGE_THEME_KEY, ThemeMode } from '../shared/constants'
import { getThemeMode } from '../shared/utils'

export default function useDarkMode() {
	const [theme, setTheme] = useState<ThemeMode>(getThemeMode)

	useEffect(() => {
		try {
			if (theme === ThemeMode.dark) {
				document.documentElement.classList.add(ThemeMode.dark)
				localStorage.setItem(LOCAL_STORAGE_THEME_KEY, ThemeMode.dark)
			} else {
				document.documentElement.classList.remove(ThemeMode.dark)
				localStorage.setItem(LOCAL_STORAGE_THEME_KEY, ThemeMode.light)
			}
		} catch {
			// ignore storage errors in restricted environments
		}
	}, [theme])

	return [theme, setTheme] as const
}
