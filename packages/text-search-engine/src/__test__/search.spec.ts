import { extractBoundaryMapping } from '../boundary'
import { search } from '../exports'
import { searchByBoundaryMapping, searchSentenceByBoundaryMapping, searchWithIndexOf } from '../search'

describe('search', () => {
	test('searchByBoundaryMapping should work', () => {
		const source = 'node'
		const target = 'no'
		const mappingData = extractBoundaryMapping(source)
		const range = searchByBoundaryMapping(mappingData, target, 0, source.length)
		expect(range).toEqual([[0, 1]])
	})

	test('single-letter search should return the first valid character or pinyin initial', () => {
		const source = 'zz 的行 xx'
		const mappingData = extractBoundaryMapping(source, {
			的: ['de', 'di'],
			行: ['xing', 'hang'],
		})

		expect(searchByBoundaryMapping(mappingData, 'd', 3, 5)).toEqual([[3, 3]])
		expect(searchByBoundaryMapping(mappingData, 'h', 3, 5)).toEqual([[4, 4]])
		// 'i' only appears inside pinyin and is not a valid first-letter match.
		expect(searchByBoundaryMapping(mappingData, 'i', 3, 5)).toBeUndefined()
	})

	test('every reading of a heteronym should continue from the character before it', () => {
		const pinyinMap = {
			成: ['cheng'],
			厂: ['chang'],
			长: ['chang', 'zhang'],
			参: ['can', 'shen', 'cen'],
			陈: ['chen'],
			带: ['dai'],
			胺: ['an', 'e'],
			椊: ['zu', 'cui'],
			眙: ['yi', 'chi'],
		}
		const hit = (source: string, target: string) =>
			searchByBoundaryMapping(extractBoundaryMapping(source, pinyinMap), target, 0, source.length)

		expect(hit('成长', 'cz')).toEqual([[0, 1]])
		expect(hit('厂长', 'cz')).toEqual([[0, 1]])
		expect(hit('陈参', 'cs')).toEqual([[0, 1]])
		expect(hit('成长', 'czh')).toEqual([[0, 1]])
		expect(hit('成长', 'cc')).toEqual([[0, 1]])
		expect(hit('a成长', 'acz')).toEqual([[0, 2]])
		// one range, the two characters are next to each other
		expect(hit('带胺', '带e')).toEqual([[0, 1]])
		// threw a TypeError before
		expect(hit('椊眙胺', 'cchie')).toEqual([[0, 2]])
		// not only heteronyms: the literal 陈 and its pinyin both start from the first 陈
		expect(hit('陈陈', '陈c')).toEqual([[0, 1]])
		// one character can not be matched with two of its readings
		expect(hit('长', 'cz')).toBeUndefined()
		expect(hit('成长', 'ccz')).toBeUndefined()
		// partial slice with startIndex > 0 should use the sliced character-entry offset
		const sliced = extractBoundaryMapping('xx成长yy', pinyinMap)
		expect(searchByBoundaryMapping(sliced, 'cz', 2, 4)).toEqual([[2, 3]])
		expect(searchByBoundaryMapping(sliced, 'czh', 2, 4)).toEqual([[2, 3]])
		const repeatedPrefix = extractBoundaryMapping('长成长', pinyinMap)
		expect(searchByBoundaryMapping(repeatedPrefix, 'cz', 1, 3)).toEqual([[1, 2]])
		expect(searchByBoundaryMapping(repeatedPrefix, 'cz', 0, 1)).toBeUndefined()
	})

	test('the next letter should continue a match even if an earlier match scored higher', () => {
		// the `y` of 云 (yun) follows 易 and scores higher, but `in` can only continue the `y` of 音 (yin)
		expect(search('网易云音乐', 'wyyinyue')).toEqual([
			[0, 1],
			[3, 4],
		])
		// the `d` of 电 (dian) follows 国, but `ong` can only continue the `d` of 动 (dong)
		expect(search('中国电动车', 'zgdong')).toEqual([
			[0, 1],
			[3, 3],
		])
		expect(search('百度地图', 'baiditu')).toEqual([
			[0, 0],
			[2, 3],
		])
		expect(search('A站最新做法', 'azuo')).toEqual([
			[0, 0],
			[4, 4],
		])
	})

	test('bounded DP search should preserve long-tail and repeated-character results', () => {
		expect(search(`a_b_c_d_e_f${'x'.repeat(1_000)}`, 'abcdef')).toEqual([
			[0, 0],
			[2, 2],
			[4, 4],
			[6, 6],
			[8, 8],
			[10, 10],
		])
		expect(search('abababab', 'aaaa')).toEqual([
			[0, 0],
			[2, 2],
			[4, 4],
			[6, 6],
		])
		expect(search(`zxhxo zhx${'q'.repeat(1_000)}`, 'zho')).toEqual([
			[0, 0],
			[2, 2],
			[4, 4],
		])
	})

	test('bounded DP search should preserve multi-word and partial-range results', () => {
		const source = `zxhxo zhx 监控${'q'.repeat(1_000)}`
		const mappingData = extractBoundaryMapping(source, {
			监: ['jian'],
			控: ['kong'],
		})

		expect(searchByBoundaryMapping(mappingData, 'zho', 0, 10)).toEqual([
			[0, 0],
			[2, 2],
			[4, 4],
		])
		expect(searchSentenceByBoundaryMapping(mappingData, 'zho jk')).toEqual({
			hitRanges: [
				[0, 0],
				[2, 2],
				[4, 4],
				[10, 11],
			],
			wordHitRangesMapping: {
				0: [
					[0, 0],
					[2, 2],
					[4, 4],
				],
				1: [[10, 11]],
			},
		})
	})

	test('fuzzy fallback should only check indexOf once', () => {
		const indexOfSpy = jest.spyOn(String.prototype, 'indexOf')
		indexOfSpy.mockClear()
		const result = search('a_b', 'ab')
		const indexOfCallCount = indexOfSpy.mock.calls.length
		indexOfSpy.mockRestore()

		expect(result).toEqual([
			[0, 0],
			[2, 2],
		])
		expect(indexOfCallCount).toBe(1)
	})

	test('search should work with pure latin', () => {
		const source = 'nonode'
		expect(search(source, 'no')).toEqual([[0, 1]])
		// 匹配到 nod，连续三个的的权重值更高
		expect(search(source, 'nod')).toEqual([[2, 4]])
		expect(search(source, 'oo')).toEqual([
			[1, 1],
			[3, 3],
		])
	})

	test('search should work with pure Chinese characters', () => {
		const source = '地表最强前端监控平台'
		expect(search(source, 'jk')).toEqual([[6, 7]])
		expect(search(source, 'qianduapt')).toEqual([
			[4, 5],
			[8, 9],
		])
	})

	test('search should work with Chinese characters and latin', () => {
		const source_1 = 'Node.js 最强监控平台 V8'
		expect(search(source_1, 'nodejk')).toEqual([
			[0, 3],
			[10, 11],
		])
		expect(search(source_1, 'jkv8')).toEqual([
			[10, 11],
			[15, 16],
		])

		const source_2 = 'a_nd你你的就是我的'
		expect(search(source_2, 'nd')).toEqual([[2, 3]])
		// 匹配到 你你的
		expect(search(source_2, 'nnd')).toEqual([[4, 6]])
		// 匹配到 a_'n'd你你的就'是我的'
		expect(search(source_2, 'nshwode')).toEqual([
			[2, 2],
			[8, 10],
		])
	})

	test('search should work with space characters for break word', () => {
		const source_1 = 'Node.js 最强监控平台 V8'
		expect(search(source_1, 'jknode')).toEqual(undefined)
		// 加空格后，每个词都是独立的，都会从头开始匹配，已匹配到的词会被移除，下次从头匹配时会忽略已匹配到的词
		expect(search(source_1, 'jk node')).toEqual([
			[0, 3],
			[10, 11],
		])
	})

	test('search should work like Backtracking', () => {
		const source_1 = 'zxhxo zhx'
		expect(search(source_1, 'zh')).toEqual([[6, 7]])
		// 虽然 zh 权重值比较高，但后面没有匹配到 o
		expect(search(source_1, 'zho')).toEqual([
			[0, 0],
			[2, 2],
			[4, 4],
		])
	})

	test('mergeSpaces should work within search', () => {
		const source_1 = 'chrome 应用商店'
		expect(search(source_1, 'meyinyon', { mergeSpaces: false })).toEqual([
			[4, 5],
			[7, 8],
		])
		expect(search(source_1, 'meyinyon', { mergeSpaces: true })).toEqual([[4, 8]])
	})

	test('strictnessCoefficient should work within search', () => {
		const source_1 = 'Node.js 最强监控平台 V8'
		expect(search(source_1, 'nozjk')).toEqual([
			[0, 1],
			[8, 8],
			[10, 11],
		])

		// 当 strictnessCoefficient 为 0.5 时，nozjk 为 五个字符， Math.ceil(5 * 0.5) = 3， 命中小于等于 3 个字符时正常返回
		expect(search(source_1, 'nozjk', { strictnessCoefficient: 0.5 })).toEqual([
			[0, 1],
			[8, 8],
			[10, 11],
		])

		expect(search(source_1, 'nozjk', { strictnessCoefficient: 0.4 })).toEqual(undefined)
	})

	test('searchWithIndexOf should work', () => {
		const source_1 = 'nodejs 123ab ss'
		expect(searchWithIndexOf(source_1, 'nodejs')).toEqual([[0, 5]])
		expect(searchWithIndexOf(source_1, 'nodejs ')).toEqual([[0, 6]])
		expect(searchWithIndexOf(source_1, 'nodejs  ')).toEqual(0)
		expect(searchWithIndexOf(source_1, 'js12bss')).toEqual(0)
	})
})

test('common words with a second reading match their pinyin', () => {
	expect(search('银行', 'yinhang')).toBeDefined()
	expect(search('招商银行', 'zsyh')).toBeDefined()
	expect(search('成都', 'chengdu')).toBeDefined()
	expect(search('大厦', 'dasha')).toBeDefined()
	expect(search('调整', 'tiaozheng')).toBeDefined()
	expect(search('成长', 'cz')).toEqual([[0, 1]])
	expect(search('厂长', 'cz')).toEqual([[0, 1]])
	expect(search('陈参', 'cs')).toEqual([[0, 1]])
	expect(search('带胺', '带e')).toEqual([[0, 1]])
	expect(search('椊眙胺', 'cchie')).toEqual([[0, 2]])
	expect(search('a 成长', 'a cz')).toEqual([[0, 3]])
	expect(search('a 成长', 'a cz', { mergeSpaces: false })).toEqual([
		[0, 0],
		[2, 3],
	])
})
