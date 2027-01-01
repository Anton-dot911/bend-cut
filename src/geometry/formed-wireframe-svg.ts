import type { Point3D, WireCurve } from "./formed-wireframe";
import type { buildFormedWireframe } from "./formed-wireframe";
import type { Point2D } from "./types";

export type OrthographicAxis = "XY" | "XZ" | "YZ";
const TAU=2*Math.PI, EPS=1e-9;
const mod=(n:number)=>((n%TAU)+TAU)%TAU;
function project(p:Point3D, axis:OrthographicAxis):Point2D {
  return axis==="XY" ? {x:p.x,y:p.y} : axis==="XZ" ? {x:p.x,y:p.z} : {x:p.y,y:p.z};
}
const distance=(a:Point2D,b:Point2D)=>Math.hypot(a.x-b.x,a.y-b.y);
const xy=(p:Point2D)=>p.x+" "+p.y;

/** All three principal projections preserve exact line/ellipse loci.
 * Edge-on arcs collapse to their analytic extrema, not sampled polylines. */
export function projectWireCurve(curve:WireCurve, axis:OrthographicAxis):{path:string; points:Point2D[]} {
  if(curve.kind==="line"){
    const a=project(curve.start,axis),b=project(curve.end,axis);
    return {path:distance(a,b)>EPS?"M "+xy(a)+" L "+xy(b):"",points:[a,b]};
  }
  const c=project(curve.center,axis),u=project(curve.u,axis),v=project(curve.v,axis);
  const {startRad:start,sweepRad:sweep}=curve, end=start+sweep;
  const at=(t:number)=>({x:c.x+u.x*Math.cos(t)+v.x*Math.sin(t),y:c.y+u.y*Math.cos(t)+v.y*Math.sin(t)});
  const within=(t:number)=>mod(sweep>0?t-start:start-t)<=Math.abs(sweep)+1e-10;
  const angles=[start,end];
  for(const angle of [Math.atan2(v.x,u.x),Math.atan2(v.y,u.y)]) {
    for(const t of [angle,angle+Math.PI]) if(within(t)) angles.push(t);
  }
  const points=angles.map(at);
  const rx=Math.hypot(u.x,u.y),ry=Math.hypot(v.x,v.y);
  const det=u.x*v.y-u.y*v.x;
  if(rx<=EPS||ry<=EPS||Math.abs(det)<=EPS*rx*ry) {
    let a=points[0],b=a,max=0;
    for(const p of points)for(const q of points){const d=distance(p,q);if(d>max){a=p;b=q;max=d;}}
    return {path:max>EPS?"M "+xy(a)+" L "+xy(b):"",points};
  }
  if(Math.abs(u.x*v.x+u.y*v.y)>EPS*rx*ry) throw new Error("Nonorthogonal projected ellipse basis");
  const rotation=Math.atan2(u.y,u.x)*180/Math.PI;
  const flag=det*sweep>0?1:0;
  const arc=(t:number,large:number)=>" A "+rx+" "+ry+" "+rotation+" "+large+" "+flag+" "+xy(at(t));
  const path="M "+xy(at(start))+(Math.abs(sweep)>=TAU-1e-10
    ?arc(start+sweep/2,0)+arc(end,0):arc(end,Math.abs(sweep)>Math.PI?1:0));
  return {path,points};
}
export function serializeFormedWireframeSvg(model:ReturnType<typeof buildFormedWireframe>):string {
  if(model.omitted.length) throw new Error("Вирізи "+model.omitted.join(", ")+" не лежать повністю в одній прямій ділянці; проєкції недоступні.");
  const views=(["XY","XZ","YZ"] as const).map(axis=>{
    const outer=model.curves.map(c=>projectWireCurve(c,axis));
    const features=model.featureCurves.map(c=>projectWireCurve(c,axis));
    const points=outer.flatMap(c=>c.points);
    const minX=Math.min(...points.map(p=>p.x)),maxX=Math.max(...points.map(p=>p.x));
    const minY=Math.min(...points.map(p=>p.y)),maxY=Math.max(...points.map(p=>p.y));
    return {axis,outer,features,minX,maxY,w:maxX-minX,h:maxY-minY};
  });
  const size=Math.max(...views.map(v=>Math.max(v.w,v.h)));
  const font=Math.max(size/60,0.5),pad=font*2;
  const width=Math.max(size+2*pad,75*font);
  let cursor=font*5;
  const rows:string[]=[];
  const names={XY:"Вид згори XY",XZ:"Вид спереду XZ",YZ:"Бічний вид YZ"};
  for(const v of views){
    rows.push(`<text x="${pad}" y="${cursor}">${names[v.axis]} · ${v.w.toFixed(3)} × ${v.h.toFixed(3)} мм</text>`);
    cursor+=font*1.4;
    rows.push(`<g transform="translate(${pad-v.minX} ${cursor+v.maxY}) scale(1 -1)" fill="none" stroke-width="${Math.min(font/9,0.25)}" stroke-linecap="round">`);
    for(const [items,color] of [[v.outer,"#111827"],[v.features,"#2563eb"]] as const){
      rows.push(`<g stroke="${color}">`);
      for(const path of new Set(items.map(c=>c.path).filter(Boolean))) rows.push(`<path d="${path}"/>`);
      rows.push("</g>");
    }
    rows.push("</g>");
    cursor+=v.h+pad+font*2;
  }
  rows.push(`<text x="${pad}" y="${cursor}">Каркас: усі ребра і дотичні шви, без видалення прихованих ліній.</text>`);
  const height=cursor+pad;
  return ['<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">`,
    `<rect width="${width}" height="${height}" fill="white"/>`,
    `<g font-family="sans-serif" font-size="${font}" fill="#111827"><text x="${pad}" y="${font*2}">BEND-CUT | Каркасні ортогональні проєкції</text>`,
    `<text x="${pad}" y="${font*3.5}">Номінальна геометрія · синім позначено отвори та вирізи.</text>`,
    ...rows,"</g></svg>"].join("\n");
}
