import { importCSV } from './csv.js';
import { rate, summarize, segment, csvEscape } from './analytics.js';
import { demo } from './demo.js';
const $ = id => document.getElementById(id);
const fmt = n => n == null ? '—' : new Intl.NumberFormat('en', { maximumFractionDigits: 2 }).format(n);
const el = (tag, text, css) => {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (css) e.className = css;
  return e;
};
let data, page = 0, shown = [], revision = 0;
const pageSize = 10;
function activeVideos() {
  const query = $('query').value.trim().toLowerCase(), threshold = Number($('threshold').value);
  const key = v => $('sort').value === 'rate' ? rate(v.subs,v.views) : v[$('sort').value];
  return data.videos.filter(v => v.views >= threshold && v.title.toLowerCase().includes(query))
    .sort((a,b) => (key(b) ?? -Infinity) - (key(a) ?? -Infinity) || b.views - a.views);
}
function draw(videos) {
  const svg = $('scatter');
  svg.replaceChildren();
  const valid = videos.filter(v => v.subs != null && v.views > 0), marks = valid.slice(0, 1500);
  if (!valid.length) { $('chart-note').textContent = 'No videos with both positive views and a subscriber metric.'; return; }
  const yValues = valid.map(v => rate(v.subs,v.views));
  const low = Math.min(0,...yValues), high = Math.max(0.01,...yValues);
  const maxX = Math.max(1,...valid.map(v => Math.log10(v.views + 1)));
  const drawSVG = (tag, attrs, title) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg',tag);
    Object.entries(attrs).forEach(([k,v]) => node.setAttribute(k,String(v)));
    if (title) node.textContent = title;
    svg.append(node);
    return node;
  };
  const py = n => 190 - (n-low)/(high-low)*165;
  for (const y of [low, low+(high-low)/2, high]) {
    drawSVG('line',{x1:49,x2:422,y1:py(y),y2:py(y),stroke:'#d2d9ca'});
    drawSVG('text',{x:5,y:py(y)+4,fill:'#546861','font-size':10},fmt(y));
  }
  const px = views => 53 + Math.log10(views+1)/maxX*360;
  for(let i=1;i<=maxX;i++){
    const value=10**i;
    const x=px(value-1);
    drawSVG('line',{x1:x,x2:x,y1:25,y2:195,stroke:'#e0e5d7'});
    drawSVG('text',{x,y:210,fill:'#546861','font-size':10,'text-anchor':'middle'},fmt(value));
  }
  for(const v of marks){
    const mark = drawSVG('circle',{cx:px(v.views),cy:py(rate(v.subs,v.views)),r:5,fill:v.subs < 0 ? '#9d4c31':'#247961',opacity:.69});
    const title = document.createElementNS('http://www.w3.org/2000/svg','title');
    title.textContent = `${v.title}: ${fmt(v.views)} views, ${fmt(rate(v.subs,v.views))} subscribers per 1,000 views`;
    mark.append(title);
  }
  $('chart-note').textContent = `${fmt(marks.length)} of ${fmt(videos.length)} filtered videos shown. Hover for details; the table lists exact values.`;
}
function render() {
  shown = activeVideos();
  const s = summarize(shown), name = data.isNet ? 'Net subscribers' : 'Subscribers gained';
  const tiles = [
    ['Videos', s.count, `of ${fmt(data.videos.length)} in report`],
    ['Total views', s.views, 'sum of filtered video rows'],
    [name, s.subs, `${fmt(s.measured)} videos measured`],
    ['Subscribers / 1K', s.rate, `${fmt(s.coveredViews)} covered views`]
  ];
  $('metrics').replaceChildren(...tiles.map(([label,value,note]) => {
    const card = el('div',null,'metric'); card.append(el('span',label,'eyebrow'),el('strong',fmt(value)),el('span',note)); return card;
  }));
  const allGroups = segment(shown,$('dimension').value), groups = allGroups.slice(0,12);
  const max = Math.max(1,...groups.map(g => Math.abs(g.rate ?? 0)));
  $('groups').replaceChildren(...(groups.length ? groups.map(g => {
    const item = el('div',null,'group'), line = el('div'), track = el('div',null,'track'), bar = el('b');
    line.append(el('strong',g.label),el('strong',fmt(g.rate)));
    bar.style.width = `${Math.abs(g.rate ?? 0)/max*100}%`;
    if (g.rate < 0) bar.classList.add('negative');
    track.append(bar);
    item.append(line,el('small',`${fmt(g.count)} videos · ${fmt(g.coveredViews)} covered views${g.coveredViews < 500 || g.measured < 3 ? ' · Small sample' : ''}`),track);
    return item;
  }) : [el('p','No groups match the current filters.','detail')]));
  if (groups.length < allGroups.length) $('groups').append(el('p',`Top ${groups.length} of ${allGroups.length} groups shown.`,'detail'));
  draw(shown);
  const pages = Math.max(1,Math.ceil(shown.length/pageSize));
  page = Math.min(page,pages-1);
  $('videos').replaceChildren(...shown.slice(page*pageSize,(page+1)*pageSize).map(v => {
    const row = el('tr'); row.append(...[v.title,v.hook || 'Untagged',fmt(v.views),fmt(v.subs),fmt(rate(v.subs,v.views))].map(x => el('td',x))); return row;
  }));
  $('row-note').textContent = shown.length ? `${fmt(shown.length)} matching videos · ${name}` : 'No videos match these filters.';
  $('page').textContent = `Page ${fmt(page+1)} of ${fmt(pages)}`;
  $('previous').disabled = page === 0;
  $('next').disabled = page >= pages-1;
  $('export').disabled = !shown.length;
}
function setReport(raw,label) {
  data = importCSV(raw); page=0; $('query').value=''; $('threshold').value='0';
  const skipped = data.skipped.length ? ` · ${fmt(data.skipped.length)} malformed or duplicate records skipped (first: ${data.skipped.slice(0,5).join(', ')})` : '';
  const missing = data.hasSubscribers ? '' : ' · Subscribers column missing';
  $('status').textContent = `${label} · ${fmt(data.videos.length)} videos${skipped}${missing}`;
  render();
}
$('file').addEventListener('change', async e => {
  const file = e.target.files[0], token = ++revision;
  if (!file) return;
  try {
    if(file.size > 10_000_000) throw new Error('CSV exceeds the 10 MB limit.');
    const raw = await file.text();
    if(token === revision) setReport(raw,file.name);
  } catch(error) { if(token === revision) $('status').textContent = `Import failed: ${error.message} Previous report retained.`; }
  finally { if(token === revision) e.target.value = ''; }
});
$('demo').addEventListener('click', () => { revision++; $('file').value=''; setReport(demo,'Synthetic demo'); });
for (const id of ['query','threshold','sort','dimension']) $(id).addEventListener(id === 'query' ? 'input' : 'change', () => { page=0; render(); });
$('previous').addEventListener('click',()=>{page--;render();});
$('next').addEventListener('click',()=>{page++;render();});
$('export').addEventListener('click',()=>{
  const lines = [['Video title','Views',data.isNet ? 'Net subscribers' : 'Subscribers gained','Subscribers per 1000 views','Duration (seconds)','Topic','Hook'],...shown.map(v=>[v.title,v.views,v.subs,rate(v.subs,v.views) == null ? null : Number(rate(v.subs,v.views).toFixed(4)),v.seconds,v.topic,v.hook])];
  const url = URL.createObjectURL(new Blob([lines.map(row=>row.map(csvEscape).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const a = el('a');a.href=url;a.download='shorts-lab-filtered.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
setReport(demo,'Synthetic demo');
