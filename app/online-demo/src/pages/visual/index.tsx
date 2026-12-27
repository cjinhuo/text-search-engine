/** biome-ignore-all lint/suspicious/noArrayIndexKey: DP matrices and character ribbons are indexed by position. */
import {
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	ChevronUp,
	FastForward,
	GitBranch,
	Pause,
	Play,
	RotateCcw,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { extractBoundaryMapping, searchSentenceByBoundaryMapping } from 'text-search-engine'
import styles from './visual.module.css'

interface Step {
	stepNumber: number
	description: string
	matchIndex: number
	matchedPinyinIndex: number
	currentChar: string
	variables: Record<string, unknown>
	dpTable: number[][]
	dpScores: number[]
	dpMatchPath: (number[] | undefined)[][]
	highlightIndex?: number
}

interface SimulationResult {
	success?: boolean
	error?: string
	steps: Step[]
	finalResult?: {
		dpTable: number[][]
		dpScores: number[]
		dpMatchPath: (number[] | undefined)[][]
	}
}

interface PresetCase {
	source: string
	target: string
	label: string
}

const PRESETS: PresetCase[] = [
	{ source: '你好web', target: 'nwe', label: '中英混合' },
	{ source: '重新银行', target: 'chongx', label: '多音字' },
	{ source: 'React监控平台', target: 'rjk', label: '首字母' },
	{ source: 'nonod', target: 'nod', label: '连续加权' },
]

function simulateDP(source: string, target: string): SimulationResult {
	const data = extractBoundaryMapping(source.toLowerCase())
	const { pinyinString, boundary, originalIndices } = data
	const targetLength = target.length
	const pinyinLength = pinyinString.length

	if (pinyinLength < targetLength) {
		return { error: '拼音长度小于目标长度，无法匹配', steps: [] }
	}

	const startBoundary = boundary[1][0]
	const endBoundary = boundary[1][1]

	// 找到匹配位置
	const matchPositions = Array(targetLength).fill(-1)
	let _matchIndex = 0
	for (let i = 0; i < pinyinLength && _matchIndex < targetLength; i++) {
		if (pinyinString[i] === target[_matchIndex]) {
			matchPositions[_matchIndex++] = i
		}
	}

	if (_matchIndex < targetLength) {
		return { error: '无法找到完整匹配', steps: [] }
	}

	const defaultDpTableValue = [0, 0, -1, -1]
	const dpTable = Array.from({ length: pinyinLength + 1 }, () => [...defaultDpTableValue])
	const dpScores = Array(pinyinLength + 1).fill(0)
	const dpMatchPath: (number[] | undefined)[][] = Array.from({ length: pinyinLength + 1 }, () =>
		Array(targetLength).fill(undefined)
	)
	const dpLowerMatches: ([number[], number] | undefined)[] = Array(pinyinLength + 1)

	const steps: Step[] = []
	let stepCount = 0

	// 记录初始状态
	steps.push({
		stepNumber: stepCount++,
		description: '初始化状态',
		matchIndex: -1,
		matchedPinyinIndex: -1,
		currentChar: '',
		variables: {
			matchPositions: [...matchPositions],
			pinyinString,
			target,
			explanation: '初始化 dpTable 为 [0,0,-1,-1]，dpScores 全为 0，dpMatchPath 与 dpLowerMatches 为空',
		},
		dpTable: dpTable.map((row) => [...row]),
		dpScores: [...dpScores],
		dpMatchPath: dpMatchPath.map((row) => [...row]),
	})

	for (let matchIndex = 0; matchIndex < matchPositions.length; matchIndex++) {
		let matchedPinyinIndex = matchPositions[matchIndex] + 1
		const currentChar = target[matchIndex]

		let currentDpTableItem = [...dpTable[matchedPinyinIndex - 1]]
		let currentScore = dpScores[matchedPinyinIndex - 1]
		let currentLowerMatch = dpLowerMatches[matchedPinyinIndex - 1]
		const firstCharStart = originalIndices[boundary[matchedPinyinIndex][0]]
		const hasCharEntry = matchIndex === 0 || firstCharStart > matchPositions[matchIndex - 1]
		let charEntryTableItem = hasCharEntry ? [...dpTable[firstCharStart]] : [...defaultDpTableValue]
		let charEntryScore = hasCharEntry ? dpScores[firstCharStart] : 0

		dpScores[matchedPinyinIndex - 1] = 0
		dpTable[matchedPinyinIndex - 1] = [...defaultDpTableValue]
		dpLowerMatches[matchedPinyinIndex - 1] = undefined

		let foundValidMatchForCurrentChar = false

		for (; matchedPinyinIndex <= pinyinLength; matchedPinyinIndex++) {
			const charIndex = boundary[matchedPinyinIndex][0]
			const isReadingStart = matchedPinyinIndex - 1 === boundary[matchedPinyinIndex][1] - endBoundary
			if (charIndex !== boundary[matchedPinyinIndex - 1][0]) {
				charEntryTableItem = [...currentDpTableItem]
				charEntryScore = currentScore
			}
			const lowerMatch = isReadingStart ? undefined : currentLowerMatch
			const prevScore = isReadingStart ? charEntryScore : lowerMatch ? lowerMatch[1] : currentScore
			const [prevMatchedCharacters, prevMatchedLetters, prevBoundaryStart, prevBoundaryEnd] = isReadingStart
				? charEntryTableItem
				: lowerMatch
					? lowerMatch[0]
					: currentDpTableItem

			// 缓存下一个位置的值
			currentDpTableItem = [...dpTable[matchedPinyinIndex]]
			currentScore = dpScores[matchedPinyinIndex]
			currentLowerMatch = dpLowerMatches[matchedPinyinIndex]
			dpLowerMatches[matchedPinyinIndex] = undefined

			const isNewWord = isReadingStart && prevBoundaryStart !== charIndex - startBoundary

			const isContinuation =
				prevMatchedCharacters > 0 &&
				prevBoundaryEnd === boundary[matchedPinyinIndex][1] - endBoundary &&
				pinyinString[matchedPinyinIndex - 2] === target[matchIndex - 1]

			const isEqual = pinyinString[matchedPinyinIndex - 1] === target[matchIndex]

			const currentPinyinChar = pinyinString[matchedPinyinIndex - 1]
			const currentTargetChar = target[matchIndex]
			const checkPosition = matchedPinyinIndex

			let matchResult: string
			let newScoreValue: number | null = null
			let updatedDpTable: number[] | null = null
			let updatedDpMatchPath: number[] | null = null
			let savedLowerMatch: [number[], number] | undefined
			let gapValue: number | undefined
			let finalDpTable: number[] | undefined

			if (isEqual && (isNewWord || isContinuation) && (matchIndex === 0 || prevScore > 0)) {
				const newScore = prevScore + prevMatchedLetters * 2 + 1
				const matchedLettersCount = prevMatchedLetters + 1
				const matchedTableItem = [
					prevMatchedCharacters + ~~isNewWord,
					matchedLettersCount,
					boundary[matchedPinyinIndex][0] - startBoundary,
					boundary[matchedPinyinIndex][1] - endBoundary,
				]

				if (newScore >= dpScores[matchedPinyinIndex - 1]) {
					dpScores[matchedPinyinIndex] = newScore
					dpTable[matchedPinyinIndex] = matchedTableItem

					const originalStringIndex = boundary[matchedPinyinIndex][0] - startBoundary
					const newMatched = newScore > dpScores[matchedPinyinIndex - 1]
					dpMatchPath[matchedPinyinIndex][matchIndex] = newMatched
						? [originalStringIndex - prevMatchedCharacters + ~~!isNewWord, originalStringIndex, matchedLettersCount]
						: dpMatchPath[matchedPinyinIndex - 1][matchIndex]

					foundValidMatchForCurrentChar = true
					matchResult = '匹配成功 · 更新状态'
					newScoreValue = newScore
					updatedDpTable = [...dpTable[matchedPinyinIndex]]
					const matchedPathEntry = dpMatchPath[matchedPinyinIndex][matchIndex]
					updatedDpMatchPath = matchedPathEntry ? [...matchedPathEntry] : null
				} else {
					dpLowerMatches[matchedPinyinIndex] = [matchedTableItem, newScore]
					savedLowerMatch = [[...matchedTableItem], newScore]

					dpScores[matchedPinyinIndex] = dpScores[matchedPinyinIndex - 1]
					dpMatchPath[matchedPinyinIndex][matchIndex] = dpMatchPath[matchedPinyinIndex - 1][matchIndex]

					const gap = charIndex - startBoundary - dpTable[matchedPinyinIndex - 1][2]
					dpTable[matchedPinyinIndex] = gap === 0 ? [...dpTable[matchedPinyinIndex - 1]] : [...defaultDpTableValue]

					matchResult = '得分不足 · 暂存低分匹配并保持原状态'
					gapValue = gap
					finalDpTable = [...dpTable[matchedPinyinIndex]]
				}
			} else {
				dpScores[matchedPinyinIndex] = dpScores[matchedPinyinIndex - 1]
				dpMatchPath[matchedPinyinIndex][matchIndex] = dpMatchPath[matchedPinyinIndex - 1][matchIndex]

				const gap = charIndex - startBoundary - dpTable[matchedPinyinIndex - 1][2]
				dpTable[matchedPinyinIndex] = gap === 0 ? [...dpTable[matchedPinyinIndex - 1]] : [...defaultDpTableValue]

				matchResult = '未命中 · 继承或重置状态'
				gapValue = gap
				finalDpTable = [...dpTable[matchedPinyinIndex]]
			}

			steps.push({
				stepNumber: stepCount++,
				description: `检查目标字符 '${currentChar}' (matchIndex = ${matchIndex})`,
				matchIndex,
				matchedPinyinIndex,
				currentChar,
				variables: {
					checkPosition,
					currentPinyinChar,
					currentTargetChar,
					isEqual,
					isNewWord,
					isContinuation,
					prevScore,
					prevMatchedCharacters,
					prevMatchedLetters,
					...(lowerMatch ? { continuedLowerMatch: [[...lowerMatch[0]], lowerMatch[1]] } : {}),
					matchResult,
					newScoreValue,
					updatedDpTable,
					updatedDpMatchPath,
					...(savedLowerMatch ? { savedLowerMatch } : {}),
					...(typeof gapValue !== 'undefined' ? { gapValue } : {}),
					...(typeof finalDpTable !== 'undefined' ? { finalDpTable } : {}),
				},
				dpTable: dpTable.map((row) => [...row]),
				dpScores: [...dpScores],
				dpMatchPath: dpMatchPath.map((row) => [...row]),
				highlightIndex: matchedPinyinIndex,
			})
		}

		if (!foundValidMatchForCurrentChar) {
			return {
				error: `无法为字符 '${currentChar}' 找到有效匹配`,
				steps,
			}
		}
	}

	return {
		success: true,
		steps,
		finalResult: {
			dpTable,
			dpScores,
			dpMatchPath,
		},
	}
}

export default function Visual() {
	const [sourceText, setSourceText] = useState('你好web')
	const [targetText, setTargetText] = useState('nwe')
	const [allSteps, setAllSteps] = useState<Step[]>([])
	const [currentStepIndex, setCurrentStepIndex] = useState(0)
	const [results, setResults] = useState<SimulationResult | null>(null)
	const [showTables, setShowTables] = useState(false)
	const [showMapping, setShowMapping] = useState(false)
	const [mappingData, setMappingData] = useState<ReturnType<typeof extractBoundaryMapping> | null>(null)
	const [isPlaying, setIsPlaying] = useState(false)
	const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

	const analyzeAlgorithm = useCallback(() => {
		if (!sourceText || !targetText) {
			setResults({ error: '请输入源文本和目标文本', steps: [] })
			setShowTables(false)
			setMappingData(null)
			return
		}

		const data = extractBoundaryMapping(sourceText.toLowerCase())
		setMappingData(data)

		const simulationResults = simulateDP(sourceText, targetText.toLowerCase())
		setResults(simulationResults)

		if (simulationResults.success) {
			setAllSteps(simulationResults.steps)
			setCurrentStepIndex(0)
			setShowTables(true)
		} else {
			setShowTables(false)
		}
	}, [sourceText, targetText])

	const scrollToPosition = useCallback(
		(stepIndex: number) => {
			setTimeout(() => {
				const step = allSteps[stepIndex]
				if (!step || step.highlightIndex === undefined) return

				const highlightIndex = step.highlightIndex
				const currentStepCol = stepIndex
				const tableIds = ['dp-table', 'dp-scores', 'dp-match-path']

				tableIds.forEach((tableId) => {
					const tableContainer = document.getElementById(tableId)
					if (!tableContainer) return

					const highlightedRows = tableContainer.querySelectorAll(`tr[data-row-index="${highlightIndex}"]`)
					if (highlightedRows.length > 0) {
						const targetRow = highlightedRows[0] as HTMLElement
						const containerRect = tableContainer.getBoundingClientRect()
						const rowRect = targetRow.getBoundingClientRect()
						const scrollOffset = rowRect.top + rowRect.height / 2 - (containerRect.top + containerRect.height / 2)
						tableContainer.scrollBy({ top: scrollOffset, behavior: 'smooth' })
					}

					setTimeout(() => {
						const stepCells = tableContainer.querySelectorAll(`[data-step-col="${currentStepCol}"]`)
						if (stepCells.length > 0) {
							const targetCell = stepCells[0] as HTMLElement
							const containerRect = tableContainer.getBoundingClientRect()
							const cellRect = targetCell.getBoundingClientRect()
							const scrollOffset = cellRect.left + cellRect.width / 2 - (containerRect.left + containerRect.width / 2)
							tableContainer.scrollBy({ left: scrollOffset, behavior: 'smooth' })
						}
					}, 100)
				})
			}, 150)
		},
		[allSteps]
	)

	const nextStep = useCallback(() => {
		if (currentStepIndex < allSteps.length - 1) {
			const newIndex = currentStepIndex + 1
			setCurrentStepIndex(newIndex)
			scrollToPosition(newIndex)
		}
	}, [currentStepIndex, allSteps.length, scrollToPosition])

	const previousStep = useCallback(() => {
		if (currentStepIndex > 0) {
			const newIndex = currentStepIndex - 1
			setCurrentStepIndex(newIndex)
			scrollToPosition(newIndex)
		}
	}, [currentStepIndex, scrollToPosition])

	const resetToStart = useCallback(() => {
		setCurrentStepIndex(0)
		scrollToPosition(0)
	}, [scrollToPosition])

	const jumpToLastStep = useCallback(() => {
		const lastIndex = allSteps.length - 1
		setCurrentStepIndex(lastIndex)
		scrollToPosition(lastIndex)
	}, [allSteps.length, scrollToPosition])

	const handlePause = useCallback(() => {
		setIsPlaying(false)
		if (intervalRef.current) {
			clearInterval(intervalRef.current)
			intervalRef.current = null
		}
	}, [])

	const handlePlay = useCallback(() => {
		if (currentStepIndex >= allSteps.length - 1) return

		setIsPlaying(true)
		intervalRef.current = setInterval(() => {
			setCurrentStepIndex((prevIndex) => {
				const newIndex = prevIndex + 1
				if (newIndex >= allSteps.length - 1) {
					setIsPlaying(false)
					if (intervalRef.current) {
						clearInterval(intervalRef.current)
						intervalRef.current = null
					}
					return allSteps.length - 1
				}
				setTimeout(() => scrollToPosition(newIndex), 50)
				return newIndex
			})
		}, 900)
	}, [currentStepIndex, allSteps.length, scrollToPosition])

	useEffect(() => {
		handlePause()
		const timeoutId = setTimeout(() => {
			if (sourceText.trim() && targetText.trim()) {
				analyzeAlgorithm()
			} else {
				setResults(null)
				setShowTables(false)
				setMappingData(null)
				setAllSteps([])
				setCurrentStepIndex(0)
			}
		}, 250)

		return () => clearTimeout(timeoutId)
	}, [sourceText, targetText, analyzeAlgorithm, handlePause])

	useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			if (!showTables || allSteps.length === 0) return

			const activeElement = document.activeElement
			const isInputFocused =
				activeElement &&
				(activeElement.tagName === 'INPUT' ||
					activeElement.tagName === 'TEXTAREA' ||
					activeElement.getAttribute('contenteditable') === 'true')
			if (isInputFocused) return

			if (event.key === 'ArrowLeft') {
				event.preventDefault()
				previousStep()
			} else if (event.key === 'ArrowRight') {
				event.preventDefault()
				nextStep()
			}
		}

		document.addEventListener('keydown', handleKeyDown)
		return () => document.removeEventListener('keydown', handleKeyDown)
	}, [showTables, allSteps.length, previousStep, nextStep])

	useEffect(() => {
		return () => {
			if (intervalRef.current) {
				clearInterval(intervalRef.current)
				intervalRef.current = null
			}
		}
	}, [])

	useEffect(() => {
		if (isPlaying && currentStepIndex >= allSteps.length - 1) {
			handlePause()
		}
	}, [currentStepIndex, allSteps.length, isPlaying, handlePause])

	const currentStep = allSteps[currentStepIndex]
	const progressPct = allSteps.length > 1 ? (currentStepIndex / (allSteps.length - 1)) * 100 : 100
	const normalizedTarget = targetText.toLowerCase()
	const hitSummary =
		mappingData && results?.success ? searchSentenceByBoundaryMapping(mappingData, normalizedTarget) : null

	const renderDpTable = (steps: Step[], stepIdx: number, highlightIndex?: number) => {
		const relevantSteps = steps.slice(0, stepIdx + 1)
		const maxLength = Math.max(...relevantSteps.map((s) => s.dpTable.length))

		return (
			<div className={styles.tableScroll} id='dp-table'>
				<table className={`${styles.matrixTable} font-mono tabular-nums`}>
					<thead>
						<tr>
							<th className={styles.stickyCol}>#</th>
							{relevantSteps.map((_, idx) => (
								<th key={`dp-h-${idx}`} data-step-col={idx}>
									S{idx}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{Array.from({ length: maxLength }, (_, rowIndex) => (
							<tr
								key={`dp-r-${rowIndex}`}
								className={rowIndex === highlightIndex ? styles.rowHighlight : ''}
								data-row-index={rowIndex}
							>
								<td className={styles.stickyCol}>{rowIndex}</td>
								{relevantSteps.map((step, sIdx) => {
									const isCellActive = rowIndex === highlightIndex && sIdx === stepIdx
									const row = step.dpTable[rowIndex]
									return (
										<td
											key={`dp-c-${rowIndex}-${sIdx}`}
											className={isCellActive ? styles.cellActive : ''}
											data-step-col={sIdx}
											data-row-index={rowIndex}
										>
											{row ? `[${row.join(',')}]` : '—'}
										</td>
									)
								})}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		)
	}

	const renderScoresTable = (steps: Step[], stepIdx: number, highlightIndex?: number) => {
		const relevantSteps = steps.slice(0, stepIdx + 1)
		const maxLength = Math.max(...relevantSteps.map((s) => s.dpScores.length))

		return (
			<div className={styles.tableScroll} id='dp-scores'>
				<table className={`${styles.matrixTable} font-mono tabular-nums`}>
					<thead>
						<tr>
							<th className={styles.stickyCol}>#</th>
							{relevantSteps.map((_, idx) => (
								<th key={`sc-h-${idx}`} data-step-col={idx}>
									S{idx}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{Array.from({ length: maxLength }, (_, rowIndex) => (
							<tr
								key={`sc-r-${rowIndex}`}
								className={rowIndex === highlightIndex ? styles.rowHighlight : ''}
								data-row-index={rowIndex}
							>
								<td className={styles.stickyCol}>{rowIndex}</td>
								{relevantSteps.map((step, sIdx) => {
									const isCellActive = rowIndex === highlightIndex && sIdx === stepIdx
									const score = step.dpScores[rowIndex]
									return (
										<td
											key={`sc-c-${rowIndex}-${sIdx}`}
											className={isCellActive ? styles.cellActive : ''}
											data-step-col={sIdx}
											data-row-index={rowIndex}
										>
											{score !== undefined ? score : '—'}
										</td>
									)
								})}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		)
	}

	const renderMatchPathTable = (
		dpMatchPath: (number[] | undefined)[][],
		highlightIndex?: number,
		matchIndex?: number
	) => {
		const maxMatchIndex = Math.max(...dpMatchPath.map((row) => row.length))
		const backtrackPath: Array<{ row: number; col: number }> = []
		const isLastStep = currentStepIndex === allSteps.length - 1

		if (isLastStep && dpMatchPath.length > 0 && normalizedTarget) {
			const pinyinLength = dpMatchPath.length - 1
			const targetLength = normalizedTarget.length

			if (dpMatchPath[pinyinLength]?.[targetLength - 1]) {
				let backtrackPinyinIndex = pinyinLength
				let remainingTargetIndex = targetLength - 1

				while (remainingTargetIndex >= 0 && backtrackPinyinIndex >= 0) {
					const matchData = dpMatchPath[backtrackPinyinIndex]?.[remainingTargetIndex]
					if (matchData) {
						backtrackPath.push({ row: backtrackPinyinIndex, col: remainingTargetIndex })
						const [start, , matchedLetters] = matchData
						if (mappingData?.originalIndices) {
							const startIndex = mappingData.boundary[1][0]
							backtrackPinyinIndex =
								mappingData.originalIndices[start + startIndex] - mappingData.originalIndices[startIndex] - 1
						} else {
							backtrackPinyinIndex -= matchedLetters
						}
						remainingTargetIndex -= matchedLetters
					} else {
						break
					}
				}
			}
		}

		return (
			<>
				<div className={styles.tableScroll} id='dp-match-path'>
					<table className={`${styles.matrixTable} font-mono tabular-nums`}>
						<thead>
							<tr>
								<th className={styles.stickyCol}>#</th>
								{Array.from({ length: maxMatchIndex }, (_, i) => (
									<th key={`mp-h-${i}`} data-step-col={i}>
										M{i}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{dpMatchPath.map((row, rowIndex) => {
								const isInBacktrackPath = backtrackPath.some((p) => p.row === rowIndex)
								const rowClass =
									rowIndex === highlightIndex ? styles.rowHighlight : isInBacktrackPath ? styles.rowBacktrack : ''

								return (
									<tr key={`mp-r-${rowIndex}`} className={rowClass} data-row-index={rowIndex}>
										<td className={styles.stickyCol}>{rowIndex}</td>
										{Array.from({ length: maxMatchIndex }, (_, colIndex) => {
											const isBacktrackCell = backtrackPath.some((p) => p.row === rowIndex && p.col === colIndex)
											const isActiveCell = rowIndex === highlightIndex && colIndex === matchIndex
											const cellClass = isActiveCell ? styles.cellActive : isBacktrackCell ? styles.cellBacktrack : ''
											const cellVal = row[colIndex]
											return (
												<td
													key={`mp-c-${rowIndex}-${colIndex}`}
													className={cellClass}
													data-step-col={colIndex}
													data-row-index={rowIndex}
												>
													{cellVal ? `[${cellVal.join(',')}]` : '—'}
												</td>
											)
										})}
									</tr>
								)
							})}
						</tbody>
					</table>
				</div>
				{isLastStep && backtrackPath.length > 0 && (
					<div className={`${styles.backtrackBanner} font-mono`}>
						<strong>回溯路径：</strong>
						{backtrackPath.map((p) => `(${p.row},${p.col})`).join(' → ')}
					</div>
				)}
			</>
		)
	}

	const matchResultText =
		currentStep?.variables && typeof currentStep.variables.matchResult === 'string'
			? currentStep.variables.matchResult
			: null

	return (
		<main className={styles.page}>
			<section className={styles.hero}>
				<div className={`${styles.eyebrow} font-mono`}>
					<GitBranch size={14} /> ALGORITHM VISUALIZER
				</div>
				<h1>动态规划匹配过程可视化</h1>
				<p>逐步观察汉字与拼音的边界映射、得分更新以及最优匹配回溯路径。</p>
			</section>

			<section className={styles.panel} aria-label='算法输入'>
				<div className={styles.inputGrid}>
					<div className={styles.inputCell}>
						<label htmlFor='visual-source'>
							<span>源文本</span>
							<code className='font-mono'>originalString</code>
						</label>
						<input
							id='visual-source'
							type='text'
							value={sourceText}
							onChange={(e) => setSourceText(e.target.value)}
							placeholder='例如：你好web'
							autoComplete='off'
							spellCheck={false}
						/>
					</div>
					<div className={styles.inputCell}>
						<label htmlFor='visual-target'>
							<span>目标查询</span>
							<code className='font-mono'>target</code>
						</label>
						<input
							id='visual-target'
							type='text'
							value={targetText}
							onChange={(e) => setTargetText(e.target.value)}
							placeholder='例如：nwe'
							autoComplete='off'
							spellCheck={false}
						/>
					</div>
				</div>

				<div className={styles.presetStrip}>
					<span>预设用例</span>
					{PRESETS.map((preset) => {
						const active = sourceText === preset.source && targetText === preset.target
						return (
							<button
								key={`${preset.source}-${preset.target}`}
								type='button'
								className={`${styles.presetBtn} ${active ? styles.presetBtnActive : ''}`}
								onClick={() => {
									setSourceText(preset.source)
									setTargetText(preset.target)
								}}
							>
								<code className='font-mono'>{preset.source}</code>
								<span className={styles.presetArrow}>→</span>
								<code className='font-mono'>{preset.target}</code>
								<span>({preset.label})</span>
							</button>
						)
					})}
				</div>
			</section>

			{results?.error && (
				<div role='alert' className={`${styles.statusBar} ${styles.statusError}`}>
					{results.error}
				</div>
			)}

			{mappingData && hitSummary?.hitRanges && hitSummary.hitRanges.length > 0 && (
				<section className={styles.statusBar} aria-label='匹配结果'>
					<div className={styles.highlightRow}>
						<span className={styles.highlightLabel}>命中原文</span>
						<div className={`${styles.charTokens} font-mono`}>
							{mappingData.originalString.split('').map((char: string, index: number) => {
								const isHit = hitSummary.hitRanges.some(([start, end]) => index >= start && index <= end)
								return (
									<span key={`hit-${index}-${char}`} className={isHit ? styles.charHit : styles.charNormal}>
										{char}
									</span>
								)
							})}
						</div>
					</div>
					<code className={`${styles.rangePill} font-mono tabular-nums`}>
						hitRanges: [{hitSummary.hitRanges.map(([s, e]) => `[${s}, ${e}]`).join(', ')}]
					</code>
				</section>
			)}

			{mappingData && (
				<section className={styles.panel} aria-label='Boundary Mapping 数据'>
					<div className={styles.sectionHeader}>
						<h2>Boundary Mapping 映射数据</h2>
						<button type='button' className={styles.collapseBtn} onClick={() => setShowMapping((v) => !v)}>
							{showMapping ? (
								<>
									收起 <ChevronUp size={14} />
								</>
							) : (
								<>
									展开详情 <ChevronDown size={14} />
								</>
							)}
						</button>
					</div>

					<div className={styles.mappingGrid}>
						<div className={styles.mappingCard}>
							<div className={styles.mappingTitle}>originalString（长度 {mappingData.originalLength}）</div>
							<div className={`${styles.mappingValue} font-mono`}>{mappingData.originalString}</div>
						</div>
						<div className={styles.mappingCard}>
							<div className={styles.mappingTitle}>pinyinString（长度 {mappingData.pinyinString.length}）</div>
							<div className={`${styles.mappingValue} font-mono`}>{mappingData.pinyinString}</div>
						</div>
						{showMapping && (
							<>
								<div className={styles.mappingCard}>
									<div className={styles.mappingTitle}>originalIndices</div>
									<div className={`${styles.mappingValue} font-mono`}>
										{JSON.stringify(mappingData.originalIndices)}
									</div>
								</div>
								<div className={`${styles.mappingCard} ${styles.mappingCardFull}`}>
									<div className={styles.mappingTitle}>boundary</div>
									<div className={`${styles.mappingScroll} font-mono`}>{JSON.stringify(mappingData.boundary)}</div>
								</div>
							</>
						)}
					</div>
				</section>
			)}

			{showTables && currentStep && (
				<section className={styles.panel} aria-label='动态规划单步演进'>
					<div className={styles.transportBar}>
						<div className={styles.transportControls}>
							<button
								type='button'
								className={styles.ctrlBtn}
								onClick={previousStep}
								disabled={currentStepIndex === 0 || isPlaying}
								title='键盘左方向键 ←'
							>
								<ChevronLeft size={14} /> 上一步
							</button>
							<button
								type='button'
								className={styles.ctrlBtn}
								onClick={nextStep}
								disabled={currentStepIndex === allSteps.length - 1 || isPlaying}
								title='键盘右方向键 →'
							>
								下一步 <ChevronRight size={14} />
							</button>
							{!isPlaying ? (
								<button
									type='button'
									className={`${styles.ctrlBtn} ${styles.ctrlBtnPrimary}`}
									onClick={handlePlay}
									disabled={currentStepIndex >= allSteps.length - 1}
								>
									<Play size={13} /> 自动播放
								</button>
							) : (
								<button type='button' className={`${styles.ctrlBtn} ${styles.ctrlBtnDanger}`} onClick={handlePause}>
									<Pause size={13} /> 暂停
								</button>
							)}
							<button
								type='button'
								className={styles.ctrlBtn}
								onClick={jumpToLastStep}
								disabled={currentStepIndex === allSteps.length - 1 || isPlaying}
							>
								<FastForward size={13} /> 末步回溯
							</button>
							<button type='button' className={styles.ctrlBtn} onClick={resetToStart} disabled={isPlaying}>
								<RotateCcw size={13} /> 重置
							</button>
						</div>

						<div className={`${styles.stepCounter} font-mono tabular-nums`}>
							<span>支持键盘 ← / → 切换</span>
							<strong>
								Step {currentStepIndex + 1} / {allSteps.length}
							</strong>
						</div>
					</div>

					<div className={styles.progressTrack} aria-hidden='true'>
						<div className={styles.progressFill} style={{ width: `${progressPct}%` }} />
					</div>

					<div className={styles.traversalBox}>
						<div className={styles.stepSummary}>
							<span className={styles.stepDesc}>{currentStep.description}</span>
							{matchResultText && (
								<span
									className={`${styles.stepBadge} ${matchResultText.startsWith('匹配成功') ? styles.stepBadgeHit : ''}`}
								>
									{matchResultText}
								</span>
							)}
						</div>

						{mappingData && currentStep.matchedPinyinIndex >= 0 && (
							<>
								<div className={styles.ribbonRow}>
									<div className={styles.ribbonLabel}>目标字符串遍历（matchIndex = {currentStep.matchIndex}）</div>
									<div className={`${styles.ribbonCells} font-mono`}>
										{normalizedTarget.split('').map((char, idx) => (
											<span
												key={`t-${idx}-${char}`}
												className={`${styles.ribbonCell} ${
													idx === currentStep.matchIndex
														? styles.ribbonCurrentTarget
														: idx < currentStep.matchIndex
															? styles.ribbonDone
															: ''
												}`}
											>
												{char}
												<sub>{idx}</sub>
											</span>
										))}
									</div>
								</div>

								<div className={styles.ribbonRow}>
									<div className={styles.ribbonLabel}>
										拼音字符串遍历（matchedPinyinIndex = {currentStep.matchedPinyinIndex}）
									</div>
									<div className={`${styles.ribbonCells} font-mono`}>
										{mappingData.pinyinString.split('').map((char: string, idx: number) => (
											<span
												key={`p-${idx}-${char}`}
												className={`${styles.ribbonCell} ${
													idx === currentStep.matchedPinyinIndex - 1
														? styles.ribbonCurrentPinyin
														: idx < currentStep.matchedPinyinIndex - 1
															? styles.ribbonDone
															: ''
												}`}
											>
												{char}
												<sub>{idx}</sub>
											</span>
										))}
									</div>
								</div>

								<div className={styles.legend}>
									<span className={styles.legendItem}>
										<span
											className={styles.swatch}
											style={{ background: 'var(--blue-soft)', borderColor: 'var(--blue-border)' }}
										/>
										当前目标字符
									</span>
									<span className={styles.legendItem}>
										<span
											className={styles.swatch}
											style={{ background: 'var(--amber-soft)', borderColor: 'var(--amber-border)' }}
										/>
										当前拼音位置
									</span>
									<span className={styles.legendItem}>
										<span
											className={styles.swatch}
											style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)' }}
										/>
										已处理位置
									</span>
								</div>
							</>
						)}
					</div>

					<div className={styles.tablesGrid}>
						<div className={styles.matrixCard}>
							<div className={styles.matrixHead}>
								<h3 className='font-mono'>dpTable</h3>
								<p>[匹配字符数, 匹配字母数, 边界起, 边界止]</p>
							</div>
							{renderDpTable(allSteps, currentStepIndex, currentStep.highlightIndex)}
						</div>

						<div className={styles.matrixCard}>
							<div className={styles.matrixHead}>
								<h3 className='font-mono'>dpScores</h3>
								<p>各位置的累计最优得分</p>
							</div>
							{renderScoresTable(allSteps, currentStepIndex, currentStep.highlightIndex)}
						</div>

						<div className={styles.matrixCard}>
							<div className={styles.matrixHead}>
								<h3 className='font-mono'>dpMatchPath</h3>
								<p>[原文起下标, 原文止下标, 匹配字母数]</p>
							</div>
							{renderMatchPathTable(currentStep.dpMatchPath, currentStep.highlightIndex, currentStep.matchIndex)}
						</div>
					</div>

					{currentStep.variables && (
						<div className={styles.varsSection}>
							<h3 className={styles.varsTitle}>当前步骤变量状态</h3>
							<div className={styles.varsGrid}>
								{Object.entries(currentStep.variables).map(([key, value]) => (
									<div key={key} className={`${styles.varItem} font-mono`}>
										<span className={styles.varKey}>{key}:</span>
										<span className={styles.varVal}>{JSON.stringify(value)}</span>
									</div>
								))}
							</div>
						</div>
					)}
				</section>
			)}
		</main>
	)
}
