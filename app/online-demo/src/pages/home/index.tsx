import * as TextSearchEngine from 'text-search-engine'
import ListSearch from '../../components/ListSearch'
import ShowTip from '../../components/showTip'

window._TEXT_SEARCH_ENGINE_ = TextSearchEngine

export default function Home() {
	return (
		<main className='w-full max-w-[1160px] mx-auto pt-8 sm:pt-12 pb-14'>
			<h1 className='sr-only'>Text Search Engine — JavaScript 中文拼音模糊搜索库</h1>
			<ListSearch />
			<ShowTip />
		</main>
	)
}
