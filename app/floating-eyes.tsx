"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";

const assets = ["blue-1", "green-1", "yellow-1", "red-1", "blue-3", "uncolored-2", "green-3", "blue-5", "yellow-3", "red-3", "uncolored-4", "green-5"];
const sizes = [46, 72, 54, 88, 40, 62, 50, 78, 44, 66, 38, 58];
const visitEyes: { popped: number[]; positions: Record<number,{x:number;y:number}> } = { popped: [], positions: {} };
export function FloatingEyes() {
  const nodes = useRef<Array<HTMLButtonElement | null>>([]);
  const [popped, setPopped] = useState<number[]>(visitEyes.popped);
  const previouslyPopped = useRef([...visitEyes.popped]);
  const hammer = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const eyes = assets.map((_, i) => {
      const w=Math.max(0,innerWidth-sizes[i]),h=Math.max(0,innerHeight-sizes[i]);
      const side=i%4,depth=8+Math.random()*25;
      return { x:side===0?depth:side===1?w-depth:Math.random()*w, y:side===2?depth:side===3?h-depth:Math.random()*h, vx:(Math.random()-.5)*90, vy:(Math.random()-.5)*90, turn:Math.random()*Math.PI*2, bounce:0, maxSpeed:35+(i*29%76) };
    });
    let frame=0,last=0;
    const draw=(time:number)=>{
      const dt=last?Math.min((time-last)/1000,.04):0;last=time;
      eyes.forEach((eye,i)=>{
        const node=nodes.current[i];if(!node||node.disabled)return;
        const size=node.offsetWidth,w=Math.max(0,innerWidth-size),h=Math.max(0,innerHeight-size);
        eye.turn+=dt*(.7+i*.13);
        // Soft attraction to the nearest edge, without fixed tracks.
        const distances=[eye.x,w-eye.x,eye.y,h-eye.y];
        const edge=distances.indexOf(Math.min(...distances));
        const band=Math.min(210,innerWidth*.20,innerHeight*.24);
        // A broad, soft peripheral zone rather than a sticky edge track.
        const force=Math.max(0,Math.min(...distances)-band*.65)*.65;
        eye.vx+=(Math.sin(eye.turn)*30+(edge===0?-force:edge===1?force:0))*dt;
        eye.vy+=(Math.cos(eye.turn*1.23)*30+(edge===2?-force:edge===3?force:0))*dt;
        const speed=Math.hypot(eye.vx,eye.vy);
        if(speed>eye.maxSpeed){eye.vx*=eye.maxSpeed/speed;eye.vy*=eye.maxSpeed/speed}
        eye.x+=reduced?0:eye.vx*dt;eye.y+=reduced?0:eye.vy*dt;
        let hit=false;
        const kick=eye.maxSpeed*(.7+Math.random()*.3);
        if(eye.x<0){eye.x=0;eye.vx=kick;eye.vy+=(Math.random()-.5)*40;hit=true}
        if(eye.x>w){eye.x=w;eye.vx=-kick;eye.vy+=(Math.random()-.5)*40;hit=true}
        if(eye.y<0){eye.y=0;eye.vy=kick;eye.vx+=(Math.random()-.5)*40;hit=true}
        if(eye.y>h){eye.y=h;eye.vy=-kick;eye.vx+=(Math.random()-.5)*40;hit=true}
        if(hit)eye.bounce=1;
        eye.bounce=Math.max(0,eye.bounce-dt*3);
        node.style.transform=`translate3d(${eye.x}px,${eye.y}px,0) scale(${1+eye.bounce*.12},${1-eye.bounce*.12})`;
      });
      if(!reduced)frame=requestAnimationFrame(draw);
    };
    nodes.current.forEach((node,i)=>{const pos=visitEyes.positions[i];if(node&&pos&&visitEyes.popped.includes(i))node.style.transform=`translate3d(${pos.x}px,${pos.y}px,0)`});
    frame=requestAnimationFrame(draw);return()=>cancelAnimationFrame(frame);
  },[]);
  return <div className="floating-eyes" aria-label="可点击戳破的漂浮眼睛">
    {assets.map((asset,i)=><button key={asset} ref={node=>{nodes.current[i]=node}} className={`floating-eye${popped.includes(i)?" is-popped":""}`} style={{width:sizes[i],animationDelay:`${.2+i*.12}s`}} aria-label={`戳破眼睛 ${i+1}`} disabled={popped.includes(i)} onPointerMove={event=>{if(hammer.current){hammer.current.style.opacity="1";hammer.current.style.transform=`translate(${event.clientX-10}px,${event.clientY-29}px) rotate(-23deg)`}}} onPointerLeave={()=>{if(hammer.current)hammer.current.style.opacity="0"}} onClick={event=>{event.stopPropagation();if(hammer.current)hammer.current.style.opacity="0";const rect=event.currentTarget.getBoundingClientRect();visitEyes.positions[i]={x:rect.left,y:rect.top};visitEyes.popped=[...visitEyes.popped,i];setPopped([...visitEyes.popped])}}>
      <img src={`/eyeball/${asset}.webp`} alt="" draggable={false}/>
      {popped.includes(i)&&Array.from({length:12},(_,n)=>{
        const col=n%4,row=Math.floor(n/4);
        const angle=n*2.399+i;
        const floor=innerHeight-(visitEyes.positions[i]?.y??0)-(row+1)*sizes[i]/3-4-((i*7+n*3)%22);
        const dx=Math.max(-(visitEyes.positions[i]?.x??0),Math.min(innerWidth-(visitEyes.positions[i]?.x??0)-sizes[i],Math.cos(angle)*(60+n*6)));
        return <span key={n} className={`eye-fragment${previouslyPopped.current.includes(i)?" is-settled":""}`} style={{backgroundImage:`url(/eyeball/${asset}.webp)`,backgroundSize:"400% 300%",backgroundPosition:`${col*100/3}% ${row*50}%`,left:`${col*25}%`,top:`${row*100/3}%`,'--fragment-x':`${dx}px`,'--fragment-y':`${floor}px`,'--fragment-rotate':`${(n%2?1:-1)*(90+n*24)}deg`,'--fragment-duration':`${1100+n*55}ms`} as CSSProperties}/>
      })}
    </button>)}
    <span ref={hammer} className="eye-hammer" aria-hidden="true">🔨</span>
  </div>;
}
