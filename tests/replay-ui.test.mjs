import assert from "node:assert/strict";
import {openReplay} from "../custom_components/wondershift_view/frontend/replay3d.js";
const labels=[],scales=[],rects=[],frames=new Map(),storage={},maps=[],downloads=[],blobs=[];
let rafId=0;
class Element{
  constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent="";this.value="";this.checked=false;this.selectedIndex=0;this.clientWidth=1000;this.clientHeight=600;this.width=1000;this.height=600;}
  append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);if(this.tag==="select"&&!this.children.slice(0,-1).length)this.value=node.value;if(this.tag==="head"&&node.tag==="script")queueMicrotask(()=>node.onload());}}
  replaceChildren(...nodes){this.children=[];this.append(...nodes);}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
  setAttribute(k,v){this[k]=v;}
  querySelectorAll(selector){return walk(this).filter(x=>selector.startsWith(".")?x.className===selector.slice(1):false);}
  querySelector(selector){return walk(this).find(x=>selector==="button.ws-add"&&x.tag==="button"&&x.className==="ws-add");}
  getContext(){return {save(){},restore(){},translate(){},scale(x,y){scales.push([x,y]);},roundRect(){},closePath(){},clearRect(){},fillRect(...r){rects.push(r);},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},arc(){},drawImage(){},measureText(x){return {width:x.length*7};},fillText(x){labels.push(x);}};}
  captureStream(){return {getVideoTracks:()=>[{requestFrame(){}}],getTracks:()=>[{stop(){}}]};}
  click(){if(this.download)downloads.push(this.download);}
}
const walk=n=>[n,...n.children.flatMap(walk)];
globalThis.document={createElement:t=>new Element(t),head:new Element("head"),body:new Element("body")};
globalThis.localStorage={getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v};
globalThis.ResizeObserver=class{observe(){}disconnect(){}};
globalThis.requestAnimationFrame=f=>{frames.set(++rafId,f);return rafId;};
globalThis.cancelAnimationFrame=i=>frames.delete(i);
globalThis.devicePixelRatio=1;
globalThis.MediaRecorder=class{
 static isTypeSupported(){return true;}
 constructor(_stream,{mimeType}){this.mimeType=mimeType;}
 state="inactive";start(){this.state="recording";}
 stop(){this.state="inactive";this.ondataavailable?.({data:new Blob(["test"],{type:this.mimeType})});this.onstop?.();}
};
globalThis.URL.createObjectURL=blob=>{blobs.push(blob);return "blob:test";};globalThis.URL.revokeObjectURL=()=>{};
class MapDouble{
  constructor(){this.handlers={};this.sources={};this.canvas=new Element("canvas");maps.push(this);queueMicrotask(()=>this.handlers.load());}
  on(name,cb){this.handlers[name]=cb;}
  addSource(name,s){this.sources[name]={data:s.data,setData(d){this.data=d;}};}
  getSource(n){return this.sources[n];}
  addControl(){}setTerrain(){}addLayer(){}resize(){}remove(){}redraw(){}
  jumpTo(v){this.camera=v;}
  project([x,y]){return {x:400+(x-14)*100,y:300+(y-50)*100};}
  getCanvas(){return this.canvas;}
}
globalThis.window={maplibregl:{Map:MapDouble,NavigationControl:class{}},MediaRecorder:globalThis.MediaRecorder};
const parent=new Element("div"),start=Date.parse("2026-12-24T10:00:00Z");
const samples=Array.from({length:11},(_,i)=>[14+i*.01,50+i*.01,new Date(start+i*10000).toISOString()]);
const options={summary:{start_at:samples[0][2],duration_s:100},samples,tracks:[{points:samples.map(p=>p.slice(0,2))}],series:{speed_auto:[[0,20],[50,90],[100,30]],height:[[0,100],[100,200]]},meta:{speed_auto:{label:"Speed",unit:"km/h"},height:{label:"Elevation",unit:"m"}},events:[{properties:{kind:"abs",Čas:new Date(start+50000).toISOString()},geometry:{coordinates:[14.05,50.05]}}],settings:{},config:{},t:(_cs,en)=>en,close(){}};
const close=await openReplay(parent,options);
await new Promise(r=>setImmediate(r));
const elements=()=>walk(parent);
const byLabel=s=>elements().find(x=>x.tag==="label"&&x.textContent.trim()===s)?.children[0];
const camera=elements().find(x=>x["aria-label"]==="Camera mode");
const slider=elements().find(x=>x.tag==="input"&&x.type==="range"&&x.max===100);
assert.equal(camera.value,"follow");assert.equal(byLabel("Show highlights").checked,false);
assert.ok(labels.some(x=>x==="20.0 km/h"||x==="20,0 km/h")); // fixed one decimal for speed
assert.ok(labels.includes("100 m")); // fixed zero decimals for height
const decimals=elements().find(x=>x.tag==="label"&&x.textContent.trim()==="Decimals").children[0];
decimals.value=2;decimals.onchange();
assert.ok(labels.some(x=>x==="20.00 km/h"||x==="20,00 km/h"));
assert.equal(JSON.parse(storage["wondershift-replay3d-v1"]).mini[0].decimals,2);
assert.equal(maps[0].sources.route.data.features[0].geometry.coordinates.length,11);
const miniSize=byLabel("Size %");assert.equal(miniSize.min,3);
miniSize.value=4;rects.length=0;miniSize.onchange();
assert.equal(JSON.parse(storage["wondershift-replay3d-v1"]).mini[0].size,4);
assert.ok(rects.some(([, ,w,h])=>w===40&&h<=24));
miniSize.value=1;miniSize.onchange();assert.equal(miniSize.value,3);
camera.value="film";camera.onchange();
for(const label of ["Show highlights","Reveal route progressively","Overview at finish"]){const n=byLabel(label);n.checked=true;n.onchange();}
const eventToggle=byLabel("ABS intervention");assert.ok(eventToggle);eventToggle.checked=true;eventToggle.onchange();
const minimum=byLabel("Min. Speed");assert.ok(minimum);minimum.checked=true;minimum.onchange();
slider.value=50;slider.oninput();
assert.ok(labels.includes("ABS"));
assert.equal(maps[0].sources.route.data.features[0].geometry.coordinates.length,6);
assert.ok(labels.includes("SPD")&&labels.includes("90.0"));
// 36 CSS px i na širokém monitoru: původní vzorec zde dělal ~75 px.
const stage=elements().find(x=>x.style.cssText?.includes("min-height:300px"));
stage.clientWidth=1920;stage.clientHeight=900;scales.length=0;slider.oninput();
assert.ok(scales.length>0&&scales.every(([x,y])=>x===1&&y===1));
stage.clientWidth=1000;stage.clientHeight=600;
slider.value=100;slider.oninput();
assert.equal(maps[0].sources.route.data.features[0].geometry.coordinates.length,11);
assert.ok(labels.includes("ALT")&&labels.includes("200"));
slider.value=20;slider.oninput();
assert.equal(maps[0].sources.route.data.features[0].geometry.coordinates.length,3);
const video=elements().find(x=>x.tag==="button"&&x.textContent==="Export video");
assert.equal(video.disabled,false);
byLabel("From (s)").value=90;byLabel("To (s)").value=100;
video.onclick();assert.equal(video.textContent,"Finish export");
video.onclick();assert.equal(video.textContent,"Export video");
assert.match(downloads.at(-1),/^20261224_\d{6}_3D\.mp4$/);assert.match(blobs.at(-1).type,/^video\/mp4/);
const fmt=elements().find(x=>x["aria-label"]==="Video format");fmt.value="webm";fmt.onchange();
video.onclick();video.onclick();assert.match(downloads.at(-1),/_3D\.webm$/);assert.match(blobs.at(-1).type,/^video\/webm/);
video.onclick();video.onclick();assert.match(downloads.at(-1),/_3D_02\.webm$/);
close();assert.equal(parent.children.length,0);
const again=await openReplay(parent,options);await new Promise(r=>setImmediate(r));
assert.equal(elements().find(x=>x["aria-label"]==="Camera mode").value,"film");
assert.equal(byLabel("Show highlights").checked,true);again();
console.log("PASS replay UI with DOM/map/recorder doubles: unchanged defaults, controls, route seek, labels, export wiring, preference restore.");

// Google 3D double: moving marker independent of highlights/camera, stable instance,
// route reveal, correct camera altitude and clean disappearance over missing GPS.
class GoogleMapDouble extends Element{constructor(options){super("google-map");Object.assign(this,options);this.handlers={};}
 addEventListener(name,fn){this.handlers[name]=fn;}removeEventListener(name){delete this.handlers[name];}}
class MarkerDouble extends Element{constructor(options){super("google-marker");Object.assign(this,options);}}
class CustomMarkerDouble extends Element{constructor(options){super("google-custom-marker");Object.assign(this,options);}}
let modernPath=false;
class LineDouble extends Element{constructor(options){super("google-line");Object.assign(this,options);if(modernPath)this.path=[];}}
class PinDouble extends Element{constructor(options){super("google-pin");Object.assign(this,options);}}
window.google={maps:{importLibrary:async name=>name==="marker"?{PinElement:PinDouble}:{Map3DElement:GoogleMapDouble,MarkerElement:CustomMarkerDouble,Marker3DElement:MarkerDouble,Polyline3DElement:LineDouble}}};
const gOptions={...options,settings:{maps:[{name:"Google 3D",type:"google",api_key:"test-key"}]},samples:[samples[0],samples[1],samples[2],samples[8],samples[9],samples[10]].map((p,i)=>[...p,null,null,null,[null,i<3?1:2]])};
const gClose=await openReplay(parent,gOptions);await new Promise(r=>setImmediate(r));
const source=elements().find(x=>x.tag==="select"&&x.children.some(y=>y.textContent==="Google 3D"));
source.value="1";await source.onchange();
const g=elements().find(x=>x instanceof GoogleMapDouble);
assert.ok(g);
const googleVideo=elements().find(x=>x.tag==="button"&&x.textContent==="Export video");
assert.equal(googleVideo.disabled,true);
const before=downloads.length;googleVideo.onclick();assert.equal(downloads.length,before);
const earthLink=elements().find(x=>x.tag==="a"&&x.textContent==="Open Earth Studio");assert.equal(earthLink.href,"https://earth.google.com/studio/");
const earthButton=elements().find(x=>x.tag==="button"&&x.textContent==="Earth Studio · KML");assert.equal(earthButton.disabled,false);earthButton.onclick();
assert.match(downloads.at(-1),/_ES\.kml$/);assert.equal(blobs.at(-1).type,"application/vnd.google-earth.kml+xml");
const kml=await blobs.at(-1).text();assert.equal((kml.match(/<LineString>/g)||[]).length,2);assert.ok(!kml.includes("test-key"));assert.ok(kml.includes("90.0 km/h")||kml.includes("200 m"));
elements().find(x=>x.tag==="button"&&x.textContent==="Smooth flyover").onclick();
const seek=elements().find(x=>x.tag==="input"&&x.type==="range"&&x.max===100);
const marker=()=>g.children.find(x=>x instanceof MarkerDouble&&x.zIndex===1000);
const first=marker();assert.ok(first);seek.value=100;seek.oninput();assert.ok(g.children.some(n=>n instanceof CustomMarkerDouble&&n.children[0]?.innerHTML.includes("200")));seek.value=0;seek.oninput();
assert.equal(byLabel("Follow").checked,true);
assert.equal(byLabel("Reveal route progressively").checked,true);
byLabel("Show highlights").checked=false;byLabel("Show highlights").onchange();
seek.value=15;seek.oninput();
assert.equal(marker(),first);
assert.ok(Math.abs(first.position.lng-14.015)<1e-8);
assert.equal(g.center.altitude,115);
const line=()=>g.children.find(n=>n instanceof LineDouble);
assert.equal(line().drawsOccludedSegments,true);
assert.equal(line().altitudeMode,"CLAMP_TO_GROUND");
assert.ok(Math.abs(line().coordinates.at(-1).lng-first.position.lng)<1e-8);
const oldLine=line();g.handlers["gmp-steadychange"]({isSteady:true});assert.equal(line(),oldLine);
assert.equal(g.handlers["gmp-steadychange"],undefined);
const savedCenter=g.center;
byLabel("Follow").checked=false;byLabel("Follow").onchange();
seek.value=20;seek.oninput();
assert.equal(g.center,savedCenter);
assert.ok(Math.abs(marker().position.lng-14.02)<1e-8);
seek.value=50;seek.oninput();assert.equal(marker(),undefined);
seek.value=90;seek.oninput();assert.ok(marker());
// Přepnout na MapLibre a zpět uprostřed jízdy: nový Google engine (path API)
// obnoví přesný průběh a zachová oddělené GPS segmenty.
source.value="0";await source.onchange();await new Promise(r=>setImmediate(r));
modernPath=true;source.value="1";await source.onchange();
const newMap=elements().find(x=>x instanceof GoogleMapDouble);
const lines=()=>newMap.children.filter(n=>n instanceof LineDouble);
assert.equal(lines().length,2);
assert.ok(lines().every(n=>n.drawsOccludedSegments&&Array.isArray(n.path)&&!n.coordinates));
assert.ok(Math.abs(lines().at(-1).path.at(-1).lng-14.09)<1e-8);
seek.value=15;seek.oninput();assert.equal(lines().length,1);assert.ok(Math.abs(lines()[0].path.at(-1).lng-14.015)<1e-8);
seek.value=50;seek.oninput();assert.equal(lines().length,1);assert.ok(Math.abs(lines()[0].path.at(-1).lng-14.02)<1e-8);
gClose();assert.equal(parent.children.length,0);
console.log("PASS Google 3D: both path APIs, occluded lines, switch maps mid-ride, seek, GPS gaps, camera and export lock.");

// Chybějící Mini se nevykreslí a zůstane uložené pro další jízdu.
const missing=await openReplay(parent,{...options,series:{height:options.series.height}});await new Promise(r=>setImmediate(r));
assert.equal(elements().filter(x=>x.className==="ws-minirow").length,1);
assert.ok(JSON.parse(storage["wondershift-replay3d-v1"]).mini.some(m=>m.key==="speed_auto"));
missing();

// Slow network: advance to the next visible scene, freeze and pause encoding
// until it loads, resume without a timeline jump; fail on persistent missing tiles.
storage["wondershift-replay3d-v1"]=JSON.stringify({source:"OpenFreeMap",rate:"1",camera:"follow",follow:true});
const slowClose=await openReplay(parent,options);await new Promise(r=>setImmediate(r));
const slowMap=maps.at(-1);let tiles=true;
slowMap.areTilesLoaded=()=>tiles;
const originalRecorder=window.MediaRecorder;let currentRecorder;
window.MediaRecorder=class extends originalRecorder{
 constructor(...args){super(...args);currentRecorder=this;this.pauses=0;this.resumes=0;}
 pause(){this.pauses++;this.state="paused";}
 resume(){this.resumes++;this.state="recording";}
};
const slowVideo=elements().find(x=>x.tag==="button"&&x.textContent==="Export video");
elements().find(x=>x.tag==="select"&&x.children.some(y=>y.textContent==="25 FPS")).value="25";
elements().find(x=>x.tag==="select"&&x.children.some(y=>y.textContent==="720p")).value="720";
const slowSlider=elements().find(x=>x.tag==="input"&&x.type==="range"&&x.max===100);
const nextFrame=now=>{const [key,cb]=Array.from(frames.entries()).at(-1);frames.delete(key);cb(now);};
await slowVideo.onclick();
let now=performance.now()+50;nextFrame(now);
tiles=false;nextFrame(now+=50);const frozen=Number(slowSlider.value);assert.equal(currentRecorder.pauses,1);
nextFrame(now+=3000);assert.equal(Number(slowSlider.value),frozen);
tiles=true;nextFrame(now+=50);nextFrame(now+=50);assert.equal(currentRecorder.resumes,1);assert.equal(Number(slowSlider.value),frozen);
nextFrame(now+=50);assert.ok(Number(slowSlider.value)>frozen&&Number(slowSlider.value)<frozen+.2);
tiles=false;nextFrame(now+=50);const oldCount=downloads.length;
nextFrame(now+=16000);assert.equal(downloads.length,oldCount);assert.equal(slowVideo.textContent,"Export video");
slowClose();window.MediaRecorder=originalRecorder;
console.log("PASS export waits for visible tiles, no time jump, timeout discards incomplete video.");
