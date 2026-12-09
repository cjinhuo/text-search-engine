import { Star, X } from 'lucide-react'
import { memo, useEffect, useState } from 'react'
import { GITHUB_URL } from '../../config'
import store from '../../shared/storeUtil'

const STAR_PROMPT_DELAY_MS = 60_000
const STAR_PROMPT_TTL_SECONDS = 60 * 60 * 24 * 30

const ShowTip = () => {
	const [open, setOpen] = useState(false)

	useEffect(() => {
		if (store.get('isStar') != null) return

		const timer = window.setTimeout(() => {
			setOpen(true)
			store.set('isStar', '1', STAR_PROMPT_TTL_SECONDS)
		}, STAR_PROMPT_DELAY_MS)

		return () => window.clearTimeout(timer)
	}, [])

	if (!open) return null

	return (
		<output
			aria-live='polite'
			className='fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-2.5 rounded-xl text-[13px] backdrop-blur-md'
			style={{
				backgroundColor: 'var(--bg-surface)',
				border: '1px solid var(--border-strong)',
				boxShadow: 'var(--shadow-float)',
				color: 'var(--ink-secondary)',
			}}
		>
			<Star size={14} style={{ color: 'var(--accent)' }} />
			<span>
				觉得有帮助？欢迎在{' '}
				<a
					href={GITHUB_URL}
					target='_blank'
					rel='noreferrer'
					className='font-medium underline underline-offset-4'
					style={{ color: 'var(--ink-primary)' }}
				>
					GitHub 点个 Star
				</a>
			</span>
			<button
				type='button'
				aria-label='关闭提示'
				onClick={() => setOpen(false)}
				className='inline-flex items-center justify-center w-6 h-6 rounded-md border-0 bg-transparent cursor-pointer transition-colors text-[var(--ink-faint)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]'
			>
				<X size={14} />
			</button>
		</output>
	)
}

export default memo(ShowTip)
