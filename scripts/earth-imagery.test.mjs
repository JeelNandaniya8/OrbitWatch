import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dimensions,verifyHD} from './prepare-earth-imagery.mjs';
test('bundled fallback is a 2:1 2048 x 1024 JPEG, not accepted as HD',()=>{
 const original=readFileSync(new URL('../public/images/earth.jpg',import.meta.url));
 assert.deepEqual(dimensions(original),{width:2048,height:1024});
 assert.throws(()=>verifyHD(original));
});
test('invalid/truncated images are rejected',()=>{
 assert.throws(()=>dimensions(Buffer.from('not an image')));
 assert.throws(()=>dimensions(Buffer.from([255,216,255,192,0,12])));
 assert.throws(()=>verifyHD(Buffer.alloc(1392914)));
});
