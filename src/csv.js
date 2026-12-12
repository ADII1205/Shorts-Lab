export function parseCSV(input, delimiter = ',') {
  const rows = []; let row = [], value = '', mode = 0;
  const s = input.replace(/^\uFEFF/, '');
  const field = () => { row.push(value); value = ''; mode = 0; };
  const line = () => { field(); if (row.some(v => v.trim())) rows.push(row); row = []; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (mode === 1) {
      if (c !== '"') value += c;
      else if (s[i + 1] === '"') { value += '"'; i++; }
      else mode = 2;
    } else if (c === delimiter) field();
    else if (c === '\r' || c === '\n') { if (c === '\r' && s[i + 1] === '\n') i++; line(); }
    else if (c === '"' && !value && mode === 0) mode = 1;
    else if (mode === 2 || c === '"') throw new Error('Malformed CSV quoting. Export the original file again.');
    else value += c;
  }
  if (mode === 1) throw new Error('The CSV ends inside a quoted field.');
  if (value || row.length || mode) line();
  return rows;
}
const aliases = {
  title: ['video title', 'title', 'content title'], id: ['content', 'video', 'video id'],
  views: ['views'], subs: ['subscribers', 'net subscribers', 'subscribers gained'],
  seconds: ['duration', 'duration (seconds)', 'video duration', 'length'],
  topic: ['topic', 'category'], hook: ['hook', 'hook type']
};
function indexOf(headers, choices) { return choices.map(k => headers.indexOf(k)).find(i => i >= 0) ?? -1; }
function integer(value, allowNegative = false) {
  const s = value.trim();
  if (!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(s)) return null;
  const n = Number(s.replaceAll(',', ''));
  return Number.isSafeInteger(n) && (allowNegative || n >= 0) ? n : null;
}
function duration(v) {
  if (/^\d+(?::[0-5]\d){1,2}$/.test(v.trim())) {
    const s = v.split(':').reduce((sum, p) => sum * 60 + Number(p), 0);
    return Number.isSafeInteger(s) ? s : null;
  }
  return integer(v);
}
export function importCSV(text) {
  if (typeof text !== 'string') throw new TypeError('CSV input must be text.');
  if (text.length > 10_000_000 || new TextEncoder().encode(text).byteLength > 10_000_000) throw new Error('CSV exceeds the 10 MB limit.');
  let rows, col, headers;
  for (const delim of [',', ';', '\t']) {
    try { rows = parseCSV(text, delim); } catch (e) { if (delim === ',') rows = null; continue; }
    headers = (rows[0] ?? []).map(v => v.trim().toLowerCase());
    col = Object.fromEntries(Object.entries(aliases).map(([key, names]) => [key, indexOf(headers, names)]));
    if (col.views >= 0 && (col.title >= 0 || col.id >= 0)) break;
  }
  if (!rows || col.views < 0 || (col.title < 0 && col.id < 0)) throw new Error('Use a video-level CSV with Views and Video title or Content. Date-only exports are not supported.');
  for (const index of Object.values(col)) {
    if (index >= 0 && headers.lastIndexOf(headers[index]) !== index) {
      throw new Error('Duplicate column: ' + headers[index] + '. Keep a single copy before importing.');
    }
  }
  if (rows.length > 15001) throw new Error('Use a report with no more than 15,000 video rows.');
  const videos = [], skipped = [], seen = new Set();
  for (const [i, row] of rows.slice(1).entries()) {
    const get = k => row[col[k]]?.trim() ?? '';
    const id = get('id'), title = get('title') || id, views = integer(get('views'));
    if (title && (!id || /^total$/i.test(id)) && (!title || /^total$/i.test(title))) continue;
    if (row.length !== headers.length || !title || views === null || (id && seen.has(id))) { skipped.push(i + 2); continue; }
    const subs = integer(get('subs'), true);
    if (id) seen.add(id);
    videos.push({ id: id || `row-${i+2}`, title, views, subs, seconds: duration(get('seconds')), topic: get('topic'), hook: get('hook') });
  }
  if (!videos.length) throw new Error('No usable video rows were found.');
  return { videos, skipped, isNet: headers[col.subs] !== 'subscribers gained', hasSubscribers: col.subs >= 0 };
}
