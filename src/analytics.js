export function rate(subs, views) { return views > 0 && subs != null ? subs * 1000 / views : null; }
export function summarize(videos) {
  const views = videos.reduce((a, v) => a + v.views, 0);
  const measured = videos.filter(v => v.subs !== null);
  const coveredViews = measured.reduce((a, v) => a + v.views, 0);
  const subs = measured.length ? measured.reduce((a, v) => a + v.subs, 0) : null;
  return { count: videos.length, measured: measured.length, views, subs, coveredViews, rate: rate(subs, coveredViews) };
}
export function segment(videos, dimension) {
  const groups = new Map();
  for (const v of videos) {
    const label = dimension === 'seconds'
      ? v.seconds === null ? 'Unknown length' : v.seconds <= 20 ? '0–20 seconds' : v.seconds <= 40 ? '21–40 seconds' : v.seconds <= 60 ? '41–60 seconds' : '61+ seconds'
      : v[dimension] || 'Untagged';
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(v);
  }
  return [...groups].map(([label, group]) => ({label, ...summarize(group)})).sort((a,b) => (b.rate ?? -Infinity) - (a.rate ?? -Infinity) || b.views - a.views);
}
export function csvEscape(value) {
  let str = String(value ?? '');
  if (typeof value === 'string' && /^\s*[=+\-@\t\r]/.test(str)) str = "'" + str;
  return '"' + str.replaceAll('"', '""') + '"';
}

export function reportCSV(videos, {hasSubscribers, isNet}) {
  const columns = ['Video title', 'Views'];
  if (hasSubscribers) columns.push(isNet ? 'Net subscribers' : 'Subscribers gained', 'Subscribers per 1000 views');
  columns.push('Duration (seconds)', 'Topic', 'Hook');
  const rows = videos.map(v => {
    const row = [v.title, v.views];
    if (hasSubscribers) {
      const conversion = rate(v.subs, v.views);
      row.push(v.subs, conversion == null ? null : Number(conversion.toFixed(4)));
    }
    return [...row, v.seconds, v.topic, v.hook];
  });
  return [columns, ...rows].map(row => row.map(csvEscape).join(',')).join('\r\n');
}

export function viewTicks(maxViews) {
  if (!Number.isSafeInteger(maxViews) || maxViews < 1) return [];
  if (maxViews < 10) return [...new Set([1, maxViews])].filter(n=>n>0);
  const step = Math.max(1, Math.ceil(Math.log10(maxViews)/6));
  const ticks = [];
  for (let value=10; value<=maxViews; value*=10**step) ticks.push(value);
  return ticks;
}
