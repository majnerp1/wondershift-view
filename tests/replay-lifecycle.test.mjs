import assert from "node:assert/strict";
const elements=new Map(),storage={};
class Element {
  isConnected=true;children=[];style={};value="";textContent="";
  append(n){this.children.push(n);}
  after(n){this.next=n;}
  setAttribute(){}
  addEventListener(){}
  querySelectorAll(){return [];}
}
globalThis.HTMLElement=Element;
globalThis.customElements={get:x=>elements.get(x),define:(x,cls)=>elements.set(x,cls)};
globalThis.window={};
globalThis.document={createElement:()=>new Element()};
globalThis.localStorage={getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v};
await import("../custom_components/wondershift_view/frontend/wondershift-view-card.js");
const Card=elements.get("wondershift-view-card"),current="sensor.wondershift_view_vybrana_jizda",catalog="sensor.wondershift_view_kniha_jizd";
const ride=(id,n=1)=>({state:id,attributes:{summary:{start_at:"2026-12-27T12:00:00Z",duration_s:60},route_points:[[14,50,"2026-12-27T12:00:00Z",n]]}});
const ha=(state,profiles={profiles:[],overrides:{}})=>({states:{[current]:state,[catalog]:{attributes:{vehicle_profiles:profiles}}}});
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const card=new Card();card.config={mode:"detail"};card.settingsRequested=true;card.body=new Element();let renders=0,closes=0;
card.render=()=>{renders++;card.disposeReplays();};
const r=ride("A");card.hass=ha(r);assert.equal(renders,1);
// HA can replace entities or profile objects even with unchanged values.
card.hass=ha(structuredClone(r));assert.equal(renders,1);
// A real 2D replay instance (DOM stub) must survive state refresh.
const map=new Element(),panel=new Element();
card.replay(map,panel,r.attributes.summary,r.attributes.route_points,{},()=>[]);
const play=map.next.children[0].children[0];play.onclick();
assert.equal(card.replay2dPlaying,true);
card.hass=ha(ride("A",2));card.hass=ha(ride("A",3));assert.equal(renders,1);
assert.equal(card.state.attributes.route_points[0][3],1);
play.onclick();await tick();
assert.equal(renders,2);assert.equal(card.state.attributes.route_points[0][3],3);
// Simulated active 3D overlay, including a temporarily unavailable entity.
card.replay3dSession={close:()=>closes++};
card.hass=ha({state:"unavailable",attributes:{}});assert.equal(renders,2);assert.equal(closes,0);
card.hass=ha(ride("A",4));assert.equal(closes,0);
card.hass=ha(ride("B",5));assert.equal(renders,3);assert.equal(closes,1);assert.equal(card.state.state,"B");
// After manual close, load only the latest deferred data.
card.replay3dSession={close:()=>closes++};card.hass=ha(ride("B",6));assert.equal(renders,3);
card.disposeReplays();card.flushReplayRefresh();await tick();assert.equal(renders,4);assert.equal(card.state.attributes.route_points[0][3],6);
// Delayed settings response is also deferred.
let settle;card.settingsRequested=false;
const latest=ha(ride("B",6));latest.callWS=()=>new Promise(r=>settle=r);
card.replay3dSession={close:()=>closes++};card.hass=latest;settle({maps:[]});await tick();assert.equal(renders,4);
card.disposeReplays();card.flushReplayRefresh();await tick();assert.equal(renders,5);assert.deepEqual(card.settings,{maps:[]});
// Race: importing the 3D module then selecting another ride must not attach old overlay.
const button=new Element();const opening=card.openRideReplay(button,{});
assert.ok(card.replay3dSession);card.hass=ha(ride("C"));await opening;
assert.equal(card.replay3dSession,null);assert.equal(card.state.state,"C");
card.disconnectedCallback();assert.equal(card.replayBusy(),false);
console.log("PASS replay lifecycle: identical state, active 2D/3D, deferred latest data, transient unavailability, settings, new ride and async open race.");
