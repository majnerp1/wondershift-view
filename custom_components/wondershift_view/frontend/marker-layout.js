/** Rozmístění v obrazových souřadnicích: stejný výchozí odstup od bodu,
 * přednostně vedle sebe; další řada jen při nedostatku místa. */
export function placeCallouts(items,width,height,{gap=22,padding=3,clearance=5,blocked=[]}={}){
  const occupied=[...blocked];
  const overlaps=r=>occupied.some(o=>r.x<o.x+o.w+clearance&&r.x+r.w+clearance>o.x&&r.y<o.y+o.h+clearance&&r.y+r.h+clearance>o.y);
  return items.map(({x,y,w,h})=>{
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
}
export function paintCallout(ctx,placement,color,weight=1.5){
  const [[x,y],...rest]=placement.points;
  ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=weight;
  ctx.beginPath();ctx.moveTo(x,y);for(const [xx,yy] of rest)ctx.lineTo(xx,yy);ctx.stroke();
  ctx.beginPath();ctx.arc(x,y,Math.max(2,weight*1.35),0,Math.PI*2);ctx.fill();ctx.restore();
}
