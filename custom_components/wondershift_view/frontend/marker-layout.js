/** Rozmístění v obrazových souřadnicích: stejný výchozí odstup od bodu,
 * přednostně vedle sebe; další řada jen při nedostatku místa. */
export function placeCallouts(items,width,height,{gap=22,padding=3,clearance=5,blocked=[]}={}){
  const occupied=[...blocked];
  const overlaps=r=>occupied.some(o=>r.x<o.x+o.w+clearance&&r.x+r.w+clearance>o.x&&r.y<o.y+o.h+clearance&&r.y+r.h+clearance>o.y);
  const placements=items.map(({x,y,w,h})=>{
    if(![x,y,w,h].every(Number.isFinite)||w+2*padding>width||h+2*padding>height)return null;
    if(x<0||x>width||y<0||y>height)return null;
    const clamp=v=>Math.max(padding+w/2,Math.min(width-padding-w/2,v));
    const maxRows=Math.ceil(height/(h+clearance)),maxCols=Math.ceil(width/(w+clearance));
    for(let row=0;row<maxRows;row++){
      for(const side of [-1,1]){
        const edge=y+side*(gap+row*(h+clearance));
        const top=side<0?edge-h:edge;
        if(top<padding||top+h>height-padding)continue;
        for(let col=0;col<=maxCols;col++){
          for(const direction of col===0?[0]:[-1,1]){
            const cx=clamp(x+direction*col*(w+clearance));
            const r={x:cx-w/2,y:top,w,h};
            if(overlaps(r))continue;
            occupied.push(r);
            return {cx,top,edge,points:[[x,y],[x,edge],[cx,edge]],rect:r};
          }
        }
      }
    }
    return null;
  });
  // Skupiny jen u skutečně blízkých bodů a na stejné straně trasy.
  // Původní GPS kotvy a hit-test zůstávají beze změny.
  const groups=[];
  placements.forEach((p,i)=>{
    if(!p)return;
    const [x,y]=p.points[0],side=Math.sign(p.edge-y);
    const group=groups.find(g=>g.side===side&&Math.hypot(x-g.x,y-g.y)<=Math.min(items[i].w*.4,18)&&Math.abs(p.edge-g.edge)<=Math.min(items[i].w*.4,18));
    if(group)group.indices.push(i);
    else groups.push({x,y,side,edge:p.edge,indices:[i]});
  });
  for(const g of groups){
    if(g.indices.length<2)continue;
    const members=g.indices.map(i=>placements[i]);
    const xc=members.reduce((n,p)=>n+p.points[0][0],0)/members.length;
    const from=g.side<0?Math.min(...members.map(p=>p.points[0][1])):Math.max(...members.map(p=>p.points[0][1]));
    const to=g.side<0?Math.max(...members.map(p=>p.edge)):Math.min(...members.map(p=>p.edge));
    members.forEach((p,i)=>{
      p.leaderColor="#667680";
      p.leaderPaths=[[p.points[0],[xc,from]],[[xc,to],[p.cx,to],[p.cx,p.edge]]];
      if(i===0)p.leaderPaths.unshift([[xc,from],[xc,to]]);
    });
  }
  return placements;
}
export function paintCallout(ctx,placement,color,weight=1.5){
  const [[x,y]]=placement.points;
  ctx.save();ctx.strokeStyle=placement.leaderColor||color;ctx.fillStyle=color;ctx.lineWidth=weight;
  for(const [[a,b],...rest] of placement.leaderPaths||[placement.points]){
    ctx.beginPath();ctx.moveTo(a,b);for(const [xx,yy] of rest)ctx.lineTo(xx,yy);ctx.stroke();
  }
  ctx.beginPath();ctx.arc(x,y,Math.max(2,weight*1.35),0,Math.PI*2);ctx.fill();ctx.restore();
}
