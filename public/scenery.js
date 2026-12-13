// Original pixel scenery. Each strip is painted once at the resolution of
// the game world. A frame only needs opaque sky bands and a few small blits.
function strip(width,height,paint){
  const image=document.createElement('canvas');
  image.width=width;
  image.height=height;
  const g=image.getContext('2d');
  const box=(x,y,w,h,color)=>{
    g.fillStyle=color;
    g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
  };
  paint(box);
  return image;
}

const day={
  crag:['#7799b7','#90b3c5','#abc7d4','#cfe2df','#fff4d7'],
  foothill:['#5989a2','#6e9dae','#82b0b9'],
  pine:['#467e89','#386876','#295968','#1e4859'],
  tower:['#2a5169','#46728a','#96babc','#e6e2bd','#d0f0e2'],
  meadow:['#86ad84','#54887a','#406f6e','#2a5962','#204150'],
  sunlit:'#ffdd97',beacon:'#ff735e'
};
const night={
  crag:['#324777','#405b87','#536f9e','#7792b8','#96b3cf'],
  foothill:['#283f65','#314c73','#3e5a80'],
  pine:['#213953','#1b304a','#162944','#12243d'],
  tower:['#10223d','#284361','#567396','#90aac3','#ffd193'],
  meadow:['#345462','#203e53','#1b344c','#142c44','#0e1e35'],
  sunlit:'#ffc779',beacon:'#ff8968'
};

// Irregular ridges follow a hand-drawn alpine skyline. The middle stays
// low and quiet behind the plane and the heading, even in portrait.
const summits=[[0,.55],[.05,.68],[.075,.64],[.145,.98],[.19,.75],[.217,.8],
  [.29,.50],[.317,.59],[.387,.32],[.445,.44],[.52,.26],[.603,.41],
  [.637,.35],[.73,.69],[.76,.62],[.815,.85],[.89,.57],[.933,.74],[1,.48]];
function mountains(w,h,palette,random){
  return strip(w,h,box=>{
    let next=1;
    for(let x=0;x<w;x++){
      const u=x/w;
      while(summits[next][0]<u)next++;
      const [a,left]=summits[next-1],[b,right]=summits[next];
      const elevation=left+(right-left)*(u-a)/(b-a);
      const rock=Math.sin(x*.31)*1.1+Math.sin(x*.87)*.7+random(x+312)*1.6;
      const top=Math.max(0,Math.round(h*(1-elevation)-rock));
      const lit=left>right;
      const facet=Math.sin(x*.55)+Math.sin(x*.153)*1.8;
      const snow=Math.max(0,Math.round(h*(elevation-.63)*.63+facet+rock*.7));
      const colors=palette.crag;
      box(x,top,1,h-top,colors[0]);
      // Short diagonal facets taper towards the valley instead of
      // extending a straight seam from each summit to the ground.
      const length=Math.round((h-top)*(.25+.39*(u-a)/(b-a))+facet*2);
      if(lit&&length>0)box(x,top,1,length,colors[1]);
      // Snow fingers and shadow lines trail down the slopes.
      if(snow>0){
        box(x,top,1,snow,colors[lit?4:3]);
        if(facet<.35)box(x,top+Math.floor(snow*.55),1,Math.ceil(snow*.65),colors[lit?3:2]);
      }
      if(facet>1)box(x,top+snow,1,Math.ceil(facet*h*.05),colors[lit?2:1]);
      const fog=Math.max(top,Math.floor(h*(.69+.06*Math.sin(x*.06))+rock*.6));
      box(x,fog,1,h-fog,colors[1]);
      box(x,Math.max(fog,Math.floor(h*.87)),1,Math.floor(h*.14)+1,colors[2]);
    }
  });
}

function forest(w,h,palette,random){
  return strip(w,h,box=>{
    for(let row=0;row<3;row++){
      for(let x=0;x<w;x++){
        const slope=Math.abs(x/w-.5)*.8;
        const undulation=Math.sin(x*.043+row*2)*.08+Math.sin(x*.093+row*5)*.036;
        const y=Math.max(0,Math.round(h*(.5-slope*.78+row*.18+undulation)-random(x+row*317)*3));
        box(x,y,1,h-y,row<2?palette.foothill[2-row]:palette.pine[0]);
      }
    }
    for(let i=0;i<w/2;i++){
      const x=Math.floor(random(i+21)*w),size=3+Math.floor(random(i+365)*h*(.09+.25*Math.abs(x/w-.5)));
      const base=h-2-Math.floor(random(i+290)*4);
      box(x-1,base,3,h-base,palette.pine[1]);
      fir(box,x,base,size,palette.pine[1],palette.pine[1]);
    }
  });
}

function fir(box,x,y,size,shade,light){
  box(x,y-size,1,size,shade);
  for(let i=1;i<size*.9;i++){
    const spread=(i/size)*3.5;
    const radius=Math.floor(i*.145+size*.095*(spread%1));
    if(!radius)continue;
    box(x-radius,y-size+i,radius+1,1,shade);
    box(x+1,y-size+i,radius,1,light);
  }
}

function airfield(w,h,p,random){
  return strip(w,h,box=>{
    const [ink,shade,wall,edge,glass]=p.tower;
    const floor=h-4;
    for(let i=0;i<Math.floor(w/4);i++){
      const x=Math.floor(random(i+400)*w),size=3+Math.floor(random(i+55)*9);
      box(x,floor-size,6,size,shade);
      box(x+1,floor-size,5,1,wall);
      if(i%3===0)box(x+2,floor-size+2,2,1,p.sunlit);
    }
    // A little control tower, with a glazed gallery, rail and beacon.
    const tx=Math.round(w*.115),ty=floor-(w<180?19:27);
    box(tx-5,ty,11,floor-ty,ink);
    box(tx-4,ty,5,floor-ty,shade);
    box(tx+1,ty,4,floor-ty,wall);
    for(let y=ty+5;y<floor-1;y+=5)box(tx+2,y,2,2,ink);
    box(tx-8,ty-3,17,5,ink);
    box(tx-10,ty-9,21,7,ink);
    box(tx-11,ty-10,23,2,ink);
    box(tx-9,ty-11,19,1,edge);
    box(tx-5,ty-13,8,2,shade);
    box(tx-3,ty-19,1,6,ink);
    box(tx-4,ty-20,3,2,p.beacon);
    if(p===night){
      box(tx-6,ty-22,7,6,'#ff746521');
      box(tx-5,ty-21,5,4,'#ff985d38');
      box(tx-11,ty-10,23,8,'#ffbd802b');
    }
    box(tx+5,ty-15,1,4,ink);
    for(let i=0;i<5;i++){
      box(tx-9+i*4,ty-8,3,4,i<2?wall:glass);
      box(tx-9+i*4,ty-5,3,1,i<2?shade:wall);
    }
    box(tx-11,ty-2,23,1,edge);
    box(tx-11,ty-1,23,1,ink);
    // Hangar roofs catch the same light as the mountain ridges.
    for(const x of [tx-33,Math.round(w*.91)]){
      box(x-15,floor-9,32,9,shade);
      box(x-12,floor-7,24,7,ink);
      box(x-13,floor-10,28,2,wall);
      box(x-9,floor-12,20,2,edge);
      for(let j=-10;j<=9;j+=4)box(x+j,floor-6,3,2,glass);
    }
    for(let i=0;i<14;i++){
      const x=Math.floor(random(i+96)*w);
      if(Math.abs(x-tx)<16||Math.abs(x/w-.5)<.2)continue;
      fir(box,x,floor,9+Math.round(random(i+544)*14),p.pine[3],p.pine[2]);
    }
    box(0,floor,w,4,p.meadow[1]);
    box(0,floor,w,1,p.meadow[0]);
    for(let x=4;x<w;x+=21){
      box(x,floor-2,1,2,ink);
      box(x-1,floor-3,3,1,p.sunlit);
    }
  });
}

function verge(w,h,p,random){
  return strip(w,h,box=>{
    for(let row=0;row<5;row++){
      const y=Math.floor(h*[0,.04,.15,.4,.73][row]);
      box(0,y,w,h-y,p.meadow[row]);
      for(let i=0;i<w*.46;i++){
        const x=random(i+row*183)*w;
        const line=y+random(i+row*291)*(.16*h);
        box(x,line,1+random(i+213)*6,1,p.meadow[Math.min(4,row+1)]);
      }
    }
    for(let i=0;i<w*.13;i++){
      const x=random(i+226)*w,y=h*(.13+random(i+856)*.27);
      box(x,y,1,3,p.meadow[3]);
      box(x-1,y,2,1,i%4?p.meadow[0]:p.sunlit);
    }
    // Pine silhouettes frame the controls in the foreground.
    for(let i=0;i<16;i++){
      const u=random(i+469)*.22,x=(i%2?u:1-u)*w;
      const height=Math.floor(h*(.39+random(i+94)*.43-u*1.6));
      fir(box,Math.floor(x),h+1,height,p.meadow[4],p.meadow[4]);
    }
  });
}

export function paintValley(width,height,dark,random){
  const p=dark?night:day;
  const range=Math.max(24,Math.round(Math.min(height*.26,width*.36,114)));
  return {
    peaks:mountains(width,range,p,random),
    woods:forest(width,Math.ceil(range*.6),p,random),
    field:airfield(width,56,p,random),
    grass:verge(width,Math.max(30,Math.round(height*.4)),p,random)
  };
}

// Slender cirrus, a small cumulus and a billowing bank. Each set of arcs
// produces one continuous pixel silhouette, shaded from the right.
const shapes=[
  [[8,3],[16,5],[23,4],[32,2]],
  [[6,4],[13,7],[20,12],[29,7],[36,3]],
  [[9,4],[19,9],[26,8],[34,15],[44,10],[51,6],[59,3]]
];
const cloudTones=[
  ['#8bbccf','#c4e3e5','#eef5e5','#fff9de'],
  ['#776696','#b88eaf','#f3acac','#ffdfb2'],
  ['#293e66','#455b88','#6581ad','#9ab6cf']
];
const cloud=(arcs,colors)=>strip(arcs.at(-1)[0]+7,20,box=>{
  for(let x=1;x<arcs.at(-1)[0]+5;x++){
    let top=0,light=0;
    for(const [center,r] of arcs){
      const size=Math.sqrt(Math.max(0,r*r-((x-center)*.91)**2));
      if(size>=top){top=size;light=x-center;}
    }
    const y=16-Math.round(top);
    if(!top)continue;
    box(x,y,1,18-y,colors[0]);
    box(x,y,1,16-y,colors[1]);
    box(x,y,1,Math.min(16-y,Math.max(1,Math.round(top*.44+light*.45))),colors[2]);
    if(light>=-2)box(x,y,1,1,colors[3]);
  }
  box(0,16,13,1,colors[1]);
  box(8,18,8,1,colors[0]);
  box(arcs.at(-1)[0]-6,15,12,1,colors[2]);
});
export function paintSkies(){
  const clouds=cloudTones.map(tones=>shapes.map(arcs=>cloud(arcs,tones)));
  // Low-opacity concentric pixel rings give a halo without a blur pass.
  const bodies=['#fff0b0','#ffb478','#bbeaff'].map((light,zone)=>strip(81,81,box=>{
    for(const [radius,opacity] of [[40,'09'],[32,'0c'],[25,'12'],[19,'1b'],[15,'25']]){
      for(let y=-radius;y<=radius;y++){
        const span=Math.round(Math.sqrt(radius*radius-y*y));
        box(40-span,40+y,span*2+1,1,light+opacity);
      }
    }
    const r=zone===1?15:11;
    for(let y=-r;y<=r;y++){
      const span=Math.round(Math.sqrt(r*r-y*y));
      let length=span*2+1;
      if(zone===2&&Math.abs(y+4)<=r){
        length=Math.min(length,span+6-Math.round(Math.sqrt(r*r-(y+4)**2)));
      }
      if(length>0)box(40-span,40+y,length,1,zone===2?'#e1faff':y>r*.38?light:'#fff8cb');
    }
  }));
  return {clouds,bodies};
}
