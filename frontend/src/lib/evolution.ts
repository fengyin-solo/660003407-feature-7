import type {
  WordNode, WordLink, ChainSummary, ChainLinkInfo, ChainChange, ChangeKind,
} from '../types'

/* ---------- 语族分支 ---------- */
const GERMANIC = ['英语', '德语']
const ROMANCE = ['法语', '西班牙语']
const SLAVIC = '俄语'
const LATIN = '拉丁语'
const LANG_ORDER = [LATIN, '英语', '德语', '法语', '西班牙语', SLAVIC]

// mock 数据中这几条链的俄语词实际来自另一个 PIE 词根
const CYR_REPLACED_ROOTS = new Set(['*pṓds', '*pṓtr', '*h₂épo'])

function branchOf(lang: string): string {
  if (GERMANIC.includes(lang)) return '日耳曼语族'
  if (ROMANCE.includes(lang)) return '罗曼语族'
  if (lang === SLAVIC) return '斯拉夫语族'
  return '古典语言'
}

/* ---------- 节点 id → 词根 id ---------- */
export function rootIdOf(id: string): string {
  return id.startsWith('root_') ? id : 'root_' + id.slice(0, id.indexOf('_'))
}

/* ---------- 词形归一化 ---------- */
export function normalizeRoot(raw: string): string {
  let s = raw.replace(/^\*/, '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  const reps: [RegExp, string][] = [
    [/kʷ/g, 'kw'], [/gʷʰ/g, 'gw'], [/gʷ/g, 'gw'],
    [/dʰ/g, 'd'], [/bʰ/g, 'b'], [/gʰ/g, 'g'], [/kʰ/g, 'k'],
    [/h[₁₂₃]?/g, ''],
    [/θ/g, 'th'],
  ]
  for (const [re, to] of reps) s = s.replace(re, to)
  return s.toLowerCase().replace(/[^a-z]/g, '')
}

function normWord(raw: string): string {
  return raw.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/ñ/g, 'n').replace(/[^a-z]/g, '')
}

const isCyrillic = (w: string) => /[Ѐ-ӿ]/.test(w)

function lev(a: string, b: string): number {
  const m = a.length, n = b.length
  const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)] as number[])
  for (let j = 0; j <= n; j++) dp[0][j] = j
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return dp[m][n]
}

/* ---------- 单条判定结果 ---------- */
interface Hit {
  kind: ChangeKind
  label: string
  change?: Omit<ChainChange, 'examples'>
}

function hit(kind: ChangeKind, label: string, key: string, rule: string,
  from: string, to: string, scope: string): Hit {
  return { kind, label, change: { key, rule, from, to, scope, kind } }
}
/* 通用兜底：按编辑距离区分保留 / 常规音变 / 换词 */
function generic(base: string, w: string): Hit {
  const r = lev(base, w) / Math.max(base.length, w.length)
  if (r <= 0.34) return { kind: 'retained', label: '词形基本保留' }
  if (r <= 0.78) {
    const label = base[0] !== w[0] ? `词首 ${base[0]}→${w[0]}` : '元音/词尾音变'
    return hit('shift', label, 'sound_adjust', '常规语音调整（元音更替 / 词尾演化）', '—', '—', '各分支')
  }
  return hit('replaced', '换用其他词源', 'replaced', '词形替换：换用其他词源', '—', '—', '多分支')
}

/** 拉丁语作为古典佐证，词形差距大时不归为“换词” */
function classifyLatin(rn: string, raw: string): Hit {
  const h = generic(rn, normWord(raw))
  if (h.kind !== 'replaced') return h
  return hit('shift', '词形演变', 'sound_adjust', '常规语音调整（元音更替 / 词尾演化）', '—', '—', '古典语言')
}

/* 日耳曼语族：格林定律 + 高地德语推移 */
function classifyGermanic(lang: string, rn: string, raw: string, w: string, latinN: string): Hit {
  // 文化借词：与拉丁语同形或高度重合，且未触发本族语音变
  if (latinN && (w === latinN
    || (w.length >= 3 && latinN.startsWith(w))
    || (lev(w, latinN) / Math.max(w.length, latinN.length) <= 0.45
        && (() => { let k = 0; while (k < w.length && w[k] === latinN[k]) k++; return k >= 3 })()))) {
    return hit('loan', '借自拉丁语/罗曼语', 'loan', '文化借词（拉丁 / 罗曼途径）', '拉丁词', w, '日耳曼语族')
  }
  if (lang === '德语' && /(ss|ß)/.test(raw) && /[td]/.test(rn))
    return hit('shift', 't/d→ss/ß', 'hg_shift', '高地德语第二辅音推移：t→ss/ß', '*t', 'ss/ß', '日耳曼·高地德语')
  if (rn.includes('sk') && /^(sh|sch)/.test(w))
    return hit('shift', 'sk→ʃ', 'grimm_sk', '格林定律：sk→ʃ', '*sk', 'ʃ', '日耳曼语族')
  if (rn.includes('kw') && /(gh|ch)/.test(w))
    return hit('shift', 'kʷ→x', 'grimm_kw', '格林定律：kʷ→x/h', '*kʷ', 'x/h', '日耳曼语族')
  if (rn.includes('kw') && /g/.test(w))
    return hit('shift', 'kʷ→g（圆唇化）', 'grimm_kwg', '圆唇软腭音音变：kʷ→g（如 *okʷ-→Auge，词首增生元音）', '*kʷ', 'g', '日耳曼语族')
  if (rn.includes('kw') && !/[kqcghx]/.test(w) && /^[aeiou]/.test(w))
    return hit('shift', 'kʷ 失落、元音化', 'grimm_kw_loss', '格林定律：kʷ 擦化后失落', '*kʷ', '∅', '日耳曼语族')

  const initials: [string, RegExp, string, string, string, string][] = [
    ['p', /^(f|v)/, 'grimm_p', '格林定律：p→f', '*p', 'f'],
    ['t', /^th/, 'grimm_t', '格林定律：t→θ', '*t', 'θ'],
    ['k', /^h/, 'grimm_k', '格林定律：k→h', '*k', 'h'],
    ['g', /^(k|q)/, 'grimm_g', '格林定律：浊软腭音 ǵ/gʷ→k', '*ǵ/gʷ', 'k'],
    ['d', /^t/, 'grimm_d', '格林定律：dʰ→t', '*dʰ', 't'],
    ['b', /^p/, 'grimm_b', '格林定律：bʰ→p', '*bʰ', 'p'],
  ]
  for (const [from, re, key, rule, root, to] of initials)
    if (rn.startsWith(from) && re.test(w))
      return hit('shift', `${from}→${to}`, key, rule, root, to, '日耳曼语族')

  if (rn.includes('t') && w.includes('th'))
    return hit('shift', 't→θ（词中）', 'grimm_t_med', '格林定律：词中 t→θ', '*t', 'θ', '日耳曼语族')
  if (rn.includes('d') && !rn.includes('t') && w.includes('t'))
    return hit('shift', 'd→t（词中）', 'grimm_d_med', '格林定律：词中 d→t', '*d', 't', '日耳曼语族')
  if (!rn.includes('kw') && rn.includes('k') && /(gh|ch)/.test(w))
    return hit('shift', 'k→x（词中）', 'grimm_k_med', '格林定律：词中 k→x/h', '*k', 'x/h', '日耳曼语族')

  return generic(rn, w)
}

/* 罗曼语族：以拉丁语为直接祖形比较 */
function classifyRomance(lang: string, raw: string, L: string): Hit {
  const w = normWord(raw)
  const isFr = lang === '法语'
  if (!isFr && /(ct|pt|kt)/.test(L) && w.includes('ch'))
    return hit('shift', 'ct→ch', 'rom_ct', '罗曼语化：拉丁语 ct→ch', 'ct', 'ch', '罗曼语族·西')
  if (!isFr && L.includes('x') && /z/.test(w))
    return hit('shift', 'x→z', 'rom_x', '罗曼语化：拉丁语 x→z', 'x', 'z', '罗曼语族·西')
  if (!isFr && L.includes('x') && /[cj]/.test(w))
    return hit('shift', 'x→c（腭化）', 'rom_x', '罗曼语化：拉丁语 x→c/j', 'x', 'c', '罗曼语族·西')
  if (!isFr && /^gn/.test(L) && w.startsWith('c'))
    return hit('shift', 'gn→c', 'rom_gn', '罗曼语化：词首 gn→c', 'gn', 'c', '罗曼语族·西')
  if (!isFr && /c[aeiou]/.test(L) && w.includes('j'))
    return hit('shift', 'c→j（腭化）', 'rom_cj', '罗曼语化：c→j（腭化）', 'c', 'j', '罗曼语族·西')
  if (/qu/.test(L) && w.includes('g'))
    return hit('shift', 'qu→g', 'rom_qug', '罗曼语化：拉丁语 qu→g', 'qu', 'g', '罗曼语族·西')
  if (!isFr && /[aeiou]t[aeiou]/.test(L) && w.includes('d'))
    return hit('shift', 't→d（浊化）', 'rom_td', '罗曼语化：元音间 t→d', 't', 'd', '罗曼语族·西')

  if (isFr && /(ct|x)/.test(L) && /it/.test(w))
    return hit('shift', 'ct/x→it', 'rom_ctit', '罗曼语化：ct/x 裂化为 -it', 'ct', 'it', '罗曼语族·法')
  if (isFr && /[aeiou]t[aeiou]/.test(L) && !w.includes('t'))
    return hit('shift', '元音间 t 脱落', 'rom_tloss', '罗曼语化：元音间 t 脱落', 't', '∅', '罗曼语族·法')
  if (isFr && L.includes('c') && !w.includes('c') && lev(L, w) / Math.max(L.length, w.length) <= 0.6)
    return hit('shift', 'c 失落/元音化', 'rom_closs', '罗曼语化：拉丁语 c 软化脱落', 'c', '∅', '罗曼语族·法')
  if (isFr && /qu/.test(L) && !/[qc]/.test(w) && w.length <= 4)
    return hit('shift', '重度缩减', 'rom_heavy', '罗曼语化：多音节重度缩减（如 aqua→eau）', 'aqua', 'eau', '罗曼语族·法')

  // 与拉丁语同形：直接保留
  if (w === L)
    return { kind: 'retained', label: '与拉丁语同形保留' }

  // 派生后缀扩展：共享前三个字母且明显加长（sol→soleil）
  if (L.length >= 3 && w.startsWith(L.slice(0, 3)) && w.length >= L.length + 3)
    return hit('shift', '加派生后缀', 'rom_suffix', '罗曼语化：加指小/派生后缀', L, `${w}`, '罗曼语族')

  // 常规音变：与拉丁语仅差一个字母长度且形似（pes→pied/pie）
  if (Math.abs(w.length - L.length) <= 1 && lev(L, w) / Math.max(L.length, w.length) <= 0.85)
    return hit('shift', '常规音变', 'sound_adjust', '常规语音调整（元音裂化 / 词尾重组）', '—', '—', branchOf(lang))

  return generic(L, w)
}

/* 斯拉夫语族（俄语，西里尔字母，按首辅音规则对应） */
function classifySlavic(rn: string, rootRaw: string, raw: string): Hit {
  if (CYR_REPLACED_ROOTS.has(rootRaw))
    return hit('replaced', '换用其他词根', 'rus_replace', '斯拉夫语换用词根（另创新词）', 'PIE 词根', '新词', '斯拉夫语族')
  if (/^[gɡ]/.test(rn) && /^[жз]/.test(raw))
    return hit('shift', 'gʷ/ǵ→ž,з', 'satem', 'Satem 腭化：浊软腭音→ž/з', '*gʷ/ǵ', 'ž/з', '斯拉夫语族')
  // 西里尔体系中的拉丁转写词，与词根仍同源（如 oko）
  if (/^[a-z]+$/.test(raw) && lev(rn, raw) / Math.max(rn.length, raw.length) <= 0.6)
    return { kind: 'retained', label: '词形基本保留（教会斯拉夫转写）' }
  const initMap: [string, string][] = [
    ['m', 'м'], ['d', 'д'], ['n', 'н'], ['l', 'л'],
    ['s', 'с'], ['e', 'е'], ['o', 'о'], ['w', 'в'],
  ]
  for (const [from, to] of initMap) {
    if (rn.startsWith(from) && raw.startsWith(to)) {
      const note = raw.length > rn.length + 1 ? '，词尾扩展' : raw.length < rn.length - 1 ? '，尾音简化' : ''
      return hit('shift', `${from}→${to}${note}`, 'slav_regular', '斯拉夫语规则语音对应（首辅音）', from, to, '斯拉夫语族')
    }
  }
  return hit('replaced', '词形不对应', 'rus_replace', '斯拉夫语换用词根（另创新词）', 'PIE 词根', '新词', '斯拉夫语族')
}

/* ---------- 汇总整条演化链 ---------- */
export function summarizeChain(nodes: WordNode[], links: WordLink[], rootId: string): ChainSummary {
  const root = nodes.find(n => n.id === rootId)!
  const srcOf = (l: WordLink) => (typeof l.source === 'string' ? l.source : (l.source as WordNode).id)
  const tgtOf = (l: WordLink) => (typeof l.target === 'string' ? l.target : (l.target as WordNode).id)

  const out = links.filter(l => srcOf(l) === rootId)
    .map(l => nodes.find(n => n.id === tgtOf(l))!).filter(Boolean)
  const byLang = new Map(out.map(n => [n.language, n]))
  const latinN = byLang.get(LATIN) ? normWord(byLang.get(LATIN)!.word) : ''
  const rn = normalizeRoot(root.word)

  const changeMap = new Map<string, ChainChange>()
  const record = (h: Hit, lang: string, word: string) => {
    if (!h.change) return
    let c = changeMap.get(h.change.key)
    if (!c) { c = { ...h.change, examples: [] }; changeMap.set(h.change.key, c) }
    if (!c.examples.some(e => e.language === lang)) c.examples.push({ language: lang, word })
  }

  const infos: ChainLinkInfo[] = []
  for (const lang of LANG_ORDER) {
    const node = byLang.get(lang)
    if (!node) continue
    const raw = node.word
    let h: Hit
    if (isCyrillic(raw)) {
      h = classifySlavic(rn, root.word, raw)
    } else if (lang === LATIN) {
      h = rn.startsWith('w') && normWord(raw).startsWith('u')
        ? hit('shift', '半元音 w→u', 'w_to_u', '半元音元音化：w→u（如 *wódr̥→unda）', 'w', 'u', '古典语言')
        : classifyLatin(rn, raw)
    } else if (GERMANIC.includes(lang)) {
      h = classifyGermanic(lang, rn, raw, normWord(raw), latinN)
    } else {
      h = classifyRomance(lang, raw, latinN || rn)
    }
    record(h, lang, raw)
    infos.push({ id: node.id, language: lang, word: raw, branch: branchOf(lang), kind: h.kind, label: h.label })
  }

  const counts: Record<ChangeKind, number> = { shift: 0, retained: 0, replaced: 0, loan: 0 }
  infos.forEach(i => counts[i.kind]++)

  const PRIORITY: Record<string, number> = {
    grimm: 0, hg: 1, satem: 2, rom: 3, w_to: 4,
    sound_adjust: 5, slav_regular: 5, loan: 6, replaced: 7, rus_replace: 7,
  }
  const prioOf = (key: string) => {
    const pre = key.replace(/_.*$/, '')
    return PRIORITY[key] ?? PRIORITY[pre] ?? 8
  }
  const changes = [...changeMap.values()].sort((a, b) => prioOf(a.key) - prioOf(b.key))

  return {
    rootId,
    root: root.word,
    meaning: root.meaning,
    era: root.era,
    latinWord: byLang.get(LATIN)?.word,
    links: infos,
    changes,
    counts,
  }
}
