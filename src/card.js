'use strict';
const IGCard=(()=>{
 const fmt=n=>Number(n).toLocaleString('pt-BR');
 function fit(ctx,text,x,y,width,size,weight='700',color='#3e214b'){
  ctx.fillStyle=color;let s=size;ctx.font=`${weight} ${s}px Arial, sans-serif`;while(ctx.measureText(text).width>width&&s>16){s--;ctx.font=`${weight} ${s}px Arial, sans-serif`;}ctx.fillText(text,x,y);return s;
 }
 function wrap(ctx,text,x,y,width,lineHeight,maxLines=2){
  const units=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('pt',{granularity:'grapheme'}).segment(text)].map(x=>x.segment):Array.from(text);
  let line='',lines=[];for(const c of units){if(ctx.measureText(line+c).width>width&&line){lines.push(line);line=c;}else line+=c;}if(line)lines.push(line);
  const shown=lines.slice(0,maxLines);if(lines.length>maxLines)shown[maxLines-1]=shown[maxLines-1].slice(0,-1)+'…';shown.forEach((l,i)=>ctx.fillText(l,x,y+i*lineHeight));return shown.length;
 }
 function draw(ctx,{profile,stats:s,metrics,hidden=false,period,year}){
  const g=ctx.createLinearGradient(0,0,1080,1920);g.addColorStop(0,'#ffd29b');g.addColorStop(.52,'#efacd0');g.addColorStop(1,'#c7b0f7');ctx.fillStyle=g;ctx.fillRect(0,0,1080,1920);
  ctx.strokeStyle='#ffffff70';ctx.lineWidth=3;for(const [x,y,r] of [[1010,120,240],[1010,120,180],[-70,1600,200]]){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();}
  fit(ctx,'Instagram Wrapped',76,110,920,34,'700');
  fit(ctx,'SEU ANO.',70,340,940,146,'800');fit(ctx,'DO SEU',70,494,940,146,'800');fit(ctx,'JEITO.',70,648,940,146,'800');
  fit(ctx,hidden?'Minha retrospectiva':'@'+profile.username,80,740,920,42,'700');fit(ctx,period,80,790,920,28,'400');
  ctx.strokeStyle='#3e214b40';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(80,838);ctx.lineTo(1000,838);ctx.stroke();
  metrics.slice(0,4).forEach((m,i)=>{const x=80+(i%2)*480,y=976+Math.floor(i/2)*205;fit(ctx,fmt(m.value),x,y,420,118,'800');fit(ctx,m.label,x+4,y+55,420,29,'400');});
  const top=s.chatsDirect[0]||s.chats[0];ctx.fillStyle='#452852';ctx.beginPath();ctx.roundRect(70,1295,940,310,30);ctx.fill();
  if(top){fit(ctx,'A CONVERSA QUE MAIS RENDEU',105,1357,865,26,'700','#f9d6eb');ctx.font='700 65px Arial, sans-serif';ctx.fillStyle='#fff3fb';const n=wrap(ctx,hidden?'Minha conversa favorita':top.name,105,1445,860,77,2);fit(ctx,fmt(top.count)+' mensagens',108,1515+(n-1)*77,850,30,'400','#f9d6eb');}
  else{fit(ctx,'DO SEU JEITO, TODOS OS DIAS.',105,1403,860,46,'700','#fff3fb');fit(ctx,String(year),105,1500,860,65,'700','#f9d6eb');}
  if(s.words[0]){fit(ctx,'“'+s.words[0].name+'”',82,1712,920,57,'700');fit(ctx,'A palavra que virou sua assinatura',83,1764,920,28,'400');}
  else{fit(ctx,'O próximo capítulo é seu.',80,1735,920,47,'700');}
  ctx.strokeStyle='#3e214b40';ctx.beginPath();ctx.moveTo(80,1835);ctx.lineTo(1000,1835);ctx.stroke();fit(ctx,'Sua história em '+year,80,1883,920,26,'600');
 }
 return {draw,fit,wrap};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=IGCard;
