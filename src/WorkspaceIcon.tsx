import type {AppView} from './appRoute';
const paths:Record<AppView,string>={
 home:'M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z',
 mission:'M12 2v4m0 12v4M2 12h4m12 0h4M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z',
 tracker:'M12 12m-4 0a4 4 0 1 0 8 0 4 4 0 1 0-8 0M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14',
 history:'M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5m4-2v6l4 2',
 presentation:'M3 4h18v13H3zM12 17v4m-4 0h8m-6-13 5 3-5 3z',
 lab:'M9 3h6m-5 0v7L4 20a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1l-6-10V3M7 15h10',
 evidence:'M3 5h18v4H3zM5 9v12h14V9m-10 4h6',
 methods:'M5 3h10l4 4v14H5zM14 3v5h5M8 12h8m-8 4h8'
};
export default function WorkspaceIcon({view}:{view:AppView}){return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[view]}/></svg>;}
