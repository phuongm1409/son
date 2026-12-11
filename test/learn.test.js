import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

const chart = runInNewContext(readFileSync(new URL('../public/learn.js',import.meta.url),'utf8')+'\nSpellChart');
const row = (onset,rime) => chart.rows(onset,true).find(item=>item.rime===rime);
test('Vietnamese open syllables, tone placement, and checked syllables',()=>{
  assert.equal(chart.rows('b',false).map(entry=>entry.rime).join(' '),'a o ô ơ e ê i u ư');
  assert.equal(row('b','a').forms.map(entry=>entry.word).join(' '),'ba bá bà bả bã bạ');
  assert.equal(row('m','eo').forms.find(entry=>entry.name==='huyền').word,'mèo');
  assert.equal(row('ng','ươc').forms.map(entry=>entry.word).join(' '),'ngước ngược');
  assert.equal(row('gi','iêng').forms.find(entry=>entry.name==='sắc').word,'giếng');
  assert.equal(row('c','ê'),undefined);
  assert.equal(row('gh','a'),undefined);
  assert.equal(row('k','ê').base,'kê');
  assert.equal(row('qu','yên').forms.find(entry=>entry.name==='hỏi').word,'quyển');
  assert.match(chart.script('m',row('m','eo'),row('m','eo').forms[2]).phrase,/Mèo|mèo/);
  assert.ok(chart.onsets.length>=27);
  assert.ok(chart.rows('b',true).length>=100);
});
