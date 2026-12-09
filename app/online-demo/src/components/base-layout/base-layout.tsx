import React, { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Footer from '../footer'
import Header from '../header/header'
import './base-layout.css'

const ROUTE_TITLES: Record<string, string> = {
	'/text-search-engine': 'JavaScript 中文拼音模糊搜索库｜Text Search Engine',
	'/text-search-engine/multi-field': '对象数组多字段模糊搜索｜Text Search Engine',
	'/text-search-engine/visual': '拼音模糊匹配算法可视化｜Text Search Engine',
}

function BaseLayout() {
	const location = useLocation()

	useEffect(() => {
		const normalized = location.pathname.replace(/\/$/, '')
		const title = ROUTE_TITLES[normalized]
		if (title) {
			document.title = title
		}
	}, [location.pathname])

	return (
		<div className='min-h-screen flex flex-col'>
			<Header />
			<div className='w-full flex-1 px-4 sm:px-6'>
				<Outlet />
			</div>
			<Footer />
		</div>
	)
}

export default React.memo(BaseLayout)
