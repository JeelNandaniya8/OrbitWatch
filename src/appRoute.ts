import { missionHash, readMissionLink, type MissionSettings } from './missionLink';

export const APP_VIEWS = ['cloud', 'mission', 'tracker', 'history', 'presentation', 'lab', 'evidence', 'methods'] as const;
export type AppView = typeof APP_VIEWS[number];

export function readAppRoute(hash: string): { view: AppView; settings: MissionSettings } {
  const fragment = hash.replace(/^#/, '');
  const params = new URLSearchParams(fragment);
  const requested = params.get('view');
  const knownView = APP_VIEWS.find(view => view === requested);
  const legacyView = APP_VIEWS.find(view => view === fragment);
  return {
    view: knownView ?? legacyView ?? (params.has('payload') || params.has('briefing') || params.has('rate') ? 'mission' : 'tracker'),
    settings: readMissionLink(hash),
  };
}

export function appRouteHash(view: AppView, settings: MissionSettings) {
  const params = new URLSearchParams(missionHash(settings).slice(1));
  params.set('view', view);
  return '#' + params.toString();
}
