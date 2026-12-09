import { Puzzle } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { CHROME_EXTENSION_URL, GITHUB_URL } from '../../config'
import Theme from './theme'

function GitHubIcon() {
	return (
		<svg viewBox='0 0 24 24' width='16' height='16' fill='currentColor' aria-hidden='true'>
			<path d='M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z' />
		</svg>
	)
}

const NAV_LINK_BASE = 'px-2.5 py-1.5 rounded-lg text-[13px] font-medium no-underline transition-colors'
const NAV_LINK_ACTIVE = 'text-[var(--ink-primary)] bg-[var(--bg-subtle)]'
const NAV_LINK_INACTIVE = 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]'
const ICON_LINK_CLASS =
	'inline-flex items-center justify-center w-8 h-8 rounded-lg no-underline transition-colors text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]'

export default function HeaderRight() {
	const location = useLocation()
	const pathname = location.pathname.replace(/\/$/, '')
	const isHomePage = pathname === '/text-search-engine' || pathname === ''
	const isMultiFieldPage = pathname === '/text-search-engine/multi-field'
	const isVisualPage = pathname === '/text-search-engine/visual'

	return (
		<nav aria-label='主导航' className='flex items-center gap-1 sm:gap-1.5 flex-wrap'>
			<Link
				to='/text-search-engine/'
				aria-current={isHomePage ? 'page' : undefined}
				className={`${NAV_LINK_BASE} ${isHomePage ? NAV_LINK_ACTIVE : NAV_LINK_INACTIVE}`}
			>
				列表搜索
			</Link>
			<Link
				to='/text-search-engine/multi-field/'
				aria-current={isMultiFieldPage ? 'page' : undefined}
				className={`${NAV_LINK_BASE} ${isMultiFieldPage ? NAV_LINK_ACTIVE : NAV_LINK_INACTIVE}`}
			>
				多字段
			</Link>
			<Link
				to='/text-search-engine/visual/'
				aria-current={isVisualPage ? 'page' : undefined}
				className={`${NAV_LINK_BASE} ${isVisualPage ? NAV_LINK_ACTIVE : NAV_LINK_INACTIVE}`}
			>
				算法可视化
			</Link>
			<a href='/text-search-engine/guide/' className={`${NAV_LINK_BASE} ${NAV_LINK_INACTIVE}`}>
				文档
			</a>

			<span
				aria-hidden='true'
				className='hidden sm:inline-block mx-1.5 h-3.5 w-px'
				style={{ backgroundColor: 'var(--border-strong)' }}
			/>

			<Theme />

			<a
				href={CHROME_EXTENSION_URL}
				target='_blank'
				rel='noreferrer'
				aria-label='Blazwitcher Chrome 扩展'
				title='Blazwitcher Chrome 扩展（基于本库构建）'
				className={ICON_LINK_CLASS}
			>
				<Puzzle size={16} strokeWidth={1.75} />
			</a>

			<a
				href={GITHUB_URL}
				target='_blank'
				rel='noreferrer'
				aria-label='GitHub 仓库'
				title='GitHub'
				className={ICON_LINK_CLASS}
			>
				<GitHubIcon />
			</a>
		</nav>
	)
}
