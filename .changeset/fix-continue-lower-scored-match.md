---
"text-search-engine": patch
---

fix: let the next letters continue a pinyin match that scored lower than an earlier one (`wyyinyue` finds 网易云音乐)
fix: 修复得分较低的拼音命中被丢弃后，后续字母无法接着它连续匹配的问题（`wyyinyue` 可以搜到网易云音乐）
