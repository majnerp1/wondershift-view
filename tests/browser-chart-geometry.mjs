// Volitelná skutečná Chromium regrese; vyžaduje playwright a chromium.
// Spouští vlastní lokální server pouze pro frontend, bez HA a soukromých dat.
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createRequire} from "node:module";
const {chromium}=createRequire(import.meta.url)("playwright");
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../custom_components/wondershift_view/frontend");
const server=http.createServer(async(req,res)=>{
  try{
    if(req.url==="/"){res.setHeader("Content-Type","text/html");return res.end('<div id="panel" style="width:320px"></div>');}
    const file=path.join(root,path.basename(new URL(req.url,"http://localhost").pathname));
    res.setHeader("Content-Type","text/javascript");res.end(await fs.readFile(file));
  }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
 const page=await browser.newPage({viewport:{width:400,height:800}});
 await page.goto("http://127.0.0.1:"+server.address().port);
 await page.evaluate(async()=>{
  await import("/wondershift-view-card.js");
  const {layoutChart,chartDistance,positionChartCursor}=await import("/analysis-layout.js");
  const card=new (customElements.get("wondershift-view-card"))();
  const panel=document.querySelector("#panel"),duration=17162;
  // 4177 syntetických časových vzorků: shodný rozsah jako regresní hlášení,
  // bez skutečné trasy, polohy či sportovních hodnot uživatele.
  const data=Array.from({length:4177},(_,i)=>[i*duration/4176,i*8870.38/4176]);
  const distance=chartDistance({duration_s:duration,distance_source:"GPS"},null,{total:8870.38,atDistance:t=>t/duration*8870.38,atTime:d=>d/8870.38*duration});
  window.check=(width,axis)=>{
   panel.style.width=width+"px";
   card.drawGraphs(panel,{distance:data},{duration_s:duration},[["distance","Distance","m"]],t=>window.seek=t,axis?distance:null);
   const svg=panel.querySelector("svg"),plot=svg.querySelector("svg"),line=plot.querySelector("polyline");
   const bounds=plot.getBoundingClientRect(),outer=svg.getBoundingClientRect();
   const last=line.points.getItem(line.points.numberOfItems-1);
   const event=new MouseEvent("click",{clientX:bounds.right+1,clientY:bounds.top+5});plot.dispatchEvent(event);
   return {count:line.points.numberOfItems,last:last.x,right:bounds.right,outer:outer.right,seek:window.seek,span:bounds.width};
  };
  // Ověření skutečných CSS rozměrů s dlouhým nativním selectem mapy,
  // bez načítání mapových dlaždic; stejný renderMap a CSS jako v HA.
  window.uiCheck=async width=>{
   const ui=new (customElements.get("wondershift-view-card"))();
   ui.style.cssText=`display:block;width:${width}px`;document.body.append(ui);
   ui.setConfig({mode:"detail",map_card:{base_maps:[{name:"Velmi dlouhé jméno mapového podkladu pro regresi",url:"https://example.invalid/{z}/{x}/{y}.png",infourl:"https://example.invalid",attribution:"Test"}]}});
   ui._hass={states:{},language:"cs"};
   if(!customElements.get("map-card"))customElements.define("map-card",class extends HTMLElement {});
   window.loadCardHelpers=async()=>({createCardElement:()=>document.createElement("map-card")});
   const map=document.createElement("div");map.className="analysis-map";ui.body.append(map);
   await ui.renderMap(map,[{points:[[0,0],[1,1]],color:"#0277bd"}],[],[],[],false,{color:"#0277bd",change(){}});
   // Stejný test šířky i pro Knihu jízd bez volby barvy.
   const list=document.createElement("div");list.className="analysis-map";ui.body.append(list);
   await ui.renderMap(list,[{points:[[0,0],[1,1]],color:"#ff0000"}],[],[]);
   const graph=document.createElement("div");ui.body.append(graph);
   const summary={start_at:"2027-01-01T10:00:00Z",duration_s:100};
   const vals={speed_auto:[[0,1],[20,123.4]],can:[[0,1]]};
   const chosen=()=>[["speed_auto","Speed CAN / GPS","km/h"]];
   ui.drawGraphs(graph,vals,summary,chosen(),()=>{});
   const open=document.createElement("button");open.textContent="3D Replay";
   const seek=ui.replay(map,graph,summary,[],vals,chosen,null,open);
   const pill=graph.querySelector("[data-cursor-label]");
   const geom=()=>[...pill.children].map(n=>[n.getAttribute("x"),n.getAttribute("width"),n.getAttribute("font-size")]);
   const before=JSON.stringify(geom());seek(100);
   const stable=before===JSON.stringify(geom());
   const body=ui.body.getBoundingClientRect();
   const within=[...ui.body.querySelectorAll(".analysis-map-controls,.analysis-map-header,.route-colors,.analysis-map-controls select,.replay-controls,.replay-mode,.replay-seek,.replay-values")].every(e=>{const r=e.getBoundingClientRect();return r.left>=body.left-.5&&r.right<=body.right+.5&&e.scrollWidth<=e.clientWidth+1;});
   const arranged=open.parentElement.classList.contains("replay-mode")&&ui.body.querySelector(".replay-clock").parentElement.classList.contains("replay-seek");
   ui.replayStop();ui.remove();return {within,stable,arranged};
  };
  window.resizeCheck=width=>{
   panel.style.width=width+"px";const svg=panel.querySelector("svg");layoutChart(svg,width);
   const outer=svg.getBoundingClientRect(),plot=svg.querySelector("svg").getBoundingClientRect();
   return outer.right-plot.right;
  };
 });
 for(const width of [280,320,680,1000])for(const axis of [false,true]){
  const r=await page.evaluate(([w,a])=>window.check(w,a),[width,axis]);
  assert.equal(r.count,4177);assert.equal(r.last,1000);assert.ok(Math.abs(r.outer-r.right-18)<1);
  assert.ok(Math.abs(r.seek-17162)<1);assert.ok(r.span>0);
 }
 assert.ok(Math.abs(await page.evaluate(()=>window.resizeCheck(320))-18)<1);
 assert.ok(Math.abs(await page.evaluate(()=>window.resizeCheck(680))-18)<1);
 for(const width of [280,320,500,680]){const r=await page.evaluate(w=>window.uiCheck(w),width);assert.ok(r.within&&r.stable&&r.arranged,JSON.stringify(r));}
 console.log("PASS Chromium: 4177 vertices, complete plot, endpoint seek, time/distance, widths 280–1000 px and resize.");
}finally{await browser?.close();server.close();}
