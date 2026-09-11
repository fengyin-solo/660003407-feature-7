<template>
  <div class="min-h-screen bg-slate-900 text-slate-200">
    <header class="border-b border-slate-700 px-6 py-4">
      <h1 class="text-2xl font-bold text-cyan-400">语言词源图谱与多语系演化追踪</h1>
      <p class="text-sm text-slate-500 mt-1">D3.js力导向图 · 印欧语系演化 · 同源词对照 · 500+词根</p>
    </header>
    <div class="p-4 space-y-4">
      <div class="grid lg:grid-cols-3 gap-4">
        <div class="lg:col-span-2 bg-slate-800 rounded-lg p-4 border border-slate-700">
          <div class="flex items-center justify-between mb-3">
            <div>
              <h3 class="text-sm font-bold text-slate-400">词源力导向网络</h3>
              <p class="text-[11px] text-slate-500 mt-0.5">点击词根或词节点高亮整条演化链，再次点击取消</p>
            </div>
            <div class="text-right space-y-1">
              <div class="flex gap-3 text-xs justify-end">
                <span v-for="f in LANGUAGE_FAMILIES" :key="f.id" class="flex items-center gap-1">
                  <span class="w-3 h-3 rounded-full" :style="{backgroundColor: f.color}"></span>{{ f.name }}
                </span>
              </div>
              <div class="flex gap-3 text-[10px] justify-end text-slate-500">
                <span class="flex items-center gap-1"><span class="inline-block w-4 h-0.5 bg-amber-500"></span>音变</span>
                <span class="flex items-center gap-1"><span class="inline-block w-4 h-0.5 bg-emerald-400"></span>保留</span>
                <span class="flex items-center gap-1"><span class="inline-block w-4 border-t-2 border-dashed border-rose-400"></span>换词</span>
                <span class="flex items-center gap-1"><span class="inline-block w-4 border-t-2 border-dotted border-violet-400"></span>借词</span>
              </div>
            </div>
          </div>
          <svg ref="svgRef" class="w-full bg-slate-900 rounded cursor-pointer" style="height:460px"></svg>
        </div>
        <div class="space-y-4">
          <!-- 演化链摘要 -->
          <div v-if="chain" class="bg-slate-800 rounded-lg p-4 border border-cyan-700/60 max-h-[720px] overflow-y-auto">
            <div class="flex items-center justify-between mb-2">
              <h3 class="text-sm font-bold text-cyan-400">演化链摘要</h3>
              <button class="text-xs text-slate-500 hover:text-slate-300" @click="store.selectNode(null)">清除 ✕</button>
            </div>
            <div class="font-mono text-lg font-bold text-cyan-300">{{ chain.root }}</div>
            <div class="text-xs text-slate-400">{{ chain.meaning }}<span v-if="chain.era"> · {{ chain.era }}</span></div>

            <div class="flex flex-wrap gap-1.5 mt-2">
              <span v-for="k in visibleKinds" :key="k"
                    class="text-[10px] px-1.5 py-0.5 rounded-full" :class="KIND_META[k].cls">
                {{ KIND_META[k].text }} {{ chain.counts[k] }}
              </span>
            </div>

            <div class="mt-3 space-y-1">
              <div v-for="l in chain.links" :key="l.id"
                   class="rounded px-2 py-1.5 cursor-pointer transition-colors"
                   :class="store.selectedNode?.id === l.id ? 'bg-slate-700 ring-1 ring-cyan-600' : 'bg-slate-900 hover:bg-slate-700/70'"
                   @click="selectChainNode(l.id)">
                <div class="flex items-center gap-2 text-xs">
                  <span class="w-2 h-2 rounded-full flex-shrink-0" :style="{backgroundColor: LANG_COLORS[l.language]}"></span>
                  <span class="w-14 flex-shrink-0" :style="{color: LANG_COLORS[l.language]}">{{ l.language }}</span>
                  <span class="font-mono flex-1 truncate">{{ l.word }}</span>
                  <span class="text-[10px] px-1.5 py-px rounded-full flex-shrink-0" :class="KIND_META[l.kind].cls">{{ KIND_META[l.kind].text }}</span>
                </div>
                <div class="text-[10px] text-slate-500 mt-0.5 pl-4">{{ l.branch }} · {{ l.label }}</div>
              </div>
            </div>

            <h4 class="text-xs font-bold text-slate-400 mt-3 mb-1.5">关键变化</h4>
            <div class="space-y-1.5">
              <div v-for="c in chain.changes" :key="c.key" class="bg-slate-900 rounded p-2 text-xs">
                <div class="font-bold" :class="KIND_META[c.kind].textCls">{{ c.rule }}</div>
                <div class="text-[10px] text-slate-500 mt-0.5">
                  <span v-if="c.from !== '—'" class="font-mono">{{ c.from }} → {{ c.to }} · </span>{{ c.scope }}
                </div>
                <div class="flex flex-wrap gap-1 mt-1">
                  <span v-for="ex in c.examples" :key="ex.language" class="bg-slate-800 rounded px-1.5 py-0.5 text-[10px]">
                    <span :style="{color: LANG_COLORS[ex.language]}">{{ ex.language }}</span>
                    <span class="font-mono text-slate-300"> {{ ex.word }}</span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
            <h3 class="text-sm font-bold text-slate-400 mb-3">语系概览</h3>
            <div class="space-y-2">
              <div v-for="f in LANGUAGE_FAMILIES" :key="f.id" class="flex items-start gap-2 text-sm">
                <span class="w-3 h-3 rounded-full mt-0.5 flex-shrink-0" :style="{backgroundColor: f.color}"></span>
                <div><div class="font-bold">{{ f.name }}</div><div class="text-xs text-slate-500">{{ f.era }} · {{ f.languages.join('/') }}</div></div>
              </div>
            </div>
          </div>
          <div class="bg-slate-800 rounded-lg p-4 border border-slate-700 text-xs text-slate-400">
            <h3 class="text-sm font-bold text-slate-400 mb-2">Grimm定律</h3>
            <div class="space-y-1">
              <div class="bg-slate-900 rounded p-2"><span class="text-cyan-400">p→f: </span>pater → father</div>
              <div class="bg-slate-900 rounded p-2"><span class="text-green-400">t→θ: </span>tres → three</div>
              <div class="bg-slate-900 rounded p-2"><span class="text-orange-400">k→h: </span>cord → heart</div>
            </div>
          </div>
        </div>
      </div>
      <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
        <h3 class="text-sm font-bold text-slate-400 mb-3">同源词对照表 <span class="text-[11px] font-normal text-slate-500">（点击行可在图谱中定位演化链）</span></h3>
        <div class="flex gap-2 mb-3">
          <input v-model="store.searchQuery" placeholder="搜索词根/含义..." class="flex-1 bg-slate-900 border border-slate-600 rounded px-3 py-1.5 text-sm focus:outline-none focus:border-cyan-500" />
          <select v-model="store.selectedFamily" class="bg-slate-900 border border-slate-600 rounded px-2 text-sm text-slate-300">
            <option value="all">全部语系</option>
            <option v-for="f in LANGUAGE_FAMILIES" :key="f.id" :value="f.id">{{ f.name }}</option>
          </select>
        </div>
        <div class="overflow-x-auto max-h-64 overflow-y-auto">
          <table class="w-full text-xs">
            <thead class="sticky top-0 bg-slate-700">
              <tr>
                <th class="px-2 py-2 text-left text-slate-300">词根</th>
                <th class="px-2 py-2 text-left text-slate-300">含义</th>
                <th class="px-2 py-2 text-left text-cyan-400">英语</th>
                <th class="px-2 py-2 text-left text-blue-400">法语</th>
                <th class="px-2 py-2 text-left text-green-400">德语</th>
                <th class="px-2 py-2 text-left text-orange-400">西班牙语</th>
                <th class="px-2 py-2 text-left text-purple-400">俄语</th>
                <th class="px-2 py-2 text-left text-yellow-400">拉丁语</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="cs in store.filteredCognates" :key="cs.root"
                  class="border-t border-slate-700 cursor-pointer"
                  :class="chain?.root === cs.root ? 'bg-cyan-950/60 ring-1 ring-inset ring-cyan-700' : 'hover:bg-slate-700'"
                  @click="focusRoot(cs.root)">
                <td class="px-2 py-1.5 font-mono text-slate-200 font-bold">{{ cs.root }}</td>
                <td class="px-2 py-1.5 text-slate-400">{{ cs.meaning }}</td>
                <td class="px-2 py-1.5 font-mono text-cyan-300">{{ cs.languages['英语'] || '—' }}</td>
                <td class="px-2 py-1.5 font-mono text-blue-300">{{ cs.languages['法语'] || '—' }}</td>
                <td class="px-2 py-1.5 font-mono text-green-300">{{ cs.languages['德语'] || '—' }}</td>
                <td class="px-2 py-1.5 font-mono text-orange-300">{{ cs.languages['西班牙语'] || '—' }}</td>
                <td class="px-2 py-1.5 font-mono text-purple-300">{{ cs.languages['俄语'] || '—' }}</td>
                <td class="px-2 py-1.5 font-mono text-yellow-300">{{ cs.languages['拉丁语'] || '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import * as d3 from 'd3'
import { useEtymologyStore, LANGUAGE_FAMILIES } from './store/etymology'
import type { ChangeKind, ChainLinkInfo } from './types'

const store = useEtymologyStore()
const svgRef = ref<SVGSVGElement | null>(null)
const COLORS: Record<string, string> = { ie: '#3b82f6', st: '#22c55e', aa: '#f59e0b', ural: '#8b5cf6' }

const chain = computed(() => store.activeChain)
const visibleKinds = computed<ChangeKind[]>(() =>
  chain.value ? (['shift', 'retained', 'replaced', 'loan'] as ChangeKind[]).filter(k => chain.value!.counts[k] > 0) : [])

const LANG_COLORS: Record<string, string> = {
  '英语': '#67e8f9', '法语': '#93c5fd', '德语': '#86efac',
  '西班牙语': '#fdba74', '俄语': '#d8b4fe', '拉丁语': '#fde047',
}

const KIND_META: Record<ChangeKind, { text: string; cls: string; textCls: string }> = {
  shift:    { text: '音变', cls: 'bg-amber-900/50 text-amber-300',    textCls: 'text-amber-300' },
  retained: { text: '保留', cls: 'bg-emerald-900/50 text-emerald-300', textCls: 'text-emerald-300' },
  replaced: { text: '换词', cls: 'bg-rose-900/50 text-rose-300',       textCls: 'text-rose-300' },
  loan:     { text: '借词', cls: 'bg-violet-900/50 text-violet-300',   textCls: 'text-violet-300' },
}

const LINK_COLORS: Record<ChangeKind, string> = {
  shift: '#f59e0b', retained: '#34d399', replaced: '#fb7185', loan: '#c084fc',
}

function selectChainNode(id: string) {
  const n = store.graph.nodes.find(x => x.id === id)
  if (n) store.selectNode(n)
}

function focusRoot(root: string) {
  const n = store.graph.nodes.find(x => x.word === root && x.language === 'Proto-IE')
  if (n) store.selectNode(n)
}

function drawGraph() {
  if (!svgRef.value) return
  const svg = d3.select(svgRef.value)
  svg.selectAll('*').remove()
  const W = svgRef.value.getBoundingClientRect().width || 700, H = 460
  const nodes = store.graph.nodes.map((n: any) => ({ ...n }))
  const links = store.graph.links.map((l: any) => ({ ...l }))
  const sim = d3.forceSimulation(nodes as any)
    .force('link', d3.forceLink(links as any).id((d: any) => d.id).distance(55))
    .force('charge', d3.forceManyBody().strength(-100))
    .force('center', d3.forceCenter(W / 2, H / 2))
    .force('collision', d3.forceCollide(22))
  const g = svg.append('g')
  svg.call(d3.zoom<SVGSVGElement, unknown>().scaleExtent([0.2, 3]).on('zoom', (e) => g.attr('transform', e.transform)) as any)
  // 点击空白处取消选中
  svg.on('click', (event: MouseEvent) => {
    if (event.target === svgRef.value) store.selectNode(null)
  })

  const link = g.append('g').selectAll('line').data(links).join('line')
    .attr('stroke', '#475569').attr('stroke-width', 1).attr('opacity', 0.5)
  const node = g.append('g').selectAll('g').data(nodes).join('g')
    .call(d3.drag<any, any>()
      .on('start', (e, d: any) => { if (!e.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y })
      .on('drag', (e, d: any) => { d.fx = e.x; d.fy = e.y })
      .on('end', (e, d: any) => { if (!e.active) sim.alphaTarget(0); d.fx = null; d.fy = null }))
    .on('click', (e: MouseEvent, d: any) => { e.stopPropagation(); store.selectNode(d) })
  const circle = node.append('circle')
    .attr('r', (d: any) => d.language === 'Proto-IE' ? 12 : 7)
    .attr('fill', (d: any) => COLORS[d.family] || '#64748b')
    .attr('stroke', '#1e293b').attr('stroke-width', 1.5)
    .style('cursor', 'pointer')
  node.append('text').attr('dy', -14).attr('text-anchor', 'middle').attr('font-size', 9).attr('fill', '#e2e8f0')
    .text((d: any) => d.word.length > 8 ? d.word.slice(0, 8) + '…' : d.word)
  node.append('title').text((d: any) => `${d.word} (${d.language}): ${d.meaning}`)
  sim.on('tick', () => {
    link.attr('x1', (d: any) => d.source.x).attr('y1', (d: any) => d.source.y)
      .attr('x2', (d: any) => d.target.x).attr('y2', (d: any) => d.target.y)
    node.attr('transform', (d: any) => `translate(${d.x},${d.y})`)
  })

  // 选中演化链：链上节点/边高亮，其余淡化
  function applyHighlight() {
    const ids = store.chainNodeIds
    const has = ids.size > 0
    const selId = store.selectedNode?.id
    const rootId = store.selectedRootId
    const kindByTarget = new Map<string, ChangeKind>()
    store.activeChain?.links.forEach((l: ChainLinkInfo) => kindByTarget.set(l.id, l.kind))
    const targetId = (d: any) => typeof d.target === 'object' ? d.target.id : d.target

    link
      .attr('stroke', (d: any) => {
        if (!has) return '#475569'
        const t = targetId(d)
        return ids.has(t) ? LINK_COLORS[kindByTarget.get(t) ?? 'shift'] : '#475569'
      })
      .attr('stroke-width', (d: any) => (has && ids.has(targetId(d))) ? 3 : 1)
      .attr('stroke-dasharray', (d: any) => {
        if (!has) return null
        const k = kindByTarget.get(targetId(d))
        return k === 'replaced' ? '5,3' : k === 'loan' ? '2,3' : null
      })
      .attr('opacity', (d: any) => (has ? (ids.has(targetId(d)) ? 0.95 : 0.06) : 0.5))

    node.attr('opacity', (d: any) => (has ? (ids.has(d.id) ? 1 : 0.12) : 1))
    node.filter((d: any) => has && ids.has(d.id)).raise()

    circle
      .attr('r', (d: any) => {
        const base = d.language === 'Proto-IE' ? 12 : 7
        return base + (d.id === selId ? 3 : 0)
      })
      .attr('stroke', (d: any) => {
        if (d.id === selId) return '#f8fafc'
        if (has && d.id === rootId) return '#22d3ee'
        if (has && ids.has(d.id)) return '#cbd5e1'
        return '#1e293b'
      })
      .attr('stroke-width', (d: any) => {
        if (d.id === selId) return 3
        if (has && (d.id === rootId || ids.has(d.id))) return 2
        return 1.5
      })
  }

  watch(() => store.selectedNode, applyHighlight)
}

onMounted(() => { setTimeout(drawGraph, 100) })
</script>
