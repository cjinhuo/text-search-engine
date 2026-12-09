import HeaderLeft from './left'
import HeaderRight from './right'

export default function Header() {
	return (
		<header
			className='sticky top-0 z-40 w-full px-4 sm:px-6 backdrop-blur-md transition-colors'
			style={{
				backgroundColor: 'var(--bg-header)',
				borderBottom: '1px solid var(--border-subtle)',
			}}
		>
			<div className='max-w-[1160px] mx-auto min-h-[56px] py-2 flex items-center justify-between gap-3 flex-wrap'>
				<HeaderLeft />
				<HeaderRight />
			</div>
		</header>
	)
}
