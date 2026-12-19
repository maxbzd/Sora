// Draw the print once at high resolution. Move only the veil between the ridges.
function drawRelief(holder, lake) {
 const W=2400,H=1400, water=.819
 let seed=lake?913:255
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const grey=v=>'rgb('+v+' '+v+' '+v+')'
 function layer(name,top){
  const c=document.createElement('canvas')
  c.className=name
  c.style.top=(top*100)+'%'
  c.width=W;c.height=H*(1-top)
  holder.append(c)
  const ctx=c.getContext('2d')
  ctx.scale(W,H)
  ctx.translate(0,-top)
  return ctx
 }
 function bloom(ctx,x,y,w,h,value){
  ctx.save()
  ctx.translate(x,y);ctx.scale(w,h)
  const g=ctx.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,'rgba(255,255,255,'+value+')')
  g.addColorStop(.47,'rgba(255,255,255,'+value*.38+')')
  g.addColorStop(1,'rgba(255,255,255,0)')
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2)
  ctx.restore()
 }
 const back=layer('distance',0)
 back.fillStyle='black'
 back.fillRect(0,0,1,1)
 bloom(back,.48,.755,.97,.43,.096)
 bloom(back,.17,.705,.44,.244,.18)
 bloom(back,.86,.69,.32,.205,.19)
 bloom(back,.52,.76,.95,.238,lake?.36:.31)
 bloom(back,lake?.55:.395,.742,.29,.098,.42)
 for(let i=0;i<550;i++){
  const x=random(),y=.68*random()
  back.fillStyle=grey(20+random()**4*108)
  back.fillRect(x,y,1/W,1/H)
 }
 // Interpolate a hand-drawn skyline and roughen its edge at successively finer scales.
 function ridge(ctx,knots,rough,tone,haze){
  const heights=new Float32Array(W+1)
  function add(values,scale){
   for(let j=0;j<=W;j++){
    const t=j/W*(values.length-1),k=Math.min(values.length-2,Math.floor(t))
    heights[j]+=scale*(values[k]+(values[k+1]-values[k])*(t-k))
   }
  }
  add(knots,1)
  for(let n=19;n<2*W;n=n*2-1){
   add(Array.from({length:n},()=>random()*2-1),rough)
   rough*=.595
  }
  ctx.beginPath()
  for(let j=0;j<=W;j++)ctx.lineTo(j/W,heights[j])
  ctx.lineTo(1,1);ctx.lineTo(0,1);ctx.closePath()
  const g=ctx.createLinearGradient(0,Math.min(...knots),0,Math.max(...knots)+.035)
  g.addColorStop(0,grey(tone*.58));g.addColorStop(.55,grey(tone+4))
  g.addColorStop(1,grey(tone+haze))
  ctx.fillStyle=g;ctx.fill()
 }
 if(lake){
  ridge(back,[.63,.64,.598,.667,.68,.711,.695,.668,.61,.65,.608],.019,64,37)
  ridge(back,[.62,.664,.71,.693,.743,.752,.713,.732,.69,.59,.65],.014,43,66)
  ridge(back,[.63,.71,.732,.769,.747,.775,.769,.74,.668,.717,.681],.013,27,63)
 }else{
  ridge(back,[.636,.615,.649,.685,.715,.72,.689,.697,.662,.597,.635,.617,.55],.017,66,42)
  ridge(back,[.665,.69,.645,.688,.703,.738,.746,.708,.726,.681,.65,.693,.635],.014,45,47)
  ridge(back,[.599,.645,.703,.73,.788,.758,.773,.743,.69,.724,.697,.652,.625],.012,29,55)
 }
 const veil=layer('veil',.5)
 for(let i=0;i<36;i++){
  bloom(veil,random(),.722+random()*.1,.04+random()*.18,.01+random()*.04,.025+random()*.105)
 }
 veil.globalCompositeOperation='destination-in'
 const fade=veil.createLinearGradient(0,0,1,0)
 fade.addColorStop(0,'transparent');fade.addColorStop(.16,'white')
 fade.addColorStop(.84,'white');fade.addColorStop(1,'transparent')
 veil.fillStyle=fade;veil.fillRect(0,.5,1,.5)
 const near=layer('near',.5)
 if(lake){
  ridge(near,[.62,.696,.724,.762,.792,.805,.807,.786,.728,.614,.65],.011,12,30)
  ridge(near,[.76,.716,.769,.80,.834,.858,.823,.789,.76,.727,.688],.009,5,18)
  // A narrow reflection is broken up by horizontal cuts of varying length.
  const reflection=document.createElement('canvas')
  reflection.width=W;reflection.height=H/2
  const flat=reflection.getContext('2d')
  flat.drawImage(back.canvas,0,-H/2);flat.drawImage(near.canvas,0,0)
  near.save()
  near.beginPath();near.rect(0,water,1,1-water);near.clip()
  near.fillStyle='#030303';near.fillRect(0,water,1,.2)
  for(let i=0;i<155;i++){
   const a=i/155,y=water+i/H
   near.globalAlpha=.94*(1-a)**2*(.69+random()*.45)
   const sx=(random()-.5)*(.006+a*.16)
   const sy=(water-a*.136-random()*.005)*H
   near.drawImage(reflection,0,sy-H/2,W,1,sx,y,1,1/H)
  }
  for(let i=0;i<320;i++){
   near.globalAlpha=random()*.8
   near.fillStyle=grey(90+random()*134)
   near.fillRect(.52+(random()+random()-1)*.22,water+random()**2*.044,random()**3*.026,.00085)
  }
  near.restore()
  bloom(near,.534,.831,.167,.046,.103)
  ridge(near,[.653,.77,.806,.832,.94,.99,.894,.845,.813,.775,.752],.006,1,0)
 }else{
  ridge(near,[.694,.718,.763,.772,.804,.819,.791,.766,.716,.699,.655],.013,16,36)
  ridge(near,[.689,.737,.701,.763,.792,.823,.852,.814,.79,.811,.741,.731,.702],.012,8,18)
  ridge(near,[.718,.736,.813,.862,.868,.91,.873,.832,.773,.783,.752],.009,1,4)
 }
}
