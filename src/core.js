'use strict';
const IGCore=(()=>{
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const identity=s=>String(s??'').normalize('NFC').toLocaleLowerCase('pt-BR').trim();
 const creatorId=s=>{const value=String(s??'').trim();return /^@?[a-zA-Z0-9._]+$/.test(value)?value.replace(/^@/,'').toLowerCase():value;};
 const cmp=(a,b)=>String(a).localeCompare(String(b),'pt-BR');
 const STOP=new Set(('a o e de do da dos das em no na nos nas um uma uns umas eu me meu minha meus minhas voce voces vc vcs ce ces se te teu tua que quem qual quais como com por para pra pro porque pq mas mais muito muita ta to ja ai la aqui isso isto esse essa esses essas ele ela eles elas nos tu tem ter tenho tinha foi vai vou ir era ser sou so sim nao nem vei vey q k d n p po cara gente mesmo ainda ne tb tbm tambem bem bom boa agora depois hoje ontem tudo todo toda todos todas nada algo cada faz fazer ate quando onde ou ao aos as os pelo pela sem sobre seu sua seus suas the and you for tava sei agr ver desse'.split(' ')).map(norm));
 const LAUGH=/(?<!\p{L})(?:k{3,}|(?:ha){2,}h?|(?:rs){2,}r?|(?:ks){2,}k?)(?!\p{L})/iu;
 const SYSTEM=/^(?:.+? (?:alterou|mudou) (?:o tema|a foto|o nome)|.+? (?:adicionou|removeu) .+? (?:ao|do) grupo|(?:you|.+?) changed (?:the theme|the group name)|(?:voce|you) (?:entrou|saiu|joined|left)|as mensagens e chamadas sao protegidas|messages and calls are end.to.end encrypted)/i;
 function classify(text,assets=[],links=[]){
  const t=norm(text);
  if(SYSTEM.test(t))return 'system';
  if(/^(?:.+? )?liked a message$|^(?:.+? )?curtiu (?:uma|a) mensagem$/.test(t))return 'reaction';
  if(/^(?:.+? )?reacted .+ to (?:your|a) message$|^(?:.+? )?reagiu .+ (?:a|à) (?:sua|uma) mensagem$/.test(t))return 'reaction';
  if(/^(?:.+? )?(?:started|missed|ended) (?:an? )?(?:audio call|video call|video chat|call)$|^(?:video chat|audio call|video call) ended$/.test(t))return 'call';
  if(/^(?:.+? )?(?:iniciou|perdeu|encerrou|started|missed|ended) (?:uma |a )?(?:chamada|call)|^chamada (?:de audio|de video|encerrada)|^video call|^audio call|^you missed a/.test(t))return 'call';
  if(assets.some(x=>x.kind==='audio'))return 'audio';
  if(assets.some(x=>x.kind==='video'))return 'video';
  if(assets.some(x=>x.kind==='image'))return 'image';
  if(assets.length)return 'shared';
  if(links.length||/enviou um anexo|sent an attachment/.test(t))return 'shared';
  return 'text';
 }
 function counter(values){const m=new Map();for(const v of values)if(v!==undefined&&v!==null&&v!=='')m.set(v,(m.get(v)||0)+1);return m;}
 function rank(values,limit=10){const m=values instanceof Map?values:counter(values);return [...m].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count||cmp(a.name,b.name)).slice(0,limit);}
 function validDay(day){if(!/^\d{4}-\d{2}-\d{2}$/.test(day||''))return false;const t=new Date(day+'T00:00:00Z');return Number.isFinite(+t)&&t.toISOString().slice(0,10)===day;}
 function longest(days){const sorted=[...new Set(days)].sort();let run=0,best=0,prev='',end='';for(const d of sorted){run=prev&&Date.parse(d)-Date.parse(prev)===86400000?run+1:1;if(run>best){best=run;end=d;}prev=d;}return {days:best,end,start:end?new Date(Date.parse(end)-(best-1)*86400000).toISOString().slice(0,10):''};}
 function buildStats(model,start,end,owner=''){
  if(!validDay(start)||!validDay(end)||start>end)throw Error('Escolha um período válido.');
  const within=x=>validDay(x.day)&&x.day>=start&&x.day<=end;
  const all=model.messages.filter(within),messages=all.filter(x=>!['system','call','reaction'].includes(x.kind));
  const threadMap=new Map(model.threads.map(t=>[t.id,t]));
  const ambiguous=new Set(model.threads.filter(t=>!t.group&&identity(t.title)===identity(owner)&&t.participants.length!==1&&new Set(model.messages.filter(m=>m.thread===t.id).map(m=>identity(m.sender))).size===1).map(t=>t.id));
  const direction=m=>!owner?'unknown':ambiguous.has(m.thread)?m.directionHint||'unknown':identity(m.sender)===identity(owner)?'sent':'received';
  const own=messages.filter(m=>direction(m)==='sent');
  const received=messages.filter(m=>direction(m)==='received');
  const unattributed=messages.filter(m=>direction(m)==='unknown');
  const chatCount=counter(messages.map(x=>x.thread));
  const chats=rank(chatCount,chatCount.size).map(c=>{const t=threadMap.get(c.name);const active=messages.filter(m=>m.thread===c.name);return {id:c.name,name:t?.title||'Conversa',count:c.count,own:owner?active.filter(m=>direction(m)==='sent').length:null,unattributed:active.filter(m=>direction(m)==='unknown').length,group:!!t?.group};});
  const events={};for(const [key,list] of Object.entries(model.events))events[key]=list.filter(within);
  const text=own.filter(m=>m.kind==='text'&&m.text?.trim()).map(m=>m.text.trim());
  const wordMap=new Map();const wordDisplay=new Map();const emoji=new Map();
  const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('pt',{granularity:'grapheme'}):null;
  for(const value of text){
   for(const word of value.match(/\p{L}{3,}/gu)||[]){const k=norm(word);if(!STOP.has(k)&&!LAUGH.test(word)&&new Set(k).size>1){wordMap.set(k,(wordMap.get(k)||0)+1);if(!wordDisplay.has(k))wordDisplay.set(k,word.toLowerCase());}}
   const units=segmenter?[...segmenter.segment(value)].map(x=>x.segment):Array.from(value);
   for(const unit of units)if(/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(unit)){const k=unit.replace(/\ufe0f/g,'');emoji.set(k,(emoji.get(k)||0)+1);}
  }
  const monthKeys=[];let cursor=start.slice(0,7);while(cursor<=end.slice(0,7)){monthKeys.push(cursor);const d=new Date(cursor+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);cursor=d.toISOString().slice(0,7);if(monthKeys.length>240)throw Error('O período selecionado é muito longo.');}
  const monthly=monthKeys.map(month=>({month,messages:messages.filter(x=>x.day.startsWith(month)).length,sent:own.filter(x=>x.day.startsWith(month)).length,likes:(events.likes||[]).filter(x=>x.day.startsWith(month)).length,views:(events.storyViews||[]).filter(x=>x.day.startsWith(month)).length}));
  const daily=rank(messages.map(x=>x.day),1)[0];
  const sentDays=new Set(own.map(x=>x.day));const days=new Set(messages.map(x=>x.day));
  const weekday=Array(7).fill(0);for(const m of messages)weekday[(new Date(m.day+'T12:00:00Z').getUTCDay()+6)%7]++;
  const authoredKinds=Object.fromEntries(['text','shared','audio','image','video'].map(k=>[k,own.filter(x=>x.kind===k).length]));
  const creatorRanking=key=>rank((events[key]||[]).map(x=>creatorId(x.author)));
  const hash=new Map();for(const p of events.likes||[])for(const t of new Set((p.caption?.match(/#[\p{L}\p{N}_]+/gu)||[]).map(identity)))hash.set(t,(hash.get(t)||0)+1);
  const topStory=(events.storyInsights||[]).filter(x=>Number.isFinite(x.reach)).sort((a,b)=>b.reach-a.reach||cmp(a.day,b.day))[0]||null;
  const coverage=key=>{const d=(events[key]||[]).map(x=>x.day).sort();return d.length?{start:d[0],end:d[d.length-1]}:null;};
  const followers=new Set(model.connections.followers.map(x=>norm(x.username)).filter(Boolean));const following=new Set(model.connections.following.map(x=>norm(x.username)).filter(Boolean));
  const available={...model.available};
  const result={start,end,owner,ownerKnown:!!owner,available,messages:messages.length,sent:own.length,received:received.length,unattributed:unattributed.length,calls:all.filter(x=>x.kind==='call').length,reactions:all.filter(x=>x.kind==='reaction').length,systemEvents:all.filter(x=>x.kind==='system').length,activeChats:chats.length,directChats:chats.filter(c=>!c.group).length,groups:chats.filter(c=>c.group).length,
   chats,chatsDirect:chats.filter(c=>!c.group),chatsGroups:chats.filter(c=>c.group),activeDays:days.size,sentDays:sentDays.size,streak:longest([...days]),sentStreak:longest([...sentDays]),messagesPerActiveDay:days.size?Math.round(messages.length/days.size*10)/10:0,
   topChatShare:messages.length&&chats.length?Math.round(chats[0].count/messages.length*1000)/10:0,kindCounts:authoredKinds,textSample:text.length,laughMessages:text.filter(t=>LAUGH.test(t)).length,words:rank(wordMap,12).map(w=>({...w,name:wordDisplay.get(w.name)||w.name})),emoji:rank(emoji,8),
   likes:(events.likes||[]).length,saved:(events.saved||[]).length,comments:(events.comments||[]).length,likedComments:(events.likedComments||[]).length,storyLikes:(events.storyLikes||[]).length,storyViews:(events.storyViews||[]).length,
   ownStories:(events.stories||[]).length,reposts:(events.reposts||[]).length,storyTypes:{image:(events.stories||[]).filter(x=>x.mediaKind==='image').length,video:(events.stories||[]).filter(x=>x.mediaKind==='video').length},topStory,
   likedCreators:new Set((events.likes||[]).map(x=>creatorId(x.author)).filter(Boolean)).size,likedRanking:creatorRanking('likes'),storyViewRanking:creatorRanking('storyViews'),storyLikeRanking:creatorRanking('storyLikes'),savedRanking:creatorRanking('saved'),hashtags:rank(hash,8),
   monthly,weekday,busiestMonth:monthly.reduce((a,b)=>b.messages>a.messages?b:a,monthly[0]),busiestDay:daily?{day:daily.name,count:daily.count}:null,viewCoverage:coverage('storyViews'),
   connections:{followers:followers.size,following:following.size,mutual:[...followers].filter(x=>following.has(x)).length,closeFriends:new Set(model.connections.closeFriends.map(x=>norm(x.username)).filter(Boolean)).size},
   audit:{messageSum:own.length+received.length+unattributed.length,monthlySum:monthly.reduce((n,x)=>n+x.messages,0),likesSum:monthly.reduce((n,x)=>n+x.likes,0),viewsSum:monthly.reduce((n,x)=>n+x.views,0),undatedMessages:model.messages.filter(x=>!validDay(x.day)).length,sourceFiles:model.fileCount,formats:[...model.formats]}
  };
  if(result.audit.monthlySum!==result.messages||owner&&result.audit.messageSum!==result.messages)throw Error('Falha na conferência dos totais de mensagens.');
  if(result.audit.likesSum!==result.likes||result.audit.viewsSum!==result.storyViews)throw Error('Falha na conferência dos totais de atividade.');
  return result;
 }
 function ranges(model){
  const days=[...model.messages,...Object.values(model.events).flat()].map(x=>x.day).filter(validDay).sort();
  const end=validDay(model.period.end)?model.period.end:days.at(-1)||new Date().toISOString().slice(0,10);
  const start=validDay(model.period.start)?model.period.start:days[0]||end;
  const years=[...new Set(days.map(x=>x.slice(0,4)))].sort().reverse();if(!years.includes(end.slice(0,4)))years.unshift(end.slice(0,4));
  return [{id:'all',label:'Todo o período',start,end},...years.map(y=>({id:y,label:y,start:start>y+'-01-01'&&start.slice(0,4)===y?start:y+'-01-01',end:end<y+'-12-31'&&end.slice(0,4)===y?end:y+'-12-31'})).filter(r=>r.start<=r.end)];
 }
 return {norm,identity,rank,classify,validDay,longest,buildStats,ranges};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=IGCore;
