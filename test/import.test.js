import test from 'node:test';
import assert from 'node:assert/strict';
import { importCSV, parseCSV } from '../src/csv.js';
import { viewTicks, summarize, segment, csvEscape, reportCSV } from '../src/analytics.js';

test('handles BOM, CRLF, embedded newline, comma and quotes', () => {
  assert.deepEqual(parseCSV('\uFEFFA,B\r\n1,"comma, ""quotes""\nand newline"\r\n'), [['A','B'],['1','comma, "quotes"\nand newline']]);
});
test('ignores totals and duplicate IDs; supports duration and formatted counts', () => {
  const r = importCSV('Content,Video title,Views,Subscribers,Duration\nTotal,,3232,2,\n1,A,"1,212",-2,01:02\n1,A,2020,4,40\n2,B,12,,19');
  assert.equal(r.videos.length, 2);
  assert.equal(r.videos[0].seconds, 62);
  assert.equal(r.videos[0].views, 1212);
  assert.deepEqual(r.skipped, [4]);
  assert.equal(summarize(r.videos).coveredViews, 1212);
});
test('supports semicolon export and separates gained subscribers', () => {
  const r = importCSV('Title;Views;Subscribers gained\nA;100;2\nB;900;1');
  assert.equal(r.isNet, false);
  assert.equal(summarize(r.videos).rate, 3);
  assert.equal(segment(r.videos, 'topic')[0].label, 'Untagged');
});
test('rejects date reports and reports no subscriber measurement correctly', () => {
  assert.throws(() => importCSV('Date,Views\n2026-01-01,30'), /video-level/);
  assert.equal(summarize(importCSV('Title,Views\nA,3').videos).subs, null);
  assert.equal(csvEscape('=1+1'), '"\'=1+1"');
});

test('reports missing video identifiers while excluding summary rows', () => {
  const report = importCSV('Content,Title,Views\n,,50\nTotal,,60\nabc,,10');
  assert.deepEqual(report.skipped, [2]);
  assert.equal(report.videos[0].title, 'abc');
});

test('export and reimport preserve missing, gained and net subscriber columns', () => {
  for (const raw of ['Title,Views\nA,12', 'Title,Views,Subscribers gained\nA,12,0', 'Title,Views,Net subscribers\nA,12,-2']) {
    const report = importCSV(raw);
    const restored = importCSV(reportCSV(report.videos, report));
    assert.deepEqual(restored, report);
  }
});

test('rejects ambiguous metric columns without rejecting repeated ignored fields',()=>{
  assert.throws(()=>importCSV('Title,Views, VIEWS \nA,20,200'), /Duplicate column: views/);
  assert.throws(()=>importCSV('Title;Views;Subscribers;Subscribers\nA;20;2;3'), /Duplicate column/);
  assert.equal(importCSV('Title,Views,Other,Other\nA,20,4,6').videos[0].views,20);
});

test('view axis labels stay within the data domain at powers of ten',()=>{
  assert.deepEqual(viewTicks(9),[1,9]);
  assert.deepEqual(viewTicks(99),[10]);
  assert.deepEqual(viewTicks(100),[10,100]);
  assert.ok(viewTicks(Number.MAX_SAFE_INTEGER).length<=6);
});
