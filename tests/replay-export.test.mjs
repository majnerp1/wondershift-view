import assert from "node:assert/strict";
import {rideExportStem,nextExportName,videoMimeCandidates,startVideoRecorder,videoExtension,earthStudioKml} from "../custom_components/wondershift_view/frontend/replay3d.js";
const date=new Date(2026,11,25,16,22,59).getTime(),saved={};
const storage={getItem:k=>saved[k],setItem:(k,v)=>saved[k]=v};
assert.equal(rideExportStem(date),"20261225_162259");
assert.equal(nextExportName(date,"3D","mp4",storage),"20261225_162259_3D.mp4");
assert.equal(nextExportName(date,"3D","mp4",storage),"20261225_162259_3D_02.mp4");
assert.equal(nextExportName(date,"3D","webm",storage),"20261225_162259_3D.webm");
assert.equal(nextExportName(date,"ES","kml",storage),"20261225_162259_ES.kml");
assert.equal(rideExportStem(NaN),"WonderShift");
const all={isTypeSupported:()=>true};
assert.match(videoMimeCandidates(all)[0],/^video\/mp4;codecs=avc1/);
assert.ok(videoMimeCandidates(all,"webm").every(m=>m.startsWith("video/webm")));
const webmOnly={isTypeSupported:m=>m.startsWith("video/webm")};
assert.equal(videoMimeCandidates(webmOnly)[0],"video/webm;codecs=vp8");
assert.deepEqual(videoMimeCandidates(webmOnly,"mp4"),[]);
assert.deepEqual(videoMimeCandidates(undefined),[]);
const attempts=[];
class Recorder{
 static isTypeSupported(){return true;}
 constructor(stream,{mimeType}){this.mimeType=mimeType;this.state="inactive";attempts.push(mimeType);if(mimeType.includes("42E028"))throw Error("unsupported");}
 start(){if(this.mimeType.startsWith("video/mp4"))throw Error("encoder unavailable");this.state="recording";}
}
const result=startVideoRecorder(Recorder,{},"auto");
assert.match(result.mime,/^video\/webm/);
assert.ok(attempts.slice(0,3).every(m=>m.startsWith("video/mp4")));
assert.throws(()=>startVideoRecorder(Recorder,{},"mp4"));
assert.equal(videoExtension("video/mp4;codecs=avc1"),"mp4");
assert.equal(videoExtension("video/webm;codecs=vp8"),"webm");
assert.equal(videoExtension("video/unknown"),null);
const xml=earthStudioKml([[[0,14,50],[1,14.1,50.1]],[[120,14.2,50.2],[121,14.3,50.3]]],"A&B",["Start","Cíl"]);
assert.equal((xml.match(/<LineString>/g)||[]).length,2);
assert.ok(xml.includes("14,50 14.1,50.1")&&xml.includes("14.2,50.2 14.3,50.3"));
assert.ok(xml.includes("A&amp;B")&&xml.includes("Cíl"));
assert.equal((xml.match(/<Point>/g)||[]).length,2);
assert.ok(!/https?:\/\//.test(xml.replace("http://www.opengis.net/kml/2.2","")));
assert.equal(earthStudioKml([]),null);
const marked=earthStudioKml([[[0,14,50],[1,14.1,50.1]]],"ride",["Start","Cíl"],[{coord:[14,50],label:"Max. SPD · 92,2 km/h"},{coord:[999,50],label:"INVALID"},{coord:[14.1,50.1],label:"ABS & event",time:1}],Date.parse("2026-12-25T10:00:00Z"));
assert.ok(marked.includes("Max. SPD · 92,2 km/h")&&marked.includes("ABS &amp; event"));
assert.equal((marked.match(/<Point>/g)||[]).length,4);assert.ok(!marked.includes("INVALID"));assert.ok(marked.includes("2026-12-25T10:00:01.000Z"));
const invalid=earthStudioKml([[[0,14,50],[1,14.1,50.1],[2,999,50],[3,15,51],[4,15.1,51.1]]]);
assert.equal((invalid.match(/<LineString>/g)||[]).length,2);
assert.ok(!invalid.includes("999"));
console.log("PASS export filenames, encoder negotiation/fallback, MIME extensions, KML route separation and no external content.");
const {exportTrack}=await import("../custom_components/wondershift_view/frontend/ride-export.js");
const note={type:"Feature",geometry:{type:"Point",coordinates:[14,50]},properties:{kind:"note",Název:"Tank & <oběd>",Poznámka:"Test",Čas:"2026-01-01T10:00:00Z"}};
const geo=JSON.parse(await exportTrack("geojson",[],[],"ride",[note]).text());
assert.deepEqual(geo.features,[note]);
const gpx=await exportTrack("gpx",[],[],"ride",[note]).text();
assert.match(gpx,/<wpt lat="50" lon="14">/);assert.match(gpx,/Tank &amp; &lt;oběd&gt;/);
const {namedHaDownload}=await import("../custom_components/wondershift_view/frontend/ride-export.js");
const path="/api/wondershift_view/export_download/"+"ab".repeat(16);
const stageBlob=new Blob(["{}"],{type:"application/geo+json"});
const call=[];
const hass={user:{is_admin:true},fetchWithAuth:async (url,options)=>{
 call.push([url,options]);return {ok:true,json:async()=>({path})};
},callWS:async v=>{call.push(v);return {path:path+"?authSig=example"};}};
assert.equal(await namedHaDownload(hass,stageBlob,"20261227_181800_RIDE.geojson","https://ha.example"),"https://ha.example"+path+"?authSig=example");
assert.equal(call[0][1].body,stageBlob);
assert.equal(call[0][1].headers["Content-Type"],"application/geo+json");
assert.deepEqual(call[1],{type:"auth/sign_path",path,expires:60});
await assert.rejects(namedHaDownload({...hass,callWS:async()=>({path:"https://other.example"+path+"?authSig=example"})},stageBlob,"x.geojson","https://ha.example"));
await assert.rejects(namedHaDownload({...hass,user:{is_admin:false}},stageBlob,"x.geojson","https://ha.example"));
