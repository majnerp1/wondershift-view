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
 addEventListener(){}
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
