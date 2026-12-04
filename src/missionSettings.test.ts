import test from 'node:test';
import assert from 'node:assert/strict';
import { EARLY_DEADLINE, LATE_DEADLINE } from './mission';
import {
  MISSION_FIXTURE, SUPPORTED_RATES, parseMissionSettings, serializeMissionSettings,
} from './missionLink';
import { APP_VIEWS, appRouteHash, readAppRoute } from './appRoute';

const settings = { payload: 'context' as const, deadline: LATE_DEADLINE, rate: .15 };
const file = { version: 1, fixture: MISSION_FIXTURE, ...settings };

test('downloaded setups restore every supported payload, deadline and rate', () => {
  for (const payload of ['brief', 'context'] as const) {
    for (const deadline of [EARLY_DEADLINE, LATE_DEADLINE]) {
      for (const rate of SUPPORTED_RATES) {
        const setup = { payload, deadline, rate };
        assert.deepEqual(parseMissionSettings(serializeMissionSettings(setup)), setup);
      }
    }
  }
});

test('invalid and unrelated imports cannot become mission settings', () => {
  for (const text of ['{broken', 'null', '[]', 'true', '"settings"', '{}']) {
    assert.throws(() => parseMissionSettings(text));
  }
  for (const changed of [
    { version: 2 }, { version: '1' }, { fixture: 'another-mission' },
    { payload: 'unknown' }, { deadline: EARLY_DEADLINE + 60 }, { deadline: String(LATE_DEADLINE) },
    { rate: -1 }, { rate: .06 }, { rate: .25 }, { rate: '.15' }, { rate: null },
  ]) {
    assert.throws(() => parseMissionSettings(JSON.stringify({ ...file, ...changed })));
  }
});

test('imports retain configuration only and never restore a claimed receipt or executable content', () => {
  assert.deepEqual(parseMissionSettings(JSON.stringify({
    ...file, runState: 'finished', receipt: { delivered: true }, script: 'window.alert(1)',
  })), settings);
  assert.throws(() => parseMissionSettings('{"version":1,"fixture":"NOAA20-2026-11-28","payload":"brief","deadline":1795850640,"rate":1e999}'));
});

test('each workspace URL restores its screen and the selected mission configuration', () => {
  for (const view of APP_VIEWS) {
    assert.deepEqual(readAppRoute(appRouteHash(view, settings)), { view, settings });
  }
});

test('older mission links and simple workspace anchors still resolve', () => {
  assert.equal(readAppRoute('#payload=context&briefing=late&rate=0.15').view, 'mission');
  assert.deepEqual(readAppRoute('#payload=context&briefing=late&rate=0.15').settings, settings);
  for (const view of APP_VIEWS) assert.equal(readAppRoute('#' + view).view, view);
  assert.equal(readAppRoute('#view=not-a-workspace').view, 'tracker');
  assert.equal(readAppRoute('#view=%3Cscript%3E&rate=-1').settings.rate, .1);
  assert.equal(readAppRoute('#view=not-a-workspace&payload=context').view,'mission');
  assert.equal(readAppRoute('#view=tracker&payload=context').view,'tracker');
});

test('default and legacy home links open current-time tracking', () => {
  assert.equal(readAppRoute('').view,'tracker');
  assert.equal(readAppRoute('#home').view,'tracker');
  assert.equal(readAppRoute('#view=home').view,'tracker');
  assert.equal(readAppRoute('#view=mission').view,'mission');
});
