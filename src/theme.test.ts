import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const theme = readFileSync(new URL('./theme.css', import.meta.url), 'utf8');
const palette = (css:string) => new Map([...css.matchAll(/--color-([\w-]+):\s*(#[\da-f]{6})/gi)].map(m => [m[1], m[2]]));
const dark = palette(theme.split(':root[data-theme')[0]);
const light = palette(theme.split(':root[data-theme')[1]);
const colors = dark;
function luminance(hex: string) {
  const channels = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255).map(c => c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4);
  return channels[0]*.2126 + channels[1]*.7152 + channels[2]*.0722;
}
test('every shared CSS color token resolves', () => {
  for (const name of readdirSync(new URL('.', import.meta.url)).filter(n => n.endsWith('.css'))) {
    const css = readFileSync(new URL(name, import.meta.url), 'utf8');
    for (const m of css.matchAll(/var\(--color-([\w-]+)\)/g)) assert.ok(colors.has(m[1]), name + ': ' + m[1]);
  }
});
test('key foreground and background pairs meet 4.5:1 contrast', () => {
  for (const colors of [dark,light]) for (const [fg,bg] of [['text','canvas'],['text','surface'],['muted','surface'],['faint','surface'],['accent','surface'],['inverse','accent'],['inverse','action'],['amber','amber-surface'],['success','success-surface'],['text','selected']]) {
    const [a,b]=[luminance(colors.get(fg)!),luminance(colors.get(bg)!)].sort((a,b)=>b-a);
    assert.ok((a+.05)/(b+.05)>=4.5, fg+' on '+bg);
  }
});
