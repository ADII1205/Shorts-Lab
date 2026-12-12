import test from 'node:test';
import assert from 'node:assert/strict';
import {summarize,segment,csvEscape} from '../src/analytics.js';

test('missing subscriber values are excluded while measured zeros count',()=>{
 const rows=[{views:1000,subs:5},{views:9000,subs:0},{views:2000,subs:null}];
 assert.deepEqual(summarize(rows),{count:3,measured:2,views:12000,subs:5,coveredViews:10000,rate:0.5});
 assert.equal(summarize([{views:100,subs:null}]).rate,null);
 assert.equal(summarize([{views:0,subs:0}]).rate,null);
});
test('duration segmentation preserves exact boundaries and unknown coverage',()=>{
 const values=[20,21,40,41,60,61,null];
 const groups=segment(values.map(seconds=>({seconds,views:100,subs:seconds===null?null:1})),'seconds');
 const byLabel=Object.fromEntries(groups.map(group=>[group.label,group]));
 assert.deepEqual(['0–20 seconds','21–40 seconds','41–60 seconds','61+ seconds','Unknown length'].map(label=>byLabel[label].count),[1,2,2,1,1]);
 assert.equal(byLabel['Unknown length'].rate,null);
});
test('CSV export protects string formulas but preserves numeric negatives',()=>{
 assert.equal(csvEscape('=1+1'),`"'=1+1"`);
 assert.equal(csvEscape(-5),'"-5"');
 assert.equal(csvEscape('a"b'),'"a""b"');
});

import {importCSV} from '../src/csv.js';
test('CSV size limit counts UTF-8 bytes, not just string length',()=>{
 const text='Video title,Views\n'+ 'अ'.repeat(3_400_000)+',1';
 assert.ok(text.length<10_000_000);
 assert.throws(()=>importCSV(text),/10 MB limit/);
 assert.throws(()=>importCSV(null),/must be text/);
 assert.equal(importCSV('Video title,Views\nमराठी,2').videos[0].title,'मराठी');
});
