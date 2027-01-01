import assert from "node:assert/strict";
import {placeCallouts} from "../custom_components/wondershift_view/frontend/marker-layout.js";
import {niceAxis,groupedParameters,parameterGroup} from "../custom_components/wondershift_view/frontend/analysis-layout.js";
const items=[{x:140,y:150,w:36,h:62},{x:145,y:152,w:36,h:62},{x:150,y:155,w:36,h:36}];
const positions=placeCallouts(items,400,300);
assert.ok(positions.every(Boolean));
assert.ok(positions.every(p=>p.leaderColor&&p.leaderPaths));
assert.equal(positions.filter(p=>p.leaderPaths.length===3).length,1);
for(let i=0;i<items.length;i++){
 const p=positions[i],m=items[i];
 assert.deepEqual(p.points[0],[m.x,m.y]);assert.equal(m.y-p.edge,22);
 assert.equal(p.points[1][0],m.x);assert.equal(p.points[2][1],p.edge);
 for(const other of positions.slice(0,i))assert.ok(p.rect.x>=other.rect.x+other.rect.w||other.rect.x>=p.rect.x+p.rect.w||p.rect.y>=other.rect.y+other.rect.h||other.rect.y>=p.rect.y+p.rect.h);
}
assert.ok(placeCallouts([{x:2,y:4,w:36,h:62}],320,200)[0].edge>4);
assert.ok(placeCallouts([{x:100,y:100,w:36,h:36}],320,200,{blocked:[{x:80,y:35,w:40,h:43}]})[0].cx!==100);
for(const [low,high,integer] of [[0,3215,true],[0,447,true],[0,101,true],[0,92,true],[-32,44,true],[2.1,2.6,false],[0,0,false]]){
 const a=niceAxis(low,high,{integer});assert.ok(a.low<=low&&a.high>=high&&a.high>a.low);
 assert.ok(a.ticks.every(Number.isFinite));if(integer)assert.ok(a.ticks.every(Number.isInteger));
}
assert.deepEqual(niceAxis(0,3215,{integer:true}).ticks,[0,1000,2000,3000,4000]);
assert.equal(parameterGroup("max_param:fit:heart_rate"),"external");
assert.equal(parameterGroup("@min:dbc:Coolant"),"dbc");
assert.equal(parameterGroup("max_speed_gps"),"gps");
assert.equal(parameterGroup("esp:CPU0"),"bridge");
assert.equal(parameterGroup("state:app_cpu"),"control");
assert.deepEqual(groupedParameters(["rpm","fit:heart_rate","gps"],k=>k,(_cs,en)=>en).map(g=>g.id),["gps","moto","external"]);
console.log("PASS callout geometry, neighboring and overlapping points, edges, blocked icons, rounded scales and groups.");
// Jednotky jsou součástí renderované osy a délka levého okraje se přizpůsobí.
const registry=new Map();
globalThis.HTMLElement=class {};
globalThis.customElements={get:k=>registry.get(k),define:(k,v)=>registry.set(k,v)};
globalThis.window={};
class Node {
 constructor(tag){this.tag=tag;this.namespaceURI="http://www.w3.org/2000/svg";this.children=[];this.attrs={};this.style={};this.dataset={};}
 setAttribute(k,v){this.attrs[k]=String(v);}
 append(n){this.children.push(n);}
 addEventListener(name,fn){this[name]=fn;}
 getBoundingClientRect(){return {left:20,width:200};}
 replaceChildren(){this.children=[];}
}
globalThis.document={createElementNS:(_ns,t)=>new Node(t)};
await import("../custom_components/wondershift_view/frontend/wondershift-view-card.js");
const card=new (registry.get("wondershift-view-card"))();
const panel=new Node("div");
card.lineChart(panel,[[[0,0],[3600,3215]]],"RPM","min","rpm",3600,0,3215,60,()=>{});
const svg=panel.children[0],texts=svg.children.filter(n=>n.tag==="text").map(n=>n.textContent);
assert(texts.includes("4\u00a0000 rpm"));assert(texts.includes("1\u00a0000 rpm"));assert(texts.includes("60 min"));
const plot=svg.children[0];assert(Number(plot.attrs.x)>=64);
assert.equal(plot.children.find(n=>n.dataset.replayDuration)?.dataset.replayDuration,"3600");
console.log("PASS graph rendering, complete rounded axis labels and unchanged replay duration.");

// 0.2.8: společná osa vzdálenosti s vratnou vazbou na původní čas.
const {chartDistance,layoutChart}=await import("../custom_components/wondershift_view/frontend/analysis-layout.js");
const gps={total:1500,atDistance:t=>t*15,atTime:d=>d/15};
const summary={duration_s:100,distance_source:"ODO",odo_start_km:10,odo_end_km:11};
const odo=[[3,10],[20,10.125],[40,10.125],[96,11]];
const distance=chartDistance(summary,odo,gps);
assert.equal(distance.source,"ODO");assert.equal(distance.total,1000);
assert.equal(distance.atDistance(30),125);assert.equal(distance.atTime(125),40);
assert.equal(distance.atTime(0),0);assert.equal(distance.atTime(1000),100);
assert.equal(distance.atDistance(100),1000);assert.equal(distance.atDistance(1),0);
assert.equal(distance.atDistance(98),1000);
// Výběr je výhradně z backendu: nevnucovat ODO, ani nepřepínat na GPS
// při vadné prezentaci již vybraného ODO.
assert.equal(chartDistance({...summary,distance_source:"GPS"},odo,gps).source,"GPS");
assert.equal(chartDistance(summary,[[0,10],[100,9]],gps),null);
assert.equal(chartDistance(summary,[[0,10],[90,10.5]],gps),null);
assert.equal(chartDistance({...summary,distance_source:"GPS"},null,{total:0}),null);
assert.equal(chartDistance({...summary,distance_source:null},odo,gps),null);
for(const width of [280,360,600,1000]){
 layoutChart(svg,width);
 assert.equal(svg.attrs.viewBox,`0 0 ${width} 190`);
 assert.equal(Number(plot.attrs.x)+Number(plot.attrs.width),width-18);
 assert.ok(svg.children.filter(n=>n.dataset.axisX!==undefined).every(n=>Number(n.attrs.x)<=width-18));
}
console.log("PASS numeric SVG width, resize/export geometry and reversible ODO/GPS distance axis.");

// Vzdálenostní graf z časovaných bodů, kurzor označen správnou osou; klik
// na zastávku vrací její konec a pravý kraj skutečný konec celé jízdy.
card.element=(parent,tag,txt)=>{const n=new Node(tag);n.textContent=txt;parent.append(n);return n;};
const chartPanel=new Node("div");chartPanel.clientWidth=320;
let sought=-1;
card.drawGraphs(chartPanel,{d:[[0,0],[20,12],[40,14],[100,20]]},{duration_s:100},[["d","Distance","m"]],v=>sought=v,distance);
const graph=chartPanel.children[1],distancePlot=graph.children[0];
assert.equal(distancePlot.children.find(n=>n.dataset.replayDuration)?.dataset.replayAxis,"distance");
distancePlot.click({clientX:45});assert.equal(sought,40);
distancePlot.click({clientX:220});assert.equal(sought,100);
card.drawGraphs(chartPanel,{d:[[0,0],[20,12],[40,14],[100,20]]},{duration_s:100},[["d","Distance","m"]],v=>sought=v);
chartPanel.children[1].children[0].click({clientX:120});assert.equal(sought,50);
console.log("PASS distance/time graph seek and axis-aware cursor metadata.");
