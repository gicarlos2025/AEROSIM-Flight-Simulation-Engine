import type { FlightState } from '../core/contracts';
import { COAST_EAST_M, rgbCss, type EnvironmentSample } from './environment';
import { generateCityLayout } from './city-layout';

/** Explicit Canvas 2D projection of the same regional layout; not a WebGL renderer. */
export class FallbackScenery {
  private readonly layout = generateCityLayout('low');
  render(ctx: CanvasRenderingContext2D, w: number, h: number, s: FlightState, env: EnvironmentSample): void {
    const horizon = h * (0.38 + Math.sin(s.pitchRad) * 0.13);
    const focal = h * 1.3;
    const cn = s.positionNedM[0] - Math.cos(s.headingRad) * 100;
    const ce = s.positionNedM[1] - Math.sin(s.headingRad) * 100;
    const altitude = Math.max(30, s.altitudeMslM + 45);
    const cos = Math.cos(s.headingRad), sin = Math.sin(s.headingRad);
    const project = (n: number, e: number, z: number) => {
      const depth = (n-cn)*cos+(e-ce)*sin;
      return { x:w/2+((e-ce)*cos-(n-cn)*sin)*focal/Math.max(depth,1), y:horizon+(altitude-z)*focal/Math.max(depth,1), depth };
    };
    const sky = ctx.createLinearGradient(0,0,0,horizon+20);
    sky.addColorStop(0,rgbCss(env.skyTop)); sky.addColorStop(1,rgbCss(env.skyHorizon));
    ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
    if(env.night>0.03) {
      ctx.fillStyle=`rgba(215,232,255,${env.night*0.85})`;
      for(let i=0;i<90;i++) { const x=((i*173.137)%997)/997*w, y=((i*59.731)%241)/241*horizon*0.8;ctx.fillRect(x,y,i%7===0?2:1,1); }
      ctx.fillStyle=`rgba(223,231,248,${env.night*0.8})`;ctx.beginPath();ctx.arc(w*0.76,h*0.12,Math.max(3,h*0.014),0,Math.PI*2);ctx.fill();
    }
    const sunX=w*(0.28-Math.sin(s.headingRad)*0.22), sunY=horizon-env.sunElevation*h*2.3;
    if(sunY<horizon+8) {
      const glow=ctx.createRadialGradient(sunX,sunY,0,sunX,sunY,h*0.42);
      glow.addColorStop(0,`rgba(255,164,65,${(1-env.night)*0.7})`);glow.addColorStop(1,'rgba(255,110,35,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,w,horizon+10);
      ctx.fillStyle='#fff2c3';ctx.beginPath();ctx.arc(sunX,sunY,h*0.021,0,Math.PI*2);ctx.fill();
    }
    // Deterministic, layered cloud ribbons; sim time controls their slow drift.
    for(let i=0;i<14;i++) {
      const x=(((i*0.187+s.simTimeS*0.000015)%1.35)-0.15)*w;
      const y=h*(0.05+(i%5)*0.055);
      ctx.fillStyle=i%3===0?`rgba(15,24,48,${0.32+env.night*0.35})`:`rgba(${Math.round(187-env.night*155)},${Math.round(124-env.night*87)},${Math.round(111-env.night*62)},0.42)`;
      ctx.beginPath();ctx.ellipse(x,y,w*(0.03+i%4*0.018),h*(0.008+i%3*0.003),-0.08,0,Math.PI*2);ctx.fill();
    }
    const ground=ctx.createLinearGradient(0,horizon,0,h);
    ground.addColorStop(0,rgbCss(env.fogColor));ground.addColorStop(1,env.night>0.5?'#08121b':'#35453d');ctx.fillStyle=ground;ctx.fillRect(0,horizon,w,h-horizon);
    const coastAt = (y:number) => {
      const depth=altitude*focal/Math.max(y-horizon,1);
      return Math.abs(cos)>0.04 ? w/2+(COAST_EAST_M-ce-sin*depth)/cos*focal/depth : (ce+sin*depth<COAST_EAST_M?w*2:-w);
    };
    // Scanlines preserve the fixed coastline as the aircraft moves and turns.
    for(let y=Math.ceil(horizon);y<h;y+=3) {
      const coast=coastAt(y);const left=cos>=0?0:Math.max(0,coast),right=cos>=0?Math.min(w,coast):w;
      if(right<=left)continue;
      ctx.fillStyle=env.night>0.65?'#071927':env.progress>0.3?'#233247':'#32616a';ctx.fillRect(left,y,right-left,4);
      const ripple=Math.sin(y*1.41+s.simTimeS*0.8)*3;
      const reflectionWidth=(8+(y-horizon)*0.19)*(1-env.night*0.8);
      const rx=sunX+ripple-reflectionWidth/2;
      ctx.fillStyle=`rgba(255,169,68,${(1-env.night)*0.54*(0.3+0.7*Math.abs(Math.sin(y*0.57)))})`;
      const lx=Math.max(left,rx),ex=Math.min(right,rx+reflectionWidth);if(ex>lx)ctx.fillRect(lx,y,ex-lx,1);
      if(env.cityLights>0.1){ctx.fillStyle=`rgba(255,177,80,${env.cityLights*0.17})`;const cx=cos>=0?right-4:left+4;ctx.fillRect(cx+Math.sin(y*0.8)*3,y,2,2);}
    }
    // Roads first, then far-to-near buildings. The coordinates are the same city as 3D.
    ctx.strokeStyle=env.cityLights>0.2?`rgba(255,180,77,${0.12+env.cityLights*0.75})`:'rgba(25,32,35,0.7)';
    ctx.lineWidth=env.night>0.5?1.3:2;ctx.beginPath();
    for(const road of this.layout.roads) {
      let started=false;const samples=Math.max(1,Math.ceil(road.length/300));
      for(let i=0;i<=samples;i++) {
        const t=-road.length/2+i*road.length/samples;
        const p=project(road.north+(road.orientation==='north'?t:0),road.east+(road.orientation==='east'?t:0),road.baseM+1);
        if(p.depth<160||p.depth>16000||p.y>h+100){started=false;continue;}if(!started){ctx.moveTo(p.x,p.y);started=true;}else ctx.lineTo(p.x,p.y);
      }
    }
    ctx.stroke();
    const projected=this.layout.buildings.map(b=>({b,p:project(b.north,b.east,b.baseM)}))
      .filter(({b,p})=>p.depth>180&&p.depth<16000&&p.x>-100&&p.x<w+100&&project(b.north,b.east,b.baseM+b.height).y<h)
      .sort((a,b)=>b.p.depth-a.p.depth);
    for(const {b,p} of projected) {
      const top=project(b.north,b.east,b.baseM+b.height);
      const width=Math.max(1,b.width*focal/p.depth), height=Math.max(1,p.y-top.y);
      const x=p.x-width/2;
      ctx.fillStyle=env.night>0.5?'#101d2b':b.tower?'#566b73':'#736858';ctx.fillRect(x,top.y,width,height);
      ctx.fillStyle=env.night>0.5?'#1b2b3c':'#9b8b71';ctx.fillRect(x,top.y,width,Math.max(1,width*0.12));
      const lit=env.cityLights*(0.6+b.tint01*0.4);
      if(lit>0.03) {
        ctx.fillStyle=b.tower&&b.tint01>0.5?`rgba(96,214,237,${lit})`:`rgba(255,193,105,${lit})`;
        if(height<5||width<3)ctx.fillRect(p.x,top.y,Math.max(1,width*0.6),1);
        else for(let row=1;row<=Math.min(9,Math.floor(height/3));row++)for(let col=1;col<=Math.min(5,Math.floor(width/3));col++) {
          if((row*7+col*13+Math.floor(b.tint01*31))%6===0)continue;
          ctx.fillRect(x+col*width/(Math.min(5,Math.floor(width/3))+1),top.y+row*height/(Math.min(9,Math.floor(height/3))+1),1,1.6);
        }
      }
    }
    // Rear silhouette remains tied to the aircraft roll; the scene itself is world-fixed.
    ctx.save();ctx.translate(w/2,h*0.65);ctx.rotate(s.rollRad*0.75);ctx.scale(w/1250,w/1250);
    ctx.fillStyle=env.night>0.5?'#8296a5':'#e4d9ba';ctx.fillRect(-105,-4,210,8);ctx.fillRect(-9,-24,18,60);ctx.fillRect(-38,29,76,6);
    ctx.fillStyle='#243641';ctx.fillRect(-45,-10,14,23);ctx.fillRect(31,-10,14,23);ctx.fillRect(-3,6,6,34);
    for(const [x,color] of [[-104,'#ff5a57'],[104,'#72ffc0']] as const){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,0,2.2,0,Math.PI*2);ctx.fill();}ctx.restore();
  }
  dispose(): void { /* Only immutable layout data; canvas belongs to WorldView. */ }
}
