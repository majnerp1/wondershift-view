import assert from "node:assert/strict";
import {abbreviation,extremeStyle,extremeSvg,customMarkerKind,eventKey,markerValue,badgeHeight,pairLapNotes,mergeLapMarkers} from "../custom_components/wondershift_view/frontend/extreme-markers.js";
import makePlugin from "../custom_components/wondershift_view/frontend/route-point-tooltip.js";
import {highlights} from "../custom_components/wondershift_view/frontend/replay-scenes.js";
assert.equal(abbreviation("max_param:fit:heart_rate"),"HR");
assert.equal(abbreviation("min_param:moto:LEAN_DEG"),"LEAN");
assert.equal(abbreviation("max_elevation"),"ALT");
assert.equal(abbreviation("max_speed_gps"),"GPS");
assert.equal(abbreviation("max_speed_can"),"CAN");
assert.equal(abbreviation("max_param:dbc:Coolant"),"COOL");
const high=extremeStyle("max_elevation"),low=extremeStyle("min_elevation"),abs=extremeStyle("abs");
assert.equal(high.edge,"max");assert.equal(low.edge,"min");assert.equal(abs.edge,"event");
assert.notEqual(high.color,low.color);assert.ok(customMarkerKind("abs"));assert.ok(eventKey("moto:ABS_INTERVENTION"));
assert.match(extremeSvg(high),/M15 9/);assert.match(extremeSvg(low),/M15 27/);
assert.ok(!extremeSvg(abs).includes("<path"));assert.match(extremeSvg(abs),/>ABS<\/text>/);
assert.ok(!extremeSvg(extremeStyle("max_param:dbc:<script>")).includes("<script>"));
const marks=highlights({height:[[0,100],[10,200],[20,90]]},[[[0,14,50],[20,14.2,50.2]]],["height","@min:height"]);
assert.deepEqual(marks.map(m=>[m.key,m.value,m.time]),[["height",200,10],["@min:height",90,20]]);
// Plugin v režimu Leaflet: dva extrémy na shodném místě mají různý vizuální posun a vlastní popisek.
const layers=[];
class Marker{
 constructor(position,options){this.position=position;this.options=options;}
 addTo(){layers.push(this);return this;}
 bindTooltip(label,options){this.tip=label;this.tipOptions=options;return this;}
 getTooltip(){return this.tip;}
 getLatLng(){return {equals:()=>true};}
 on(){}
 remove(){this.removed=true;}
}
const L={divIcon:o=>o,marker:(p,o)=>new Marker(p,o),polyline:(p,o)=>new Marker(p,o),circleMarker:(p,o)=>new Marker(p,o),Marker,tooltip:()=>({remove(){}})};
globalThis.document={createElement:()=>({textContent:""})};
globalThis.CustomEvent=class{};
const handlers={};
const map={getSize:()=>({x:360,y:300}),latLngToContainerPoint:()=>({x:180,y:150}),containerPointToLatLng:p=>p,getContainer:()=>({addEventListener(){},removeEventListener(){},dispatchEvent(){}}),eachLayer(){},on(event,fn,ctx){handlers[event]=()=>fn.call(ctx);},off(){}};
const Plugin=makePlugin(L,class{constructor(map){this.map=map;}});
const plugin=new Plugin(map,"test",{extremeMarkers:[{lat:50,lon:14,style:high,value:{number:"305",unit:"m"},label:"max ALT"},{lat:50,lon:14,style:abs,label:"ABS"}]});
plugin.renderMap();
const badges=layers.filter(m=>m.options.icon);
assert.equal(badges.length,2);
assert.notEqual(badges[0].options.icon.iconAnchor[0],badges[1].options.icon.iconAnchor[0]);
assert.equal(badges[0].tip.textContent,"max ALT");assert.equal(badges[0].options.icon.iconSize[1],62);assert.match(badges[0].options.icon.html,/305/);assert.equal(badges[1].options.icon.iconSize[1],36);
assert.equal(badges[1].tip.textContent,"ABS");
assert.equal(layers.filter(m=>m.options.radius===2.5).length,2);
assert.equal(layers.filter(m=>m.options.color==="#667680"&&Array.isArray(m.position[0])).length,5);
const count=layers.length;
handlers["zoomend moveend resize"]();assert.equal(layers.length,count*2);assert.ok(layers.slice(0,count).every(m=>m.removed));
plugin.destroy();assert.ok(layers.every(m=>m.removed));
console.log("PASS extrema styles, safe abbreviations, distinct colors, ABS event, min selection, Leaflet markers and cleanup.");

const value=markerValue({kind:"max_elevation",Hodnota:"305.6 m"});
assert.deepEqual(value,{number:"305.6",unit:"m"});
assert.equal(markerValue({kind:"abs",Hodnota:"1"}),null);
assert.equal(badgeHeight(value),62);
assert.match(extremeSvg(high,value),/305.6/);
assert.match(extremeSvg(high,value),/y="18" dominant-baseline="central"/);
assert.match(extremeSvg(low,value),/y="18" dominant-baseline="central"/);
assert.ok(!extremeSvg(abs,value).includes("<rect"));

const {exportMapImage}=await import("../custom_components/wondershift_view/frontend/ride-export.js");
const texts=[];const noop=()=>{};
globalThis.document={createElement:()=>({getContext:()=>({scale:noop,fillRect:noop,beginPath:noop,moveTo:noop,lineTo:noop,stroke:noop,save:noop,restore:noop,translate:noop,arc:noop,fill:noop,closePath:noop,roundRect:noop,fillText:v=>texts.push(v),measureText:v=>({width:v.length*7})})})};
const fixture={geometry:{coordinates:[14,50]},properties:{kind:"max_elevation",Název:"Max. výška",Hodnota:"305.6 m"}};
const canvas=await exportMapImage(null,[],[fixture],[],{width:360,height:300,point:()=>({x:180,y:150})});
assert.ok(texts.includes("305.6")&&texts.includes("m"));
assert.equal(canvas.wondershiftNeedsLegend,false);
const cramped=await exportMapImage(null,[],Array(100).fill(fixture),[],{width:120,height:120,point:()=>({x:60,y:40})});
assert.equal(cramped.wondershiftNeedsLegend,true);
console.log("PASS printed marker values and collision fallback.");

// Opakovaná poloha sama o sobě není identita; zdroje a čas LAP rozhodují.
const lap=(source,time)=>({geometry:{coordinates:[14,50]},properties:{kind:"lap",point_ref:[source,0,1],lap_time:time}});
const note=(source,time)=>({geometry:{coordinates:[14,50]},properties:{kind:"note",point_ref:[source,0,1],lap_time:time,note_id:source,Hodnota:"Pauza",Poznámka:"Text"}});
const l1=lap("a","12:00"),l2=lap("b","12:01"),n1=note("a","12:00"),n2=note("b","12:01");
const all=[l1,l2,n1,n2];const pairs=pairLapNotes(all);assert.equal(pairs.size,2);
assert.equal(mergeLapMarkers(all,pairs).length,2);assert.equal(mergeLapMarkers(all,pairs)[0].properties.Poznámka,"Text");
assert.equal(mergeLapMarkers([n1],pairs)[0],n1);assert.equal(mergeLapMarkers([l1],pairs)[0],l1);
assert.equal(pairLapNotes([l1,lap("a","12:02"),note("a",null)]).size,0);
const {exportTrack}=await import("../custom_components/wondershift_view/frontend/ride-export.js");
const gpx=await exportTrack("gpx",[],[],"Jízda",mergeLapMarkers(all,pairs)).text();assert.match(gpx,/LAP · Pauza|lap · Pauza/i);assert.match(gpx,/<desc>Text<\/desc>/);
const geo=JSON.parse(await exportTrack("geojson",[],[],"Jízda",mergeLapMarkers(all,pairs)).text());assert.equal(geo.features.length,2);assert.equal(geo.features[0].properties.point_ref,undefined);
