import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { earthLocation, projectEarth } from './earthView';
import { validateCaseData } from './caseData';
import {
  calculateDelivery, calculateTransferProgress, orbitGuideAt, EARLY_DEADLINE, ELEVATION_MASK, findPass, formatTime,
  LATE_DEADLINE, PASS, positionAt, REPLAY_END, REPLAY_START,
} from './mission';

test('frozen pass reproduces the independently checked elevation crossings', () => {
  const referenceRise = Date.parse('2026-11-28T07:20:57.317Z') / 1000;
  const referenceSet = Date.parse('2026-11-28T07:28:21.574Z') / 1000;
  assert.ok(Math.abs(PASS.rise - referenceRise) < 1);
  assert.ok(Math.abs(PASS.set - referenceSet) < 1);
  assert.ok(Math.abs(PASS.peakElevation - 19.201) < 0.01);
  assert.ok(Math.abs(positionAt(PASS.rise).elevation - ELEVATION_MASK) < 0.0001);
  assert.ok(Math.abs(positionAt(PASS.set).elevation - ELEVATION_MASK) < 0.0001);
});

test('a short search without a complete pass returns no pass', () => {
  assert.equal(findPass(REPLAY_START, REPLAY_START + 20), null);
  assert.ok(findPass(REPLAY_START, REPLAY_END));
});

test('receiver elevation settings move both crossing times and constrain simulated capacity', () => {
  const low = findPass(REPLAY_START, REPLAY_END, 5);
  const main = findPass(REPLAY_START, REPLAY_END, 10);
  const high = findPass(REPLAY_START, REPLAY_END, 15);
  assert.ok(low && main && high);
  assert.deepEqual(main, PASS);
  assert.ok(low.rise < main.rise && main.rise < high.rise);
  assert.ok(high.set < main.set && main.set < low.set);
  for (const [mask, pass] of [[5, low], [10, main], [15, high]] as const) {
    assert.ok(Math.abs(positionAt(pass.rise).elevation - mask) < 0.0001);
    assert.ok(Math.abs(positionAt(pass.set).elevation - mask) < 0.0001);
    assert.equal(calculateDelivery(3, 0.1, pass.set, pass).fits, true);
  }
  assert.equal(calculateDelivery(27, 0.1, low.set, low).fits, true);
  assert.equal(calculateDelivery(27, 0.1, high.set, high).fits, false);
});

test('a mask higher than the peak has no pass during this replay', () => {
  assert.ok(PASS.peakElevation < 20);
  assert.equal(findPass(REPLAY_START, REPLAY_END, 20), null);
});

test('brief arrives before early briefing and bundle arrives after it', () => {
  const brief = calculateDelivery(3, 0.1, EARLY_DEADLINE);
  const bundle = calculateDelivery(27, 0.1, EARLY_DEADLINE);
  assert.equal(brief.onTime, true);
  assert.equal(bundle.onTime, false);
  assert.equal(brief.fits, true);
  assert.equal(bundle.fits, true);
  assert.equal(formatTime(brief.completion), '07:22:27');
  assert.equal(formatTime(bundle.completion), '07:26:27');
});

test('later briefing admits the image bundle using the same window', () => {
  const result = calculateDelivery(27, 0.1, LATE_DEADLINE);
  assert.equal(result.onTime, true);
});

test('slow transfer is marked incomplete even when the deadline is later', () => {
  const result = calculateDelivery(27, 0.05, LATE_DEADLINE);
  assert.equal(result.fits, false);
  assert.equal(result.onTime, false);
});

test('completion at a deadline and at window close counts as received', () => {
  const pass = { rise: 0, set: 90, peak: 40, peakElevation: 20 };
  assert.equal(calculateDelivery(3, 0.1, 90, pass).onTime, true);
  assert.equal(calculateDelivery(3, 0.1, 89.99, pass).onTime, false);
});

test('setup longer than the window releases no file', () => {
  assert.equal(calculateDelivery(3, 0.1, 100, { rise: 0, set: 59, peak: 30, peakElevation: 20 }).fits, false);
});

test('bad inputs cannot produce a successful delivery', () => {
  for (const [size, rate] of [[-1, 0.1], [3, 0], [3, NaN], [Infinity, 1]]) {
    assert.throws(() => calculateDelivery(size, rate, EARLY_DEADLINE));
  }
});

test('bundled FIRMS data reconcile against the independently counted source', () => {
  const data = JSON.parse(readFileSync(new URL('../public/data/camp-fire.json', import.meta.url), 'utf8'));
  assert.equal(data.points.length, 350);
  assert.equal(data.points.filter((point: { confidence: string }) => point.confidence !== 'l').length, 303);
  assert.equal(data.points.filter((point: { confidence: string }) => point.confidence === 'h').length, 88);
  assert.equal(data.sha256, '38963a7315959b2d6db42246c88ba06735e280507e47a70b16ead0620f967b79');
  assert.equal(data.date, '2018-11-08T19:50:00Z');
});


test('Earth centre projects the Ahmedabad receiver to the centre of its view', () => {
  const projected = projectEarth(23.03, 72.58, 23.03, 72.58);
  assert.ok(Math.abs(projected.x) < 1e-12);
  assert.ok(Math.abs(projected.y) < 1e-12);
  assert.equal(projected.visible, true);
});

test('the orthographic texture ray maps back to the same geographic point', () => {
  for (const [latitude, longitude] of [[23.03, 72.58], [40, 100], [-5, 50], [70, 140]]) {
    const projected = projectEarth(latitude, longitude, 24, 76);
    assert.equal(projected.visible, true);
    const restored = earthLocation(projected.x, projected.y, 24, 76)!;
    assert.ok(Math.abs(restored.latitude - latitude) < 1e-8);
    assert.ok(Math.abs(restored.longitude - longitude) < 1e-8);
  }
});

test('Earth occludes the far side and clips texture rays outside its disk', () => {
  assert.equal(projectEarth(-23.03, 72.58 + 180, 23.03, 72.58).visible, false);
  assert.equal(earthLocation(1.1, 0, 24, 76), null);
});

test('the texture remains continuous through the geographic date line', () => {
  const point = projectEarth(10, -175, 10, 175);
  const restored = earthLocation(point.x, point.y, 10, 175)!;
  assert.ok(Math.abs(restored.longitude + 175) < 1e-8);
});


test('an incomplete transfer stops accruing bytes after the receiver window closes', () => {
  const delivery = calculateDelivery(27, 0.05, LATE_DEADLINE);
  const progressAtClose = calculateTransferProgress(PASS.set, delivery);
  assert.ok(progressAtClose > 70 && progressAtClose < 72);
  assert.equal(calculateTransferProgress(REPLAY_END, delivery), progressAtClose);
  assert.equal(calculateTransferProgress(delivery.completion + 60, delivery), progressAtClose);
});

test('transfer progress is zero before setup and reaches 100 for a complete file', () => {
  const delivery = calculateDelivery(3, 0.1, EARLY_DEADLINE);
  assert.equal(calculateTransferProgress(REPLAY_START, delivery), 0);
  assert.equal(calculateTransferProgress(delivery.completion, delivery), 100);
});

test('malformed local archive shows the unavailable state instead of reaching the map', () => {
  const valid = JSON.parse(readFileSync(new URL('../public/data/camp-fire.json', import.meta.url), 'utf8'));
  assert.equal(validateCaseData(valid).points.length, 350);
  assert.throws(() => validateCaseData({ ...valid, bounds: undefined }));
  assert.throws(() => validateCaseData({ ...valid, points: [{ ...valid.points[0], latitude: null }, ...valid.points.slice(1)] }));
  assert.throws(() => validateCaseData(null));
});


test('instantaneous orbit guide closes and remains near NOAA-20 altitude throughout replay',()=>{
 for(const time of [REPLAY_START,PASS.peak,REPLAY_END]){
  const guide=orbitGuideAt(time);assert.equal(guide.length,241);assert.deepEqual(guide[0],guide[240]);
  for(const p of guide){assert.ok(Number.isFinite(p.latitude)&&Number.isFinite(p.longitude));assert.ok(p.altitude>700&&p.altitude<950);}
  const satellite=positionAt(time);assert.ok(Math.abs(guide[0].latitude-satellite.latitude)<.3);assert.ok(Math.abs(guide[0].altitude-satellite.altitude)<30);
  for(let i=1;i<guide.length;i++){const a=guide[i-1],b=guide[i];const rad=Math.PI/180;const dot=Math.sin(a.latitude*rad)*Math.sin(b.latitude*rad)+Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.cos((a.longitude-b.longitude)*rad);assert.ok(Math.acos(Math.max(-1,Math.min(1,dot)))/rad<2);}
 }
});
