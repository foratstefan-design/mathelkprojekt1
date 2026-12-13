import { PLANE_SPRITE, PLANE_PALETTE } from './art.js?v=alpen-1';
import {paintValley,paintSkies} from './scenery.js?v=alpen-1';

const ease=p=>p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const ACTION_MS={takeoff:1400,ascend:1400,recover:1400,stall:1100,crash:2600};
const CRASH_IMPACT=.83;
const MAX_FLIGHT_PARTICLES=96;
const MIX_SKIES=[
  {top:[92,177,212],horizon:[255,232,186]},
  {top:[69,79,148],horizon:[255,153,119]},
  {top:[11,21,56],horizon:[56,87,143]}
];
const NIGHT_SKIES=[
  {top:[15,31,70],horizon:[81,117,166]},
  {top:[26,27,73],horizon:[156,99,148]},
  {top:[7,15,41],horizon:[31,57,105]}
];
const mixZone=altitude=>altitude>=6000?2:altitude>=3000?1:0;
const SKY_ZONE_MS=700;

// Composite the biplane before rotating it. This keeps fractional scales
// crisp and prevents seams between the wing and fuselage during a bank.
function paintAircraft(){
  const sprite=document.createElement('canvas');
  sprite.width=48;sprite.height=PLANE_SPRITE.length;
  const g=sprite.getContext('2d');
  for(const [y,row] of PLANE_SPRITE.entries()){
    for(let x=0;x<row.length;x++){
      const color=PLANE_PALETTE[row[x]];
      if(!color)continue;
      g.fillStyle=color;
      g.fillRect(x,y,1,1);
    }
  }
  return sprite;
}
/** A procedural pixel world: ascent moves clouds and landscape down the screen. */
export class FlightScene {
  constructor(canvas) {
    if(!canvas?.getContext)throw new TypeError('FlightScene needs a canvas.');
    this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});
    this.buffer=document.createElement('canvas');this.g=this.buffer.getContext('2d',{alpha:false});
    if(!this.ctx||!this.g)throw new Error('Canvas 2D is unavailable.');
    canvas.setAttribute('aria-hidden','true');canvas.style.imageRendering='pixelated';
    this.motion=window.matchMedia('(prefers-reduced-motion: reduce)');this.reduced=this.motion.matches;
    this.night=false;this.light=[1,0,0];this.skies=paintSkies();this.aircraft=paintAircraft();
    this.cloudDrift=0;this.slipstream=0;this.runwayDistance=0;
    this.course='';this.skyZone=0;this.skyWeights=[1,0,0];this.skyZoneTween=null;this.skyStyleVersion=0;
    this.mode='home';this.altitude=0;this.targetAltitude=0;this.visualAltitude=0;
    this.speed=0;this.targetSpeed=0;this.climb=0;this.takeoffP=0;this.crashP=0;
    this.altitudeTween=null;this.action=null;this.viewTween=null;this.flightView='home';this.questionLayout=null;this.maneuverLift=0;this.ascendP=1;this.particles=[];this.boostUntil=0;
    this.recoveryFxUntil=0;this.danger=0;this.stallP=1;this.recoverP=1;this.stallLevel=0;this.staticStall=0;
    this.frame=0;this.lastTime=0;this.dead=false;this.time=0;
    this._onResize=()=>this.resize();
    this._onMotion=()=>{
      if(this.dead)return;
      this.reduced=this.motion.matches;cancelAnimationFrame(this.frame);
      if(this.reduced){this.altitude=this.targetAltitude;this.altitudeTween=null;this.particles.length=0;this.recoveryFxUntil=0;this.climb=0;
        if(this.action)this._completeAction();this._settleView();
        this._render(0,0);
      }else{this.staticStall=0;this.lastTime=0;this.frame=requestAnimationFrame(this._tick);}
    };
    this._tick=now=>{
      if(this.dead||this.reduced)return;
      const dt=this.lastTime?Math.min(.05,Math.max(0,(now-this.lastTime)/1000)):0;this.lastTime=now;
      const previous=this.altitude;this._animate(now);
      const velocity=dt?Math.max(0,this.altitude-previous)/dt:0;
      this.climb+=(Math.min(1,velocity/1000)-this.climb)*Math.min(1,dt*6);
      this.speed+=(this.targetSpeed-this.speed)*Math.min(1,dt*3);
      // Integrate velocity. Multiplying the entire flight time by a new
      // speed makes the clouds jump when a streak or a boost changes.
      this.cloudDrift+=dt*this.speed*8;
      this.slipstream+=dt*(this.boostUntil>this.time?65:12+this.speed*25);
      if(this.mode==='flying')this.runwayDistance+=dt*(this.action?.type==='takeoff'?this.takeoffP*55:12+this.speed*12);
      this.time+=dt;this._render(this.time,dt);if(!this.dead&&!this.reduced)this.frame=requestAnimationFrame(this._tick);
    };
    window.addEventListener('resize',this._onResize,{passive:true});this.motion.addEventListener?.('change',this._onMotion);
    if(window.ResizeObserver){this.observer=new ResizeObserver(this._onResize);this.observer.observe(canvas);}
    this.resize();if(!this.reduced)this.frame=requestAnimationFrame(this._tick);
  }
  resize(){
    if(this.dead)return;const b=this.canvas.getBoundingClientRect(),width=Math.max(1,b.width||window.innerWidth),height=Math.max(1,b.height||window.innerHeight);
    // The pixel world is already drawn at one third CSS resolution. A 1.5x
    // presentation surface avoids the much larger 2x Retina blit on iPads.
    const pixelRatio=Math.min(1.5,Math.max(1,Number(window.devicePixelRatio)||1));
    if(width===this.cssWidth&&height===this.cssHeight&&pixelRatio===this.pixelRatio)return;
    this.pixelRatio=pixelRatio;
    this.cssWidth=width;this.cssHeight=height;this.w=Math.max(100,Math.ceil(width/3));this.h=Math.max(120,Math.ceil(height/3));
    this.valley=null;this.buffer.width=this.w;this.buffer.height=this.h;this.canvas.width=Math.round(width*pixelRatio);this.canvas.height=Math.round(height*pixelRatio);
    this.ctx.imageSmoothingEnabled=this.g.imageSmoothingEnabled=false;this._render(this.reduced?0:this.time,0);
  }
  setNight(night){
    if(this.dead||this.night===night)return;
    this.night=night;this.valley=null;this.skyBands=null;
    this._render(this.reduced?0:this.time,0);
  }
  /** Match the answering plane to the responsive panel's free sky band.
   * centerY and full sprite width are CSS pixels, independent of canvas DPR.
   * This does not restart focus transitions or any in-flight action promise.
   */
  setQuestionLayout(layout){
    if(this.dead)return;
    if(!layout)this.questionLayout=null;
    else{
      const previous=this.questionLayout||{centerY:Math.min(180,this.cssHeight*.3),size:this.cssWidth<550?112:130};
      const centerY=Number(layout.centerY),size=Number(layout.size);
      this.questionLayout={centerY:Number.isFinite(centerY)?clamp(centerY,24,Math.max(24,this.cssHeight-24)):previous.centerY,size:Number.isFinite(size)?clamp(size,64,240):previous.size};
    }
    if(this.reduced)this._render(0,0);
  }
  /** The free Mix course has exact score-height zones. Home/other courses
   * retain their original sky; resets keep the selected course for takeoff.
   */
  setCourse(course=''){
    if(this.dead)return;const next=course==='mix'?'mix':'';if(next===this.course)return;
    this.course=next;this.skyZoneTween=null;this.skyZone=mixZone(this.altitude);
    this.skyWeights=[0,0,0];this.skyWeights[this.skyZone]=1;this.skyStyleVersion++;
    this._render(this.reduced?0:this.time,0);
  }
  _mixSkyEnabled(){return this.course==='mix'&&this.mode!=='home';}
  _syncSkyZone(now,snap=false){
    if(!this._mixSkyEnabled())return;
    // The 350m camera lift is decorative and must not advance difficulty skies.
    const height=this.mode==='crashed'?this.altitude*(1-ease(Math.min(1,this.crashP/.74))):this.altitude;
    const zone=mixZone(height);
    if(snap||this.reduced){
      if(zone===this.skyZone&&!this.skyZoneTween&&this.skyWeights[zone]===1)return;
      this.skyZone=zone;this.skyZoneTween=null;
      for(let i=0;i<3;i++)this.skyWeights[i]=i===zone?1:0;
      this.skyStyleVersion++;return;
    }
    if(zone!==this.skyZone){
      this.skyZone=zone;this.skyZoneTween={from:[...this.skyWeights],started:now,progress:-1};
    }
    const tween=this.skyZoneTween;if(!tween)return;
    const progress=clamp((now-tween.started)/SKY_ZONE_MS,0,1);
    if(progress!==tween.progress){
      tween.progress=progress;const amount=ease(progress);
      for(let i=0;i<3;i++)this.skyWeights[i]=tween.from[i]+((i===zone?1:0)-tween.from[i])*amount;
      this.skyStyleVersion++;
    }
    if(progress===1)this.skyZoneTween=null;
  }
  setMode(mode){
    if(this.dead||!['home','flying','crashed'].includes(mode))return;
    if(mode==='home'){this.reset();return;}
    this.mode=mode;
    if(mode==='crashed'){this.crashP=1;this._settleAction();this._settleView();}
    else{if(this.flightView==='home')this.flightView='question';if(!this.action)this.takeoffP=1;}
    if(this.reduced)this._render(0,0);
  }
  /** Reserve the top flight band while answering; show maneuvers unobstructed. */
  setFlightView(view){
    if(this.dead||!['question','showcase','home'].includes(view))return Promise.resolve();
    if(view==='home'){this.reset();return Promise.resolve();}
    if(view===this.flightView)return this.viewTween?.promise||Promise.resolve();
    const from=this._flightAnchor();this._settleView();this.flightView=view;this.maneuverLift=0;
    if(this.reduced){this._render(0,0);return Promise.resolve();}
    let resolve;const promise=new Promise(done=>{resolve=done;});
    this.viewTween={from:{x:from.x/this.w,y:from.y/this.h,scale:from.scale},progress:0,started:performance.now(),duration:320,resolve,promise};
    return promise;
  }
  setAltitude(meters,{duration=1600}={}){
    if(this.dead)return;const n=Number(meters),target=Number.isFinite(n)?Math.max(0,Math.min(Number.MAX_SAFE_INTEGER,n)):0;this.targetAltitude=target;
    if(this.reduced||duration<=0){this.altitude=target;this.altitudeTween=null;this._syncSkyZone(performance.now(),true);this._render(this.reduced?0:this.time,0);return;}
    this.altitudeTween={from:this.altitude,to:target,started:performance.now(),duration:clamp(Number(duration)||1600,1,20000)};
  }
  setSpeed(streak=0){this.targetSpeed=clamp(Number(streak)||0,0,30)/30;if(this.reduced)this.speed=this.targetSpeed;}
  takeoff(){
    if(this.dead)return Promise.resolve();this.takeoffOrigin=this.lastPlanePose||this._planePose(this.time);this.takeoffWorldFrom=this.visualAltitude;this._settleAction();this.mode='flying';if(this.flightView==='home')this.flightView='question';
    this.takeoffP=0;this.crashP=0;this.maneuverLift=0;this.recoveryFxUntil=0;this.danger=this.staticStall=0;
    if(this.reduced){this.takeoffP=1;this.maneuverLift=40;this._render(0,0);return Promise.resolve();}
    return this._beginAction('takeoff');
  }
  boost(kind='lift'){
    if(this.dead||this.reduced||this.mode!=='flying')return;this.boostUntil=this.time+1.6;
    const position=this._planePosition(this.time),scale=this._flightAnchor().scale;
    for(let i=0,count=Math.min(32,MAX_FLIGHT_PARTICLES-this.particles.length);i<count;i++)this.particles.push({x:position.x-17*scale,y:position.y+this._random(i+40)*9-4,vx:-35-this._random(i+20)*45,vy:this._random(i+30)*14-7,life:0,max:.8+this._random(i+50)*.9,color:kind==='recover'?(i%4?'#a1ecd7':'#e4f7d8'):(i%3?'#f7dc9d':'#c1f2ec'),size:i%4?1:2});
  }
  setDanger(level=0){
    if(this.dead)return;this.danger=clamp(Math.floor(Number(level)||0),0,2);this.staticStall=0;if(this.danger)this.recoveryFxUntil=0;
    if(this.reduced)this._render(0,0);
  }
  /** A sustained, visible climb; the canonical score/altitude stay untouched. */
  ascend(){return this._maneuver('ascend');}
  stall(level=1){return this._maneuver('stall',level);}
  recover(){return this._maneuver('recover');}
  _maneuver(type,level=1){
    if(this.dead||this.mode!=='flying')return Promise.resolve();
    const origin=this.lastPlanePose||this._planePose(this.time);this._settleAction();this.maneuverLift=0;
    if(type==='stall'){this.recoveryFxUntil=0;this.stallLevel=clamp(Number(level)||1,1,2);this.stallP=0;this.recoverP=this.ascendP=1;this.boostUntil=0;}
    else{this.danger=this.staticStall=this.stallLevel=0;this.stallP=1;if(type==='recover')this.recoverP=0;else this.ascendP=0;this.recoveryFxUntil=type==='recover'&&!this.reduced?this.time+1.9:0;this.boost(type==='recover'?'recover':'lift');}
    if(this.reduced){
      if(type==='stall'){this.stallP=1;this.staticStall=this.stallLevel;}
      else{this.recoverP=this.ascendP=1;this.maneuverLift=type==='ascend'?90:65;}
      this._render(0,0);return Promise.resolve();
    }
    return this._beginAction(type,origin);
  }
  crash(){
    if(this.dead)return Promise.resolve();
    // Duplicate server/result notifications must not restart a fall or impact.
    if(this.mode==='crashed')return this.action?.type==='crash'?this.action.promise:Promise.resolve();
    this.recoveryFxUntil=0;
    this.crashOrigin=this.lastPlanePose||this._planePose(this.time);this._settleAction();this._settleView();
    // Aim the foremost rotated pixel at the ground, rather than letting half
    // the aircraft pass through the runway before the impact effect begins.
    const tilt=1.42,cs=Math.cos(tilt),sn=Math.sin(tilt);let nose={x:0,y:0};
    for(let y=0;y<PLANE_SPRITE.length;y++)for(let x=0;x<48;x++)if(PLANE_PALETTE[PLANE_SPRITE[y][x]])for(const [dx,dy] of [[0,0],[1,0],[0,1],[1,1]]){
      const px=x-24+dx,py=y-11+dy,point={x:(px*cs-py*sn)*this.crashOrigin.scale,y:(px*sn+py*cs)*this.crashOrigin.scale};
      if(point.y>nose.y)nose=point;
    }
    this.crashNose=nose;
    this.altitudeTween=null;this.targetAltitude=this.altitude;this.mode='crashed';this.danger=this.staticStall=0;this.crashP=0;
    this.crashFrom=Math.max(this.altitude,this.visualAltitude||0);this.maneuverLift=0;this.particles.length=0;
    if(this.reduced){this.crashP=1;this._render(0,0);return Promise.resolve();}
    return this._beginAction('crash');
  }
  reset(){
    if(this.dead)return;this._settleAction();this._settleView();this.mode='home';this.flightView='home';this.maneuverLift=0;
    this.altitude=this.targetAltitude=0;this.altitudeTween=null;this.skyZone=0;this.skyWeights[0]=1;this.skyWeights[1]=this.skyWeights[2]=0;this.skyZoneTween=null;this.skyStyleVersion++;this.runwayDistance=0;this.takeoffP=this.crashP=this.climb=0;
    this.danger=this.staticStall=this.stallLevel=0;this.stallP=this.recoverP=this.ascendP=1;this.speed=this.targetSpeed=0;
    this.boostUntil=this.recoveryFxUntil=0;this.lastPlanePose=this.crashOrigin=this.takeoffOrigin=null;this.particles.length=0;this._render(this.reduced?0:this.time,0);
  }
  destroy(){
    if(this.dead)return;this.dead=true;cancelAnimationFrame(this.frame);this._settleAction();this._settleView();window.removeEventListener('resize',this._onResize);this.motion.removeEventListener?.('change',this._onMotion);this.observer?.disconnect();this.particles.length=0;this.recoveryFxUntil=0;this.valley=this.skies=this.aircraft=null;this.buffer.width=this.buffer.height=1;
  }
  _beginAction(type,origin){
    const anchor=this._flightAnchor(),bob=this.reduced?0:this._cssY(Math.sin(this.time*1.9)*3);
    let resolve;const promise=new Promise(done=>{resolve=done;});
    this.action={type,started:performance.now(),duration:ACTION_MS[type],resolve,promise,from:origin?{dip:origin.y-anchor.y-bob,wobble:origin.x-anchor.x,tilt:origin.tilt-this._baseTilt(this.time)}:null};
    return promise;
  }
  _settleAction(){if(this.action){const {resolve}=this.action;this.action=null;resolve();}}
  _settleView(){if(this.viewTween){const {resolve}=this.viewTween;this.viewTween=null;resolve();}}
  _completeAction(){
    const type=this.action?.type;
    if(type==='takeoff'){this.takeoffP=1;this.maneuverLift=40;}
    else if(type==='crash')this.crashP=1;
    else if(type==='stall'){this.stallP=1;if(this.reduced)this.staticStall=this.stallLevel;}
    else if(type==='ascend'){this.ascendP=1;this.maneuverLift=90;}
    else if(type==='recover'){this.recoverP=1;this.maneuverLift=65;}
    this._settleAction();
  }
  _animate(now){
    if(this.altitudeTween){const a=this.altitudeTween,p=clamp((now-a.started)/a.duration,0,1);this.altitude=a.from+(a.to-a.from)*ease(p);if(p===1)this.altitudeTween=null;}
    if(this.viewTween){const a=this.viewTween;a.progress=clamp((now-a.started)/a.duration,0,1);if(a.progress===1)this._settleView();}
    if(this.action){const a=this.action,p=clamp((now-a.started)/a.duration,0,1);
      if(a.type==='takeoff')this.takeoffP=ease(p);else if(a.type==='crash')this.crashP=p;else if(a.type==='stall')this.stallP=p;else if(a.type==='recover')this.recoverP=p;else if(a.type==='ascend')this.ascendP=p;
      if(p===1)this._completeAction();
    }
  }
  _random(seed){let n=Math.imul((seed|0)^0x9e3779b9,1597334677);n=Math.imul(n^n>>>16,2246822507);return((n^n>>>13)>>>0)/4294967296;}
  _rect(x,y,w,h,color){if(w<=0||h<=0)return;this.g.fillStyle=color;this.g.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));}
  _poly(points,color){const g=this.g;g.fillStyle=color;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(Math.round(x),Math.round(y)):g.moveTo(Math.round(x),Math.round(y)));g.closePath();g.fill();}
  _lighting(height){
    if(this._mixSkyEnabled())return this.skyWeights;
    // Outside the Mix, sunset arrives gradually with altitude.
    const dusk=clamp(height/8500,0,1),night=clamp((height-8500)/9500,0,1);
    this.light[0]=1-dusk;this.light[1]=dusk-night;this.light[2]=night;
    return this.light;
  }
  _skyColor(altitude,y){
    const weights=this._lighting(altitude),palette=this.night?NIGHT_SKIES:MIX_SKIES;
    const horizon=clamp(y/(.53+.47*clamp(altitude/2000,0,1)),0,1);
    const rgb=[0,0,0];
    for(let i=0;i<3;i++){
      if(!weights[i])continue;
      const {top,horizon:bottom}=palette[i];
      for(let j=0;j<3;j++)rgb[j]+=(top[j]+(bottom[j]-top[j])*horizon*horizon)*weights[i];
    }
    return 'rgb('+rgb.map(Math.round).join(',')+')';
  }
  _render(time,dt){
    if(this.dead||!this.w)return;const g=this.g,w=this.w,h=this.h;g.globalAlpha=1;
    const crash=this.mode==='crashed';
    const takingOff=this.action?.type==='takeoff',flightHeight=this.altitude+(this.mode==='flying'?350*this.takeoffP:0);
    this.visualAltitude=crash?Math.max(0,(this.crashFrom||this.altitude)*(1-ease(Math.min(1,this.crashP/.74)))):takingOff?this.takeoffWorldFrom+(this.altitude+350-this.takeoffWorldFrom)*this.takeoffP:flightHeight;
    this.camera=this.visualAltitude*h/2200;
    const home=this._viewAnchor('home'),parked=home.y+11*home.scale;
    const lift=this.mode==='home'?0:crash?1:this.takeoffP;
    this.groundY=parked+(.77*h-parked)*lift+this.camera;
    this._syncSkyZone(performance.now());
    const skyAltitude=Math.round(this.visualAltitude),styleKey=this._mixSkyEnabled()?this.skyStyleVersion:-1;
    if(!this.skyBands||this.skyAltitude!==skyAltitude||this.skyHeight!==h||this.skyStyleKey!==styleKey){
      this.skyAltitude=skyAltitude;this.skyHeight=h;this.skyStyleKey=styleKey;this.skyBands=[];
      for(let y=0;y<h;y+=4)this.skyBands.push({y,color:this._skyColor(skyAltitude,y/h)});
    }
    for(const band of this.skyBands)this._rect(0,band.y,w,4,band.color);
    const light=this._lighting(skyAltitude);
    this._stars(light);this._sun(light);this._clouds(time,light);
    const pose=this._planePose(time);
    this._landscape(time,parked,pose);
    this._trails(time,pose);this._flightAura(time,pose);this._plane(time,pose);this._effects(dt,time,pose);
    if(crash&&this.crashP>=CRASH_IMPACT)this._impact(time);
    this.ctx.imageSmoothingEnabled=false;this.ctx.drawImage(this.buffer,0,0,w,h,0,0,this.canvas.width,this.canvas.height);
  }
  _stars(light){
    const strength=this.night?.78:light[1]*.08+light[2]*.92;if(!strength)return;this.g.globalAlpha=strength;
    for(let i=0;i<65;i++){const x=this._random(i+313)*this.w,y=((this._random(i+417)*this.h+this.visualAltitude*.002*(.4+this._random(i+215)))%this.h+this.h)%this.h;this._rect(x,y,i%13===0?2:1,1,i%4?'#b4cddd':'#f5e6bd');if(i%13===0)this._rect(x+1,y-1,1,3,'#d7e3dc');}
    if(this.visualAltitude>21000){this.g.globalAlpha=strength*.16*clamp((this.visualAltitude-21000)/3000,0,1);this._poly([[0,this.h*.26],[this.w*.42,this.h*.1],[this.w,this.h*.25],[this.w,this.h*.3],[this.w*.4,this.h*.18],[0,this.h*.33]],'#a99aca');}
    this.g.globalAlpha=1;
  }
  _sun(light){
    const g=this.g,w=this.w,h=this.h,portrait=w<180;
    const x=Math.round(w*(portrait?.878:.825));
    const y=Math.round(h*(portrait?.25:.198)+Math.min(h*.11,this.camera*.035)+light[1]*h*.13);
    const size=portrait?57:81;
    for(let i=0;i<3;i++){
      if(this.night&&i!==2)continue;
      g.globalAlpha=this.night?1:light[i];
      if(g.globalAlpha)g.drawImage(this.skies.bodies[i],x-(size>>1),y-(size>>1),size,size);
    }
    g.globalAlpha=1;
  }
  _clouds(time,light){
    const altitude=this.visualAltitude,w=this.w,h=this.h,g=this.g;
    for(let layer=0;layer<3;layer++){
      const spacing=500+layer*180,parallax=.55+layer*.23;
      const scale=h/2200*parallax;
      // Include every cloud which could touch the viewport. A fixed number
      // of levels clips the slowest layer when a new level enters from above.
      const first=Math.floor((altitude-(h*.33+30)/scale)/spacing)-1;
      const last=Math.ceil((altitude+(h*.67+30)/scale)/spacing);
      for(let level=first;level<=last;level++){
        const seed=level*19+layer*131,worldAltitude=(level+.35+this._random(seed+104)*.4)*spacing;
        const y=Math.round(h*.67+(altitude-worldAltitude)*scale);
        if(y<-4||y>h+28)continue;
        const shape=Math.floor(this._random(seed+15)*3);
        const sprite=this.skies.clouds[0][shape];
        const factor=(.65+layer*.23)*(.8+this._random(seed+208)*.55);
        const width=Math.round(sprite.width*factor),height=Math.round(sprite.height*factor);
        const span=w+width+4,drift=time*(1.8+layer*2.5)+this.cloudDrift;
        const x=Math.round(((this._random(seed+317)*span-drift)%span+span)%span)-width-2;
        const alpha=(layer===0?.37:layer===1?.64:.91)*(this.night?.56:1-.56*light[2]);
        for(let i=0;i<3;i++){
          const amount=this.night?Number(i===2):light[i];
          if(amount<.001)continue;
          g.globalAlpha=alpha*amount;
          g.drawImage(this.skies.clouds[i][shape],x,y-height+3,width,height);
        }
      }
    }
    g.globalAlpha=1;
  }
  _landscape(time,parked,plane){
    const w=this.w,h=this.h,g=this.g,ground=Math.round(this.groundY);
    const travel=this.groundY-parked;
    const peaksY=Math.round(parked+travel*.36);
    if(peaksY>h+115)return;
    const {peaks,woods,field,grass}=this.valley??=paintValley(w,h,this.night,this._random);
    // The lake between the ridges only becomes visible as the plane climbs.
    const woodsY=Math.round(parked+travel*.65);
    const ridgeTop=peaksY-peaks.height;
    const treesTop=woodsY-woods.height;
    if(ridgeTop<h){
      g.drawImage(peaks,0,ridgeTop);
      this._rect(0,peaksY,w,h-peaksY,this.night?'#425d89':'#83b6ca');
      const water=Math.min(woodsY-peaksY,h-peaksY);
      if(water>0){
        const glint=this.night?'#7798be':'#d6e4db';
        for(let i=0;i<36;i++){
          const dy=this._random(i+61)*h*.22;
          if(dy>=water)continue;
          const offset=this.reduced?0:Math.round(Math.sin(time*1.1+i)*1.5);
          this._rect(w*this._random(i+45)+offset,peaksY+dy,2+i%8,1,glint);
        }
      }
    }
    if(treesTop<h){
      g.drawImage(woods,0,treesTop);
      this._rect(0,woodsY,w,h-woodsY,this.night?'#1b304a':'#386876');
    }
    if(ground>h+field.height)return;
    g.drawImage(field,0,ground-field.height);
    // Windsock ripples in short steps. The painted mast stays anchored.
    const sx=Math.round(w*.79),sy=ground-5;
    this._rect(sx,sy-22,1,22,'#22435e');
    this._rect(sx-1,sy-23,3,2,'#ffb475');
    for(let i=0;i<5;i++){
      const dy=this.reduced?0:Math.round(Math.sin(time*3-i*.84)*i*.39);
      this._rect(sx+1+i*3,sy-21+Math.floor(i*.75)+dy,3,5-Math.floor(i*.6),i%2?'#fff1c6':'#f67d69');
    }
    const distance=this.runwayDistance;
    this._rect(0,ground,w,22,this.night?'#273452':'#475e73');
    this._rect(0,ground,w,1,this.night?'#788dae':'#cad4c5');
    this._rect(0,ground+19,w,1,'#8ba0ad');
    for(let x=-Math.round(distance%33);x<w;x+=33){
      this._rect(x,ground+9,17,2,this.night?'#8295b4':'#e6dfbb');
      this._rect(x,ground+17,3,1,'#ffdc96');
      if(this.night){
        g.globalAlpha=.18;
        this._rect(x-2,ground+16,7,3,'#ffb963');
        g.globalAlpha=1;
      }
    }
    if(ground+21<h){
      g.drawImage(grass,0,ground+21);
      this._rect(0,ground+21+grass.height,w,h,this.night?'#0e1e35':'#204150');
    }
    // Contact shadow separates from the tires as the aircraft lifts.
    const clearance=Math.max(0,ground-plane.y-11*plane.scale);
    if(this.mode!=='crashed'&&clearance<40){
      const size=(1-clearance/40)*plane.scale;
      g.globalAlpha=.44*size;
      this._rect(plane.x-size*19,ground,32*size,2,'#0e253a');
      g.globalAlpha=1;
    }
  }
  _cssY(pixels){return pixels*this.h/this.cssHeight;}
  _cssX(pixels){return pixels*this.w/this.cssWidth;}
  _viewAnchor(view){
    if(view==='home')return{x:this.w*.5,y:this.h*.48,scale:this.cssWidth<550||this.cssHeight<720?1:1.5};
    if(view==='showcase')return{x:this.w*.5,y:this.h*.38,scale:this.cssWidth<550?1.3:1.65};
    if(this.questionLayout)return{x:this.w*.5,y:this._cssY(clamp(this.questionLayout.centerY,24,Math.max(24,this.cssHeight-24))),scale:this._cssX(this.questionLayout.size)/48};
    return{x:this.w*.5,y:this._cssY(Math.min(180,this.cssHeight*.3)),scale:this.cssWidth<550?.78:.9};
  }
  _flightAnchor(){
    const target=this._viewAnchor(this.flightView);
    if(this.viewTween){const a=this.viewTween,p=ease(a.progress);return{x:a.from.x*this.w+(target.x-a.from.x*this.w)*p,y:a.from.y*this.h+(target.y-a.from.y*this.h)*p,scale:a.from.scale+(target.scale-a.from.scale)*p};}
    return{...target,y:target.y-this._cssY(this.maneuverLift)};
  }
  _baseTilt(time){return-.075*this.takeoffP-this.climb*.12-(this.boostUntil>time?.06:0);}
  _rescuePose(time){
    const warning=Math.max(this.danger,this.staticStall);
    const oscillation=this.reduced?0:Math.sin(time*(warning===2?8:6.5));
    const pose={dip:this._cssY(warning*4+oscillation*(warning===2?11:warning?7:0)),tilt:warning*.04+(this.reduced?0:Math.sin(time*7.3)*(warning===2?.17:warning?.1:0)),wobble:this.reduced?0:this._cssX(Math.sin(time*9)*(warning===2?5:warning?3:0))};
    const a=this.action;if(!a||!['stall','recover','ascend'].includes(a.type))return pose;
    const p=a.type==='stall'?this.stallP:a.type==='recover'?this.recoverP:this.ascendP,blend=ease(clamp(p/.28,0,1));
    if(a.from)for(const key of ['dip','tilt','wobble'])pose[key]=a.from[key]+(pose[key]-a.from[key])*blend;
    if(a.type==='stall'){
      const pulse=Math.sin(Math.PI*p);pose.dip+=this._cssY(pulse*(this.stallLevel===2?85:60));pose.tilt+=pulse*(this.stallLevel===2?.62:.45);pose.wobble+=this._cssX(Math.sin(time*15)*pulse*4);
    }else{
      const target=a.type==='ascend'?90:65,lift=target*(1-Math.pow(1-p,3))+Math.sin(Math.PI*p)*25;
      pose.dip-=this._cssY(lift);pose.tilt-=Math.sin(Math.PI*p)*.32;
    }
    return pose;
  }
  _flightY(){return this._flightAnchor().y;}
  _impactPosition(){return{x:this.w*.62,y:this.groundY};}
  _planePose(time){
    if(this.mode==='home')return{...this._viewAnchor('home'),tilt:0};
    if(this.mode==='crashed'){
      const origin=this.crashOrigin||{...this._viewAnchor('question'),tilt:0},p=this.crashP,fall=clamp((p-.1)/(CRASH_IMPACT-.1),0,1);
      if(p>=CRASH_IMPACT)return{...this._impactPosition(),tilt:1.42,scale:origin.scale};
      const spiral=Math.sin(fall*Math.PI*2)*Math.sin(fall*Math.PI),destination={x:this.w*.62-(this.crashNose?.x||0),y:this.h*.77-(this.crashNose?.y||0)};
      return{x:origin.x+(destination.x-origin.x)*fall+this._cssX(32*spiral),y:origin.y+(destination.y-origin.y)*Math.pow(fall,1.65),tilt:origin.tilt+(1.42-origin.tilt)*ease(fall)+Math.sin(fall*Math.PI*4)*.3*Math.sin(fall*Math.PI),scale:origin.scale};
    }
    const anchor=this._flightAnchor(),home=this._viewAnchor('home'),rescue=this._rescuePose(time),bob=this.reduced?0:this._cssY(Math.sin(time*1.9)*3);
    if(this.action?.type==='takeoff'){const source=this.takeoffOrigin||{...home,tilt:0},targetY=anchor.y-this._cssY(40),p=this.takeoffP;return{x:source.x+(anchor.x-source.x)*p,y:source.y+(targetY-source.y)*p+bob*p,tilt:source.tilt+(this._baseTilt(time)-source.tilt)*p,scale:source.scale+(anchor.scale-source.scale)*p};}
    return{x:home.x+(anchor.x-home.x)*this.takeoffP+rescue.wobble,y:home.y+(anchor.y-home.y)*this.takeoffP+bob+rescue.dip,tilt:this._baseTilt(time)+rescue.tilt,scale:home.scale+(anchor.scale-home.scale)*this.takeoffP};
  }
  _planePosition(time){const{x,y}=this._planePose(time);return{x,y};}
  _plane(time,p=this._planePose(time)){
    this.lastPlanePose=p;
    if(this.mode==='crashed'&&this.crashP>=CRASH_IMPACT)return;
    const g=this.g,shake=this.mode==='crashed'&&this.crashP<.13&&!this.reduced?this._cssX(Math.sin(time*24)*5):0;
    g.save();g.translate(Math.round(p.x+shake),Math.round(p.y));g.rotate(p.tilt);g.scale(p.scale,p.scale);
    g.drawImage(this.aircraft,-24,-11);
    if(this.mode!=='crashed'&&!this.reduced){g.globalAlpha=.65;this._rect(16,Math.floor(time*14)%2?-5:-8,1,12,'#e4efdf');g.globalAlpha=1;}
    g.restore();
  }
  _trails(time,p=this._planePose(time)){
    if(this.reduced)return;
    if(this.mode==='crashed'){
      if(this.crashP>=CRASH_IMPACT)return;
      const strength=Math.sin(Math.PI*this.crashP/CRASH_IMPACT);
      this.g.globalAlpha=.16+strength*.2;
      // Small diagonal air streaks make the fall legible without shaking text.
      for(let i=0;i<10;i++){
        const distance=(time*48+i*19)%74;
        this._rect(p.x-28+i*7-distance*.2,p.y-10-distance,1,6+i%4*3,'#b4d2dc');
      }
      this.g.globalAlpha=1;return;
    }
    if(this.mode!=='flying')return;this.g.globalAlpha=.18;
    const boost=this.boostUntil>time,recovering=this.recoveryFxUntil>time;
    for(let i=0;i<(boost?9:5);i++){const length=(boost?24:12)+i*4,wind=((this.slipstream+i*21)%100);this._rect(p.x-25-wind,p.y+(i-(boost?4:2))*4,length,1,recovering?'#a1ecd7':boost?'#f8e3ac':i%2?'#e0eee0':'#aacbd4');}
    this.g.globalAlpha=1;
  }
  /** A local low-contrast aura fits inside the protected aircraft band. */
  _flightAura(time,plane){
    if(this.mode!=='flying')return;
    const warning=Math.max(this.danger,this.staticStall,this.action?.type==='stall'?this.stallLevel:0);
    const recovery=this.reduced?0:clamp((this.recoveryFxUntil-time)/1.9,0,1);
    if(!warning&&!recovery)return;
    const color=warning?'#e7b65f':'#9fe9d2',strength=warning?(.6+warning*.2):recovery;
    const width=26*plane.scale+this._cssX(9),height=12*plane.scale+this._cssY(4);
    this.g.globalAlpha=.07*strength;this._rect(plane.x-width,plane.y-height,width*2,height*2,color);
    this.g.globalAlpha=.14*strength;this._rect(plane.x-width+2,plane.y-height+2,width*2-4,1,color);
    this._rect(plane.x-width+2,plane.y+height-2,width*2-4,1,color);
    this.g.globalAlpha=1;
  }
  _effects(dt,time,plane=this._planePose(time)){
    let alive=0;
    for(const p of this.particles){p.life+=dt;if(p.life>=p.max)continue;this.particles[alive++]=p;p.x+=p.vx*dt;p.y+=p.vy*dt;this.g.globalAlpha=Math.max(0,1-p.life/p.max);this._rect(p.x,p.y,p.size,p.size,p.color);}
    this.particles.length=alive;this.g.globalAlpha=1;
    if(this.mode==='flying'&&(this.danger||this.staticStall||this.action?.type==='stall')){
      const strength=Math.max(this.danger,this.staticStall,this.action?.type==='stall'?this.stallLevel:0);
      const count=4+strength*2;
      for(let i=0;i<count;i++){
        const age=this.reduced?(i+.5)/count:((time*(.8+strength*.15)+i/count)%1);
        this.g.globalAlpha=(1-age)*(.35+strength*.09);
        const size=2+age*(2+strength);
        this._rect(plane.x-18*plane.scale-age*19,plane.y-2-age*8,size,size,i%2?'#8a91a0':'#bac2c1');
      }
      if(!this.reduced){
        // Two brief warm engine flecks, never a full-frame flash or strobe.
        for(let i=0;i<2;i++){
          const age=(time*.7+i*.47)%1;
          this.g.globalAlpha=(1-age)*.7;
          this._rect(plane.x-20*plane.scale-age*11,plane.y+2-age*4,1+(i%2),1,'#e7b65f');
        }
      }
      this.g.globalAlpha=1;
    }
    if(this.mode==='crashed'&&this.crashP<CRASH_IMPACT){
      const count=8+Math.floor(this.crashP*10);
      for(let i=0;i<count;i++){
        const age=this.reduced?(i+.5)/count:((this.crashP*3+i/count)%1);
        const x=plane.x-8-age*29,y=plane.y-4-age*18;
        this.g.globalAlpha=(1-age)*(.6+this.crashP*.25);
        this._rect(x,y,3+age*7,3+age*5,i%2?'#758392':'#b2a5a5');
      }
      if(!this.reduced)for(let i=0;i<6;i++){
        const age=(this.crashP*4+i/6)%1;
        this.g.globalAlpha=(1-age)*.8;
        this._rect(plane.x-5-age*25,plane.y+3+age*(i%2?7:-9),1+i%2,1,i%2?'#f3c27b':'#dfaa70');
      }
      this.g.globalAlpha=1;
    }
  }

  _impact(time){
    const{x,y}=this._impactPosition(),p=clamp((this.crashP-CRASH_IMPACT)/(1-CRASH_IMPACT),0,1),radius=this._cssX(8+ease(p)*54);
    this.g.globalAlpha=this.reduced?.75:1-p*.4;
    // A flat dust ring and rising puffs share the physical ground contact.
    for(let i=0;i<12;i++){const angle=i/12*Math.PI*2;this.g.globalAlpha=(1-p)*.55;this._rect(x+Math.cos(angle)*(radius+this._cssX(12)),y+Math.sin(angle)*radius*.16,4,1,'#d7c6a9');}
    this.g.globalAlpha=this.reduced?.75:1-p*.65;
    for(let i=0;i<20;i++){const angle=i/20*Math.PI*2;this._rect(x+Math.cos(angle)*radius,y+Math.sin(angle)*radius*.42-2,4+i%3,3+i%2,i%3?'#b7b0a0':'#e5c9aa');}
    // The wreck and dust share the exact ground contact used by the dive.
    this.g.globalAlpha=1;this._rect(x-7,y-2,11,3,'#c57b90');this._rect(x+2,y-3,6,2,'#ffe1bc');this._rect(x-2,y+1,3,2,'#294b60');
    for(let i=0;i<8;i++){const age=this.reduced?(i+.5)/8:((time*.3+i/8)%1);this.g.globalAlpha=(1-age)*.55;this._rect(x-3-age*8,y-5-age*18,3+age*5,3+age*4,i%2?'#64717f':'#a6a4a2');}this.g.globalAlpha=1;
  }
}
