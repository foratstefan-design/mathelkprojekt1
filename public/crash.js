// The same timeline drives the aircraft, altimeter, sky and impact sound.
// All distances below use low-resolution canvas pixels.
export const CRASH_MS=3600;
export const CONTACT=.6;
export const NOSE_ANGLE=1.38;
const unit=n=>Math.min(1,Math.max(0,n));
const smooth=t=>t*t*(3-2*t);
export const fallTime=p=>unit(p/CONTACT);
export const impactTime=p=>unit((p-CONTACT)/(1-CONTACT));
export const heightLeft=p=>1-smooth(fallTime(p));

// Brief pitch-up as lift fails, then a tightening, accelerating dive. A
// normalized origin keeps the fall inside the sky if a tablet rotates.
export function divePose(s,t){
  const origin=s.crashOrigin;
  const startX=(origin?.u??.5)*s.w,startY=(origin?.v??.38)*s.h;
  const tilt=origin?.tilt??0,scale=origin?.scale??1;
  const travel=unit((t-.12)/.88);
  const x=s.w*.62-(s.crashNose?.x??0),y=s.h*.77-(s.crashNose?.y??0);
  const bend=Math.sin(t*Math.PI),arc=Math.sin(t*Math.PI*2);
  return {
    x:startX+(x-startX)*smooth(t)+Math.min(s.w*.105,32)*arc*bend,
    y:startY+(y-startY)*travel**2-s.h*.038*Math.sin(Math.PI*unit(t/.38)),
    tilt:tilt+(NOSE_ANGLE-tilt)*smooth(unit(travel*1.35))-.34*Math.sin(Math.PI*unit(t/.27))
      +(.21*Math.sin(t*16)+.085*Math.sin(t*43))*bend,
    scale
  };
}

// A stepped silhouette avoids expensive filters and stays legible at 1x.
function puff(s,x,y,r,color){
  const b=Math.max(1,Math.round(r*.55));
  r=Math.max(1,Math.round(r));
  s._rect(x-b,y-r,2*b,r-b,color);
  s._rect(x-r,y-b,2*r,2*b,color);
  s._rect(x-b,y+b,2*b,r-b,color);
}

export function drawWake(s){
  if(s.reduced)return;
  const t=fallTime(s.crashP),elapsed=s.crashP/CONTACT;
  if(elapsed>1.36)return;
  const g=s.g;
  // Sample earlier aircraft positions, so the plume follows the actual
  // turning path. It lingers after contact and needs no particle queue.
  for(let i=22;i>=0;i--){
    const age=(i+(elapsed*62)%1)/62,then=elapsed-age;
    if(then<0||then>1)continue;
    const p=divePose(s,then),f=age/.38;
    const x=p.x+Math.cos(p.tilt)*10*p.scale-age*(100-then*67)+Math.sin(then*43)*f*6;
    const y=p.y+Math.sin(p.tilt)*10*p.scale-age*(42+then*58);
    const r=(2.7+f*8+Math.sin(then*71)*1.3)*p.scale;
    g.globalAlpha=(1-f)*.94;
    puff(s,x,y,r,i%3?'#3c4054':'#525368');
    g.globalAlpha=(1-f)*.8;
    puff(s,x+r*.23,y-r*.42,r*.72,i%2?'#758392':'#9095a0');
    if(i<6){
      g.globalAlpha=1-i/7;
      puff(s,x,y,r*.79,i<2?'#ffde82':'#f67642');
    }
  }
  g.globalAlpha=1;
  if(t===1)return;
  const plane=divePose(s,t);
  for(let i=0;i<10;i++){
    const age=(t*4+i/10)%1;
    g.globalAlpha=1-age;
    s._rect(plane.x+4-age*(12+i*2),plane.y-age*age*(30+i*4),1+i%2,2,i%2?'#f3c27b':'#dfaa70');
  }
  g.globalAlpha=1;
}

// Draw the broken fuselage and a detached wing around the same point the
// propeller touched. The tail rocks forward, then settles on the runway.
function wreck(s,t){
  const g=s.g;
  g.save();
  g.rotate(.25+1.13*(1-smooth(unit(t/.32)))+.17*Math.sin(t*23)*(1-t)**3);
  s._rect(-32,-4,33,7,'#182c41');
  s._rect(-32,-10,5,7,'#182c41');
  s._rect(-31,-9,3,7,'#d46a82');
  s._rect(-31,-3,25,4,'#c95470');
  s._rect(-30,-2,21,2,'#ffd3a0');
  s._rect(-17,-8,8,4,'#152c40');
  s._rect(-16,-7,4,3,'#85bdc1');
  s._rect(-16,-10,2,4,'#273b50');
  s._rect(-9,-9,1,6,'#273b50');
  s._rect(-20,2,6,3,'#14283d');
  s._rect(-10,1,9,3,'#25384b');
  s._rect(-7,-3,5,3,'#5b4956');
  g.restore();
  // One wheel and the upper wing follow different arcs and bounce once.
  for(let i=0;i<2;i++){
    const u=unit(t/(i?.81:.63)),bounce=unit((u-.71)/.29);
    const arc=u<.71?4*(u/.71)*(1-u/.71):bounce*(1-bounce)*.52;
    g.save();
    g.translate((i?-1:1)*(i?38:29)*(1-(1-u)**2),-arc*(i?23:31));
    g.rotate((i?-1:1)*u*6.28+.18);
    if(i){s._rect(-3,-3,6,6,'#182c41');s._rect(-1,-1,2,2,'#8293a3');}
    else{
      s._rect(-11,-3,22,5,'#182c41');
      s._rect(-10,-2,20,3,'#e0776b');
      s._rect(-9,-2,16,2,'#ffdea6');
    }
    g.restore();
  }
}

export function drawImpact(s,time){
  const g=s.g,{x,y}=s._impactPosition(),t=impactTime(s.crashP);
  const size=Math.min(s.w/148,s.h/140,1.58);
  const burst=Math.sin(Math.PI*Math.sqrt(unit(t/.52)));
  const spread=1-(1-t)**3;
  g.save();
  g.translate(Math.round(x),Math.round(y));
  g.scale(size,size);
  // Scorch mark, spreading dust wave and lifting smoke.
  s._rect(-31,0,57,3,'#293849');
  s._rect(-20,2,36,2,'#303f4b');
  if(t<1)for(let i=0;i<20;i++){
    const sign=i%2?1:-1,reach=18+s._random(790+i)*47;
    const dx=sign*reach*spread,dy=2-Math.sin(t*Math.PI)*(3+i%5);
    g.globalAlpha=(1-t)*.76;
    puff(s,dx,dy,(3+i%4)*(1+t),i%3?'#b7b0a0':'#e5c9aa');
    s._rect(sign*(reach+5)*spread,3+i%4,6,1,'#d7c6a9');
  }
  for(let i=12;i>=0;i--){
    const age=(i+(s.reduced?.5:time*5%1))/13;
    if(age>t*1.35)continue;
    const dx=-age*(14+Math.sin(age*12)*7)+Math.cos(age*26)*4;
    const r=6+age*10;
    g.globalAlpha=(1-age)*.9;
    puff(s,dx,-age*68-5,r,i%2?'#414457':'#545567');
    g.globalAlpha=(1-age)*.63;
    puff(s,dx+r*.28,-age*68-5-r*.45,r*.69,'#858491');
  }
  g.globalAlpha=1;
  wreck(s,t);
  // A single short, local burst. Fragments rise in arcs under gravity.
  if(t<.78)for(let i=0;i<25;i++){
    const life=.42+s._random(i+12)*.36,u=t/life;
    if(u>=1)continue;
    const dx=(s._random(i+60)-.5)*117*u,dy=-4*u*(1-u)*(16+s._random(i+89)*43);
    g.globalAlpha=Math.min(1,(1-u)*3);
    s._rect(dx,dy,1+i%4,2+i%2,['#ffd67d','#963a51','#28374b','#f0803a'][i%4]);
  }
  if(burst>.001){
    g.globalAlpha=burst*.17;
    puff(s,0,-12,44*burst,'#ffb14d');
    for(let i=0;i<9;i++){
      const angle=Math.PI*i/8,r=(12+s._random(255+i)*10)*burst;
      const dx=Math.cos(angle)*spread*32,dy=-Math.sin(angle)*spread*48-6;
      g.globalAlpha=Math.min(1,burst*2);
      puff(s,dx,dy,r,'#c44939');
      puff(s,dx,dy-r*.13,r*.84,'#ff812f');
      puff(s,dx,dy+r*.17,r*.61,'#ffce52');
    }
    puff(s,0,-burst*11,burst*15,'#ffeca1');
  }
  if(!s.reduced){
    for(let i=0;i<5;i++){
      const rise=(time*2.15+i*.39)%1;
      g.globalAlpha=(1-rise)*.88;
      puff(s,i*3-8,-2-rise*(14+i%3*3),4*(1-rise),rise<.37?'#ffcd57':'#ef7339');
    }
  }
  g.restore();
}
