export interface WordNode {
  id: string; word: string; language: string; meaning: string
  family: string; era?: string; x?: number; y?: number
}
export interface WordLink {
  source: string | WordNode; target: string | WordNode
  type: 'cognate' | 'derived' | 'borrowed' | 'reconstructed'
  description?: string
}
export interface CognateSet {
  root: string; meaning: string
  languages: Record<string, string>
  period: string; family: string
}
export interface LanguageFamily {
  id: string; name: string; color: string; languages: string[]; era: string
}

/** 单个后代语言上发生的变化类型 */
export type ChangeKind = 'shift' | 'retained' | 'replaced' | 'loan'

/** 演化链上单个节点（词根 → 某语言）的判定结果 */
export interface ChainLinkInfo {
  id: string
  language: string
  word: string
  branch: string
  kind: ChangeKind
  label: string
}

/** 一类关键变化（含举例词） */
export interface ChainChange {
  key: string
  kind: ChangeKind
  rule: string
  from: string
  to: string
  scope: string
  examples: { language: string; word: string }[]
}

/** 整条演化链的汇总 */
export interface ChainSummary {
  rootId: string
  root: string
  meaning: string
  era?: string
  latinWord?: string
  links: ChainLinkInfo[]
  changes: ChainChange[]
  counts: Record<ChangeKind, number>
}
