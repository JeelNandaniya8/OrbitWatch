import places from './earth-places.json';
export {places};
export type Place=typeof places[number];
export const placeName=(p:Place)=>p.name+', '+p.country;
type Point={x:number;y:number;visible:boolean};
export function drawPlaceLabels(ctx:CanvasRenderingContext2D,project:(lat:number,lon:number)=>Point,width:number,height:number,zoom:number,focus:string,avoid:Point[]) {
 const limit=zoom<1.4?8:zoom<2.4?15:28, minimum=zoom<1.4?3000000:zoom<2.4?500000:0;
 const occupied=avoid.filter(p=>p.visible).map(p=>({x:p.x-90,y:p.y-24,w:180,h:48}));
 const selected=places.find(p=>placeName(p)===focus);
 const candidates=selected?[selected,...places.filter(p=>p!==selected)]:places;
 ctx.save();ctx.font='500 11px "DM Sans", sans-serif';ctx.textBaseline='middle';ctx.textAlign='left';let count=0;
 for(const p of candidates){const focused=p===selected;if(!focused&&(p.population<minimum||p.name==='Ahmedabad'))continue;const point=project(p.latitude,p.longitude),w=ctx.measureText(p.name).width+14,box={x:point.x-3,y:point.y-8,w,h:16};
 if(!point.visible||box.x<8||box.y<45||box.x+w>width-8||box.y+16>height-48)continue;
 if(!focused&&occupied.some(b=>box.x<b.x+b.w&&box.x+w>b.x&&box.y<b.y+b.h&&box.y+16>b.y))continue;
 occupied.push(box);ctx.fillStyle=focused?'#d5e0ff':'#f0f2f5';ctx.beginPath();ctx.arc(point.x,point.y,focused?3.5:2,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#101827';ctx.lineWidth=3;ctx.lineJoin='round';ctx.strokeText(p.name,point.x+6,point.y);ctx.fillText(p.name,point.x+6,point.y);if(++count>=limit)break;}
 ctx.restore();
}
