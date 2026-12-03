/* ============================================================
   AlbumSearch · 相册搜索匹配核心
   纯函数、无 DOM 依赖，可直接复制到其他项目使用。
   输入 albums: [{ key, name, cat, implicit?, count?, files?:[{name}] }]
   ============================================================ */
const AlbumSearch = (() => {
  const CN_DIGIT = { 零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };

  function cnNum(m) {
    if (m === '十') return 10;
    if (m.indexOf('十') > -1) {
      const parts = m.split('十');
      const hi = parts[0] ? CN_DIGIT[parts[0]] : 1;
      const lo = parts[1] ? CN_DIGIT[parts[1]] : 0;
      if (hi == null || lo == null) return null;
      return hi * 10 + lo;
    }
    return CN_DIGIT[m];
  }
  function sortKey(s) {
    return String(s).replace(/[零一二三四五六七八九十]+/g, (m) => {
      const v = cnNum(m);
      return v == null ? m : String(v).padStart(3, '0');
    });
  }
  const natural = (a, b) => sortKey(a).localeCompare(sortKey(b), 'zh-Hans-CN', { numeric: true, sensitivity: 'base' });

  const normalize = (v) => String(v == null ? '' : v)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

  function labelOf(album) {
    const cat = album.cat || '';
    if (!cat) return album.name || '';
    if (album.implicit) return cat;
    return cat + ' / ' + (album.name || '');
  }

  function fieldScore(field, token, w) {
    if (!field) return 0;
    if (field === token) return w.exact;
    if (field.startsWith(token)) return w.prefix;
    if (field.indexOf(token) > -1) return w.include;
    return 0;
  }

  function scoreAlbum(album, tokens, full) {
    const name = normalize(album.name);
    const label = normalize(labelOf(album));
    const cat = normalize(album.cat);
    const key = normalize(album.key);
    const files = normalize((album.files || []).map((f) => f.name).join(' '));
    let total = 0;
    for (const t of tokens) {
      const s = Math.max(
        fieldScore(name, t, { exact: 100, prefix: 84, include: 68 }),
        fieldScore(label, t, { exact: 96, prefix: 80, include: 64 }),
        fieldScore(cat, t, { exact: 56, prefix: 46, include: 36 }),
        fieldScore(key, t, { exact: 30, prefix: 24, include: 18 }),
        fieldScore(files, t, { exact: 26, prefix: 20, include: 14 })
      );
      if (!s) return 0;
      total += s;
    }
    if (full) {
      if (label === full || name === full || key === full) total += 36;
      else if (label.startsWith(full)) total += 12;
    }
    return total;
  }

  function search(albums, query, limit) {
    const q = normalize(query);
    if (!q) return [];
    const tokens = q.split(' ').filter(Boolean).slice(0, 6);
    const hits = [];
    for (const a of albums) {
      const s = scoreAlbum(a, tokens, q);
      if (s > 0) hits.push({ album: a, score: s });
    }
    hits.sort((x, y) => y.score - x.score
      || (y.album.count || 0) - (x.album.count || 0)
      || natural(labelOf(x.album), labelOf(y.album)));
    return limit > 0 ? hits.slice(0, limit) : hits;
  }

  return { normalize, label: labelOf, search, score: scoreAlbum };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = AlbumSearch;
