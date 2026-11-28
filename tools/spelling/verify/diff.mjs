// token diff of old -> new; blocks of differing tokens with char ranges
export const tokens = s => [...s.matchAll(/[\p{L}\p{N}][\p{L}\p{N}'’-]*[\p{L}\p{N}]|[\p{L}\p{N}]/gu)].map(m => ({t: m[0], s: m.index, e: m.index + m[0].length}))
export function blocks(a, b) {
  const A = tokens(a), B = tokens(b), n = A.length, m = B.length
  const L = Array.from({length: n + 1}, () => new Int32Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i].t === B[j].t ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  const out = []; let i = 0, j = 0, cur = null
  const flush = () => { if (cur) { out.push(cur); cur = null } }
  while (i < n || j < m) {
    if (i < n && j < m && A[i].t === B[j].t) { flush(); i++; j++; continue }
    cur ??= {a: [], b: []}
    if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) cur.b.push(B[j++]); else cur.a.push(A[i++])
  }
  flush()
  return out.map(k => ({
    wrong: k.a.length ? a.slice(k.a[0].s, k.a.at(-1).e) : '', right: k.b.length ? b.slice(k.b[0].s, k.b.at(-1).e) : '',
    as: k.a[0]?.s, ae: k.a.at(-1)?.e, bs: k.b[0]?.s, be: k.b.at(-1)?.e, na: k.a.length, nb: k.b.length, A: k.a, B: k.b,
  }))
}
