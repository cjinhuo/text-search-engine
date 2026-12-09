import { Moon, Sun } from 'lucide-react'
import useDarkMode from '../../hooks/useThemeMode'
import { ThemeMode } from '../../shared/constants'

export default function Theme() {
	const [theme, setTheme] = useDarkMode()
	const isDark = theme === ThemeMode.dark

	return (
		<button
			type='button'
			onClick={() => setTheme(isDark ? ThemeMode.light : ThemeMode.dark)}
			aria-label={isDark ? '切换为浅色主题' : '切换为深色主题'}
			title={isDark ? '切换浅色主题' : '切换深色主题'}
			className='inline-flex items-center justify-center w-8 h-8 rounded-lg border-0 bg-transparent cursor-pointer transition-colors text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]'
		>
			{isDark ? <Sun size={16} strokeWidth={1.75} /> : <Moon size={16} strokeWidth={1.75} />}
		</button>
	)
}
