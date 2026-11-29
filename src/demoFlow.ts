import {calculateDelivery,EARLY_DEADLINE,LATE_DEADLINE,PASS,PACKAGE_SIZES,type PackageId} from './mission';
export const DEMO_CHAPTERS=['The challenge','Mission replay','Decision outcome','Cloud architecture','Next steps'] as const;
export function moveChapter(index:number,direction:number){return Math.max(0,Math.min(DEMO_CHAPTERS.length-1,index+direction));}
export function demoDelivery(choice:PackageId,later:boolean){return calculateDelivery(PACKAGE_SIZES[choice],.1,later?LATE_DEADLINE:EARLY_DEADLINE);}
export function demoEnd(choice:PackageId,later:boolean){return Math.min(demoDelivery(choice,later).completion,PASS.set);}
