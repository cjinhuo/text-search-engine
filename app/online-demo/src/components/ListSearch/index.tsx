import { Check, Plus, Search, Terminal, Trash2, X } from 'lucide-react'
import { type CSSProperties, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { createSearcher, type Matrix } from 'text-search-engine'
import { HighlightWithRanges } from 'text-search-engine/react'
import { Schools } from '../../shared/schools'
import { decodeURIComponentPlus, encodeURIComponentPlus } from '../../shared/utils'
import styles from './index.module.css'

interface ListItemType {
	passValue: string
	hitRanges?: Matrix
}

const QUICK_EXAMPLES = [
	{ query: 'beijing', label: '全拼' },
	{ query: 'bjdx', label: '首字母' },
	{ query: 'zhog', label: '模糊' },
	{ query: 'mit', label: '英文' },
	{ query: 'fujian 985', label: '多词' },
]

const CONSOLE_SNIPPET = `_TEXT_SEARCH_ENGINE_.search('清华大学', 'qhdx')`

const containerStyle: CSSProperties = {
	display: 'block',
	fontSize: 'inherit',
	fontWeight: 400,
	whiteSpace: 'normal',
	overflow: 'visible',
	lineHeight: 'inherit',
}

const normalStyle: CSSProperties = {
	display: 'inline',
	color: 'inherit',
	whiteSpace: 'normal',
	overflow: 'visible',
}

const highlightStyle: CSSProperties = {
	display: 'inline',
	whiteSpace: 'normal',
}

function formatRanges(ranges: Matrix) {
	if (ranges.length <= 2) {
		return `[${ranges.map(([s, e]) => `[${s},${e}]`).join(', ')}]`
	}
	return `[${ranges
		.slice(0, 2)
		.map(([s, e]) => `[${s},${e}]`)
		.join(', ')}, +${ranges.length - 2}]`
}

const ListSearch = () => {
	const inputRef = useRef<HTMLInputElement>(null)
	const addInputRef = useRef<HTMLInputElement>(null)
	const listRef = useRef<HTMLUListElement>(null)
	const [originalList, setOriginalList] = useState<string[]>(Schools)
	const [searchParams, setSearchParams] = useSearchParams()
	const kw = searchParams.get('kw') || ''
	const [inputValue, setInputValue] = useState(() => decodeURIComponentPlus(kw))
	const [isCharConsecutive, setIsCharConsecutive] = useState(true)
	const [showAddDrawer, setShowAddDrawer] = useState(false)
	const [newItem, setNewItem] = useState('')
	const [addError, setAddError] = useState('')
	const [copiedConsole, setCopiedConsole] = useState(false)

	const searcher = useMemo(
		() =>
			createSearcher(originalList, {
				isCharConsecutive,
				sort: (a, b) => a.hitRanges.length - b.hitRanges.length,
			}),
		[originalList, isCharConsecutive]
	)

	// biome-ignore lint/correctness/useExhaustiveDependencies: 原列表变化时重置滚动位置。
	useEffect(() => {
		listRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
	}, [originalList])

	useEffect(() => {
		setInputValue(decodeURIComponentPlus(kw))
	}, [kw])

	const handleValueChange = useCallback(
		(value?: string) => {
			const val = value ?? ''
			setInputValue(val)
			if (val) {
				setSearchParams({ kw: encodeURIComponentPlus(val) }, { replace: true })
			} else {
				setSearchParams({}, { replace: true })
			}
		},
		[setSearchParams]
	)

	useEffect(() => {
		const handleGlobalKeyDown = (event: KeyboardEvent) => {
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
				event.preventDefault()
				inputRef.current?.focus()
				inputRef.current?.select()
			} else if (event.key === 'Escape' && document.activeElement === inputRef.current && inputValue) {
				event.preventDefault()
				handleValueChange('')
			}
		}
		window.addEventListener('keydown', handleGlobalKeyDown)
		return () => window.removeEventListener('keydown', handleGlobalKeyDown)
	}, [inputValue, handleValueChange])

	useEffect(() => {
		if (showAddDrawer) {
			addInputRef.current?.focus()
		}
	}, [showAddDrawer])

	const hasQuery = Boolean(inputValue.trim())

	const [filteredList, count, searchTime] = useMemo(() => {
		const trimmed = inputValue.trim()
		if (!trimmed) {
			return [originalList.map((passValue) => ({ passValue })) as ListItemType[], 0, 0]
		}
		const start = performance.now()
		const filteredData = searcher.search(trimmed).map(({ item, hitRanges }) => ({ passValue: item, hitRanges }))
		return [filteredData, filteredData.length, performance.now() - start]
	}, [inputValue, originalList, searcher])

	const handleAddItem = useCallback(() => {
		const trimmed = newItem.trim()
		if (!trimmed) {
			setAddError('请输入要添加的文本内容')
			return
		}
		if (originalList.includes(trimmed)) {
			setAddError(`「${trimmed}」已存在于列表中`)
			return
		}
		setOriginalList((prev) => [trimmed, ...prev])
		setNewItem('')
		setAddError('')
	}, [newItem, originalList])

	const handleCopyConsole = async () => {
		try {
			await navigator.clipboard.writeText(CONSOLE_SNIPPET)
			setCopiedConsole(true)
			window.setTimeout(() => setCopiedConsole(false), 1800)
		} catch {
			// clipboard unavailable
		}
	}

	return (
		<section className={styles.workbench} aria-label='中英文拼音模糊搜索演示'>
			<div className={styles.searchBar}>
				<Search size={18} strokeWidth={1.9} className={styles.searchIcon} aria-hidden='true' />
				<input
					ref={inputRef}
					type='search'
					value={inputValue}
					onChange={(e) => handleValueChange(e.target.value)}
					placeholder='输入中文、全拼、首字母或英文，如 beijing、bjdx、zhog、mit'
					aria-label='搜索关键词'
					autoComplete='off'
					spellCheck={false}
					className={styles.searchInput}
				/>
				{inputValue ? (
					<button
						type='button'
						className={styles.clearBtn}
						onClick={() => {
							handleValueChange('')
							inputRef.current?.focus()
						}}
						aria-label='清空关键词'
						title='清空 (Esc)'
					>
						<X size={14} />
					</button>
				) : (
					<button
						type='button'
						className={`${styles.kbd} font-mono`}
						onClick={() => inputRef.current?.focus()}
						title='快捷键 ⌘K / Ctrl+K 聚焦搜索'
						aria-label='快捷键 ⌘K 聚焦搜索'
					>
						<kbd>⌘K</kbd>
					</button>
				)}
			</div>

			<div className={styles.controlStrip}>
				<div className={styles.examplesGroup}>
					<span className={styles.stripLabel}>试试</span>
					{QUICK_EXAMPLES.map((example) => {
						const active = inputValue.trim() === example.query
						return (
							<button
								key={example.query}
								type='button'
								className={`${styles.exampleChip} ${active ? styles.exampleChipActive : ''}`}
								onClick={() => {
									handleValueChange(active ? '' : example.query)
									inputRef.current?.focus()
								}}
							>
								<code>{example.query}</code>
								<span>{example.label}</span>
							</button>
						)
					})}
				</div>

				<div className={styles.actionsGroup}>
					<button
						type='button'
						aria-pressed={isCharConsecutive}
						className={`${styles.actionPill} ${isCharConsecutive ? styles.actionPillActive : ''}`}
						onClick={() => setIsCharConsecutive((v) => !v)}
						title='开启 isCharConsecutive：同一拼音/词内的字母需连续匹配'
					>
						<span className={`${styles.statusDot} ${isCharConsecutive ? styles.statusDotActive : ''}`} />
						连续匹配
					</button>
					<button
						type='button'
						aria-expanded={showAddDrawer}
						className={`${styles.actionPill} ${showAddDrawer ? styles.actionPillActive : ''}`}
						onClick={() => {
							setShowAddDrawer((v) => !v)
							setAddError('')
						}}
					>
						<Plus size={13} />
						添加词条
					</button>
				</div>
			</div>

			{showAddDrawer && (
				<div className={styles.addDrawer}>
					<input
						ref={addInputRef}
						type='text'
						value={newItem}
						onChange={(e) => {
							setNewItem(e.target.value)
							if (addError) setAddError('')
						}}
						onKeyDown={(e) => {
							if (e.key === 'Enter') {
								e.preventDefault()
								handleAddItem()
							}
						}}
						placeholder='输入自定义文本后按 Enter 加入测试列表...'
						aria-label='添加自定义测试词条'
						className={styles.addInput}
					/>
					<button type='button' className={styles.addSubmitBtn} onClick={handleAddItem} disabled={!newItem.trim()}>
						<Plus size={14} />
						添加
					</button>
					{addError && <p className={styles.addError}>{addError}</p>}
				</div>
			)}

			<div className={styles.telemetryBar}>
				<output aria-live='polite' className={`${styles.telemetryLeft} tabular-nums`}>
					{hasQuery ? (
						<>
							<span className={styles.liveDot} aria-hidden='true' />
							<span>
								命中 <strong>{count}</strong> / {originalList.length} 条 ·{' '}
								<strong className='font-mono'>{searchTime.toFixed(2)} ms</strong>
							</span>
						</>
					) : (
						<span>
							共 <strong>{originalList.length}</strong> 条高校数据 · 实时模糊匹配与原文高亮
						</span>
					)}
				</output>

				<button
					type='button'
					className={`${styles.consoleBtn} font-mono`}
					onClick={handleCopyConsole}
					title='已挂载至 window._TEXT_SEARCH_ENGINE_，点击复制控制台调试语句'
				>
					{copiedConsole ? <Check size={12} style={{ color: 'var(--accent)' }} /> : <Terminal size={12} />}
					<span>{copiedConsole ? '已复制调试语句' : 'Console API'}</span>
				</button>
			</div>

			{filteredList.length > 0 ? (
				<ul ref={listRef} className={styles.resultList}>
					{filteredList.map((item, index) => (
						<li key={`${item.passValue}-${index}`} className={styles.resultRow}>
							<span className={`${styles.rowIndex} font-mono tabular-nums`}>{String(index + 1).padStart(2, '0')}</span>
							<div className={styles.rowText}>
								<HighlightWithRanges
									source={item.passValue}
									hitRanges={item.hitRanges}
									containerStyle={containerStyle}
									normalStyle={normalStyle}
									highlightStyle={highlightStyle}
								/>
							</div>
							<div className={styles.rowMeta}>
								{item.hitRanges && item.hitRanges.length > 0 && (
									<code className={`${styles.rangeBadge} tabular-nums`} title='SDK 返回的原文 UTF-16 高亮范围'>
										{formatRanges(item.hitRanges)}
									</code>
								)}
								<button
									type='button'
									className={styles.deleteBtn}
									aria-label={`移除 ${item.passValue}`}
									title='从列表移除'
									onClick={() => setOriginalList((prev) => prev.filter((i) => i !== item.passValue))}
								>
									<Trash2 size={14} />
								</button>
							</div>
						</li>
					))}
				</ul>
			) : (
				<div className={styles.emptyState}>
					<span className={styles.emptyIcon} aria-hidden='true'>
						<Search size={18} />
					</span>
					<p>未找到与「{inputValue.trim()}」匹配的条目</p>
					<button
						type='button'
						className={styles.emptyResetBtn}
						onClick={() => {
							handleValueChange('')
							inputRef.current?.focus()
						}}
					>
						清空搜索
					</button>
				</div>
			)}
		</section>
	)
}

export default memo(ListSearch)
