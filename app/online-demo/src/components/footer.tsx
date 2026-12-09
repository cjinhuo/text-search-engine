import { AUTHOR_GITHUB_URL, CHROME_EXTENSION_URL, GITHUB_URL, NPM_URL } from '../config'

const FOOTER_LINK_CLASS = 'no-underline transition-colors text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'

export default function Footer() {
	return (
		<footer className='w-full mt-auto px-4 sm:px-6' style={{ borderTop: '1px solid var(--border-subtle)' }}>
			<div className='max-w-[1160px] mx-auto py-4 flex items-center justify-between gap-4 flex-wrap text-[12.5px]'>
				<div className='flex items-center gap-5 flex-wrap'>
					<a href={CHROME_EXTENSION_URL} target='_blank' rel='noreferrer' className={FOOTER_LINK_CLASS}>
						Blazwitcher
					</a>
					<a href={NPM_URL} target='_blank' rel='noreferrer' className={FOOTER_LINK_CLASS}>
						npm
					</a>
					<a href={GITHUB_URL} target='_blank' rel='noreferrer' className={FOOTER_LINK_CLASS}>
						GitHub
					</a>
				</div>

				<a href={AUTHOR_GITHUB_URL} target='_blank' rel='noreferrer' className={`font-mono ${FOOTER_LINK_CLASS}`}>
					@cjinhuo
				</a>
			</div>
		</footer>
	)
}
