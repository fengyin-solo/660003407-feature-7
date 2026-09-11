import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { COGNATE_SETS, LANGUAGE_FAMILIES, buildGraph } from '../mock/data'
import { summarizeChain, rootIdOf } from '../lib/evolution'
import type { WordNode, ChainSummary } from '../types'
export { LANGUAGE_FAMILIES, COGNATE_SETS }

export const useEtymologyStore = defineStore('etymology', () => {
  const graph = ref(buildGraph())
  const selectedNode = ref<WordNode | null>(null)
  const searchQuery = ref('')
  const selectedFamily = ref('all')

  /** 当前选中节点所属词根的 id（root 节点或后代节点都归一化到词根） */
  const selectedRootId = computed(() =>
    selectedNode.value ? rootIdOf(selectedNode.value.id) : null)

  /** 被选中演化链上的全部节点 id 集合（用于图谱高亮） */
  const chainNodeIds = computed<Set<string>>(() => {
    if (!selectedRootId.value) return new Set()
    const rootId = selectedRootId.value
    const set = new Set<string>([rootId])
    for (const l of graph.value.links) {
      const s = typeof l.source === 'string' ? l.source : l.source.id
      const t = typeof l.target === 'string' ? l.target : l.target.id
      if (s === rootId) set.add(t)
    }
    return set
  })

  /** 当前演化链的关键变化汇总 */
  const activeChain = computed<ChainSummary | null>(() =>
    selectedRootId.value
      ? summarizeChain(graph.value.nodes, graph.value.links, selectedRootId.value)
      : null)

  const filteredCognates = computed(() =>
    COGNATE_SETS.filter(cs => {
      const q = searchQuery.value.toLowerCase()
      const matchSearch = !q || cs.root.toLowerCase().includes(q) || cs.meaning.includes(q) || Object.values(cs.languages).some((w: string) => w.toLowerCase().includes(q))
      const matchFamily = selectedFamily.value === 'all' || cs.family === selectedFamily.value
      return matchSearch && matchFamily
    })
  )

  function selectNode(node: WordNode | null) {
    // 再次点击当前选中的节点本身则取消选中
    if (node && selectedNode.value && node.id === selectedNode.value.id) {
      selectedNode.value = null
    } else {
      selectedNode.value = node
    }
  }

  return {
    graph, selectedNode, searchQuery, selectedFamily,
    selectedRootId, chainNodeIds, activeChain, filteredCognates,
    selectNode,
  }
})
