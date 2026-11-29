import test from 'node:test';
import assert from 'node:assert/strict';
import { readMissionLink, missionHash } from './missionLink';
import { EARLY_DEADLINE, LATE_DEADLINE } from './mission';
test('mission links round-trip both payloads and deadlines', () => {
  for (const payload of ['brief', 'context'] as const) for (const deadline of [EARLY_DEADLINE, LATE_DEADLINE]) {
    const settings = { payload, deadline, rate: .15 };
    assert.deepEqual(readMissionLink(missionHash(settings)), settings);
  }
});
test('malformed or unsupported link settings use safe defaults', () => {
  for (const value of ['NaN', '-1', 'Infinity', '200', '']) assert.equal(readMissionLink('#payload=unknown&briefing=unknown&rate='+value).rate,.1);
  assert.deepEqual(readMissionLink(''), {payload:'brief', deadline:EARLY_DEADLINE, rate:.1});
});

test('off-step rates in pasted links fall back to a supported slider setting', () => {
  assert.equal(readMissionLink('#payload=context&rate=0.06').rate, .1);
  assert.equal(readMissionLink('#rate=0.125').rate, .1);
});
