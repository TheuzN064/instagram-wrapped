'use strict';
const IGImport=(()=>{
 const Core=typeof IGCore!=='undefined'?IGCore:require('./core.js');
 const MONTHS={jan:1,january:1,janeiro:1,fev:2,feb:2,february:2,fevereiro:2,mar:3,march:3,marco:3,abr:4,apr:4,april:4,abril:4,mai:5,may:5,maio:5,jun:6,june:6,junho:6,jul:7,july:7,julho:7,ago:8,aug:8,august:8,agosto:8,set:9,sep:9,september:9,setembro:9,out:10,oct:10,october:10,outubro:10,nov:11,november:11,novembro:11,dez:12,dec:12,december:12,dezembro:12};
 function parseDate(value){
  if(typeof value==='number'||typeof value==='string'&&/^\d{10,13}$/.test(value)){const n=Number(value);const d=new Date(n*(n<1e11?1000:1));return Number.isFinite(+d)?{day:d.toISOString().slice(0,10),hour:d.getUTCHours(),stamp:+d}:{};}
  const t=Core.norm(value);let m=t.match(/\b(\d{4})[-:](\d{2})[-:](\d{2})(?:t|\s|$)/);if(m){const day=m.slice(1,4).join('-');return Core.validDay(day)?{day,...(t.includes('t')&&Number.isFinite(Date.parse(value))?{stamp:Date.parse(value)}:{})}:{};}
  m=t.match(/\b([a-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})(?:\s+(\d{1,2}):(\d{2})(?:\s*(da manha|da tarde\/noite|am|pm))?)?/);
  if(!m||!MONTHS[m[1]])return {};
  const day=`${m[3]}-${String(MONTHS[m[1]]).padStart(2,'0')}-${m[2].padStart(2,'0')}`;if(!Core.validDay(day))return{};
  let hour=m[4]===undefined?null:Number(m[4]);if(hour!==null&&m[6])hour=hour%12+(/tarde|pm/.test(m[6])?12:0);
  return {day,...(hour!==null&&hour<24?{hour,minute:Number(m[5]||0)}:{})};
 }
 function decode(s){if(typeof s!=='string')return s;if(!/[ÃÂð]/.test(s)||[...s].some(c=>c.codePointAt(0)>255))return s;try{return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from([...s].map(c=>c.charCodeAt(0))));}catch{return s;}}
 function repair(value){if(typeof value==='string')return decode(value);if(Array.isArray(value))return value.map(repair);if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,repair(v)]));return value;}
 function canonical(path){let p=String(path).replace(/\\/g,'/').replace(/^\/+/, '');const marker=p.search(/(?:^|\/)(?:your_instagram_activity|connections|personal_information|logged_information|security_and_login_information)\//);if(marker>=0)p=p.slice(marker+(p[marker]==='/'?1:0));return p;}
 function category(path){const p=canonical(path).toLowerCase();if(!/\.(html|json)$/i.test(p))return null;
  if(/(?:^|\/)messages\/(?:inbox|message_requests|archived_threads|filtered_threads)\/[^/]+\/message_\d+\.(?:html|json)$/.test(p))return 'messages';
  if(/(?:^|\/)threads\//.test(p))return null;
  if(/personal_information\/(?:personal_information|instagram_profile_information)\.(html|json)$/.test(p))return 'profile';
  if(/followers_and_following\/followers_\d+\./.test(p))return 'followers';
  if(/followers_and_following\/following\./.test(p))return 'following';
  if(/followers_and_following\/close_friends\./.test(p))return 'closeFriends';
  const files={liked_posts:'likes',saved_posts:'saved',post_comments:'comments',reels_comments:'comments',liked_comments:'likedComments',story_likes:'storyLikes',stories_viewed:'storyViews',reposts:'reposts'};
  const stem=p.split('/').pop().replace(/\.(html|json)$/,'').replace(/_\d+$/,'');
  if(files[stem])return files[stem];
  if(/your_instagram_activity\/media\/stories\./.test(p))return 'stories';
  if(/past_instagram_insights\/stories\./.test(p))return 'storyInsights';
  if(/(?:^|\/)start_here\.html$/.test(p))return 'index';return null;
 }
 function model(){return {profile:{username:'',name:''},period:{start:'',end:''},messages:[],threads:[],events:{likes:[],saved:[],comments:[],likedComments:[],storyLikes:[],storyViews:[],stories:[],storyInsights:[],reposts:[]},connections:{followers:[],following:[],closeFriends:[]},available:{},formats:new Set(),fileCount:0,diagnostics:[]};}
 const lines=node=>{if(!node)return '';if(node.nodeType===3)return node.nodeValue||'';if(['SCRIPT','STYLE'].includes(node.tagName))return '';const block=/^(DIV|P|TR|TD|LI|TABLE|H\d|BR|DT|DD|UL)$/.test(node.tagName);return (block?'\n':'')+[...node.childNodes].map(lines).join('')+(block?'\n':'');};
 const cleanText=node=>lines(node).split(/\r?\n/).map(s=>s.trim()).filter(Boolean).join('\n');
 function fieldsOf(box){const pairs=[];for(const row of box.querySelectorAll('tr')){const cells=[...row.children].filter(x=>x.tagName==='TD'||x.tagName==='TH');let label='',value='';if(cells.length===2&&!cells.some(c=>c.querySelector('table'))){label=cleanText(cells[0]);value=cleanText(cells[1]);}else if(cells.length===1&&!cells[0].querySelector('table')){const c=cells[0],children=[...c.children];label=[...c.childNodes].filter(x=>x.nodeType===3).map(x=>x.nodeValue).join('').trim();if(label)value=children.map(cleanText).filter(Boolean).join('\n');else if(children.length>=2){label=cleanText(children[0]);value=children.slice(1).map(cleanText).join('\n');}}if(label&&value)pairs.push([label,value]);}return pairs;}
 const field=(pairs,...keys)=>pairs.find(([k])=>keys.some(x=>Core.norm(k)===Core.norm(x)))?.[1]||'';
 const mediaKind=uri=>/\.(?:mp4|mov|webm)(?:\?|$)/i.test(uri)?'video':/\.(?:ogg|mp3|m4a|wav)(?:\?|$)/i.test(uri)?'audio':/\.(?:jpg|jpeg|png|webp|gif)(?:\?|$)/i.test(uri)?'image':'';
 function header(model,doc){const aside=doc.querySelector('aside');if(!aside)return;const text=cleanText(aside);const u=text.match(/(?:Gerado por|Generated by)\s+(\S+)\s+(?:em|on)/i)?.[1];if(u){if(model.profile.username&&model.profile.username!==u)throw Error('Há arquivos de contas diferentes. Importe uma conta por vez.');model.profile.username=u;}const times=[...aside.querySelectorAll('time[datetime]')].map(x=>x.getAttribute('datetime').slice(0,10));if(times.length>=3){model.period.start=times[1];model.period.end=times[2];}}
 function parseHTML(model,path,source,DOMParserClass){
  const c=category(path);if(!c)return;const inert=source.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/\b(src|srcset|href|poster)\s*=/gi,'data-ig-$1=');
  const doc=new DOMParserClass().parseFromString(inert,'text/html');header(model,doc);if(c==='index')return;
  const main=doc.querySelector('main');if(!main){model.diagnostics.push({path,reason:'Estrutura HTML não reconhecida'});return;}
  model.available[c]=true;const boxes=[...main.children];
  if(c==='messages'){
   const id=canonical(path).replace(/\/message_\d+\.html$/,'');let thread=model.threads.find(t=>t.id===id);
   if(!thread){thread={id,title:cleanText(doc.querySelector('h1'))||'Conversa',group:false,participants:[]};model.threads.push(thread);}
   for(const box of boxes){const heading=[...box.children].find(x=>/^H[23]$/.test(x.tagName));const sender=cleanText(heading);const footer=[...box.children].find(x=>x.classList.contains('_a6-o'));const date=parseDate(cleanText(footer));if(!date.day){if(/^(Participantes:|Participants:)/i.test(sender)){thread.group=true;thread.participants=sender.replace(/^[^:]+:\s*/,'').split(/,| e | and /).map(x=>x.trim()).filter(Boolean);}continue;}
    const body=[...box.children].find(x=>x.classList.contains('_a6-p'));if(!sender||!body)continue;
    const clone=body.cloneNode(true);clone.querySelectorAll('ul._a6-q,script,style').forEach(x=>x.remove());
    const assets=[...clone.querySelectorAll('img,video,audio')].map(n=>({kind:n.tagName==='AUDIO'?'audio':n.tagName==='VIDEO'?'video':'image',uri:n.getAttribute('data-ig-src')||''}));
    const links=[...clone.querySelectorAll('a[data-ig-href]')].map(a=>a.getAttribute('data-ig-href')).filter(x=>/^https?:/i.test(x));
    let text=cleanText(clone);let kind=Core.classify(text,assets,links);
    const structuralParts=clone.firstElementChild?.tagName==='DIV'?[...clone.firstElementChild.children]:[];
    if(kind==='text'&&structuralParts.length>=4&&cleanText(structuralParts[2]))kind='shared';
    // The plain message text is a sibling of the shared-content and reaction containers.
    if(kind==='text'&&clone.firstElementChild?.tagName==='DIV'){
     const structure=[...clone.firstElementChild.children];if(structure.length>=4&&structure[1]?.tagName==='DIV')text=cleanText(structure[1])||text;
    }
    if(kind==='text')kind=Core.classify(text,assets,links);
    const directionHint=/^(?:Você enviou|You sent)\b/i.test(text)?'sent':/^[^\n]+? (?:enviou um anexo|sent an attachment)\./i.test(text)?'received':undefined;
    model.messages.push({...date,sender,text,kind,thread:id,directionHint,assets:assets.map(x=>x.kind)});
   }return;
  }
  for(const box of boxes){const pairs=fieldsOf(box);const title=cleanText([...box.children].find(x=>/^H[23]$/.test(x.tagName)));const footer=[...box.children].find(x=>x.classList.contains('_a6-o'));let date=parseDate(cleanText(footer)||field(pairs,'Time','Data e hora','Registro de data e hora da criação','Data'));if(!date.day)date=parseDate(title);if(!date.day)date=parseDate(cleanText(box));
   if(c==='profile'){
    const username=field(pairs,'Username','Nome de usuário');if(username){if(model.profile.username&&model.profile.username!==username)throw Error('Há arquivos de contas diferentes.');model.profile.username=username;}
    const name=field(pairs,'Name','Nome');if(name)model.profile.name=name;continue;
   }
   if(['followers','following','closeFriends'].includes(c)){
    const a=[...box.querySelectorAll('a[data-ig-href]')].find(a=>(a.getAttribute('data-ig-href')||'').includes('instagram.com/'));
    const username=title||field(pairs,'Username','Nome de usuário')||a?.getAttribute('data-ig-href')?.replace(/[?#].*$/,'').replace(/\/$/,'').split('/').pop()||'';
    if(username)model.connections[c].push({username,...date});continue;
   }
   if(!date.day){model.diagnostics.push({path,reason:'Registro sem data'});continue;}
   const author=field(pairs,'Nome de usuário','Username','Media Owner','Owner');
   const caption=field(pairs,'Legenda','Caption');
   const urls=[...box.querySelectorAll('a[data-ig-href]')].map(a=>a.getAttribute('data-ig-href')).filter(x=>/^https?:/i.test(x));
   const row={...date,author,caption,title,url:urls[0]||''};
   if(c==='stories'){const m=box.querySelector('video,img');row.mediaKind=m?.tagName==='VIDEO'?'video':m?'image':'';row.uri=m?.getAttribute('data-ig-src')||'';}
   if(c==='storyInsights'){
    const reach=field(pairs,'Contas alcançadas','Accounts reached');const impressions=field(pairs,'Impressões','Impressions');
    row.reach=/^\d+$/.test(reach)?Number(reach):null;row.impressions=/^\d+$/.test(impressions)?Number(impressions):null;
   }
   model.events[c]?.push(row);
  }
 }
 function deepEntries(value,result=[],label=''){if(Array.isArray(value)){for(const v of value)deepEntries(v,result,label);}else if(value&&typeof value==='object'){if('value'in value||'timestamp'in value||'href'in value)result.push([label,value]);for(const [k,v] of Object.entries(value))if(v&&typeof v==='object')deepEntries(v,result,k);}return result;}
 function jsonRows(data){if(Array.isArray(data))return data;const arrays=Object.values(data||{}).filter(Array.isArray);return arrays.flat();}
 function jsonEvent(row){const entries=deepEntries(row);let timestamp=row.creation_timestamp??row.timestamp??row.timestamp_ms??row.media?.[0]?.creation_timestamp;const times=entries.filter(([k,v])=>v.timestamp!==undefined);if(timestamp===undefined)timestamp=times.find(([k])=>/time|saved on|data|curtida|creation/i.test(k))?.[1].timestamp??times[0]?.[1].timestamp;
  if(timestamp===undefined)timestamp=entries.find(([k,v])=>/^(time|date|data|saved on|creation time)$/i.test(k)&&v.value!==undefined)?.[1].value;
  const d=parseDate(timestamp);const map=Object.fromEntries(entries.map(([k,v])=>[Core.norm(k),v.value||'']));
  const author=map['nome de usuario']||map.username||map['media owner']||map.owner||map.author||row.title||'';
  return {...d,author,caption:map.caption||map.legenda||row.caption||'',title:row.title||'',url:entries.find(([,v])=>v.href)?.[1].href||row.uri||''};
 }
 function parseJSON(model,path,source){let data;try{data=repair(JSON.parse(source.replace(/^\uFEFF/,'')));}catch{throw Error(`O arquivo ${path.split('/').pop()} contém JSON inválido.`);}const c=category(path);if(!c)return;
  if(c==='messages'){
   if(!Array.isArray(data.messages)){model.diagnostics.push({path,reason:'Estrutura JSON de mensagens não reconhecida'});return;}
   model.available.messages=true;const id=canonical(path).replace(/\/message_\d+\.json$/,'');let thread=model.threads.find(t=>t.id===id);const participants=(data.participants||[]).map(p=>p.name).filter(Boolean);
   if(!thread){thread={id,title:data.title||'Conversa',group:participants.length>2,participants};model.threads.push(thread);}
   for(const m of data.messages){if(!m.sender_name)continue;const d=parseDate(m.timestamp_ms??m.timestamp);const assets=['audio_files','videos','photos','gifs','files'].flatMap(k=>(m[k]||[]).map(x=>({kind:k==='audio_files'?'audio':k==='videos'?'video':k==='photos'||k==='gifs'?'image':mediaKind(x.uri||''),uri:x.uri||''})));const links=[m.share?.link,m.link].filter(Boolean);const text=typeof m.content==='string'?m.content:'';
    model.messages.push({...d,sender:m.sender_name,text,kind:Core.classify(text,assets,links),thread:id,assets:assets.map(a=>a.kind)});
   }return;
  }
  const rows=jsonRows(data);if(c==='profile'){
   const values=deepEntries(data);for(const [k,v] of values){const key=Core.norm(k);if(['username','nome de usuario'].includes(key)&&v.value){if(model.profile.username&&model.profile.username!==v.value)throw Error('Há arquivos de contas diferentes. Importe uma conta por vez.');model.profile.username=v.value;}if(['name','nome'].includes(key)&&v.value)model.profile.name=v.value;}
   if(typeof data.username==='string'){if(model.profile.username&&model.profile.username!==data.username)throw Error('Há arquivos de contas diferentes. Importe uma conta por vez.');model.profile.username=data.username;}if(typeof data.name==='string')model.profile.name=data.name;return;
  }
  if(!rows.length&&Object.values(data||{}).some(Array.isArray))model.available[c]=true;
  for(const r of rows){if(!r||typeof r!=='object')continue;
   if(['followers','following','closeFriends'].includes(c)){const list=r.string_list_data||[];const username=list.find(x=>x.value)?.value||r.title||'';if(username){model.connections[c].push({username,...parseDate(list[0]?.timestamp)});model.available[c]=true;}continue;}
   const e=jsonEvent(r);if(!e.day){model.diagnostics.push({path,reason:'Registro JSON sem data reconhecida'});continue;}
   if(c==='stories'){e.uri=r.uri||r.media?.[0]?.uri||e.url;e.mediaKind=mediaKind(e.uri);}
   if(c==='storyInsights'){const fields=deepEntries(r);const reach=fields.find(([k])=>/^(accounts reached|contas alcan.cadas)$/i.test(k))?.[1]?.value;e.reach=reach!==undefined&&/^\d+$/.test(String(reach))?Number(reach):null;}
   model.events[c]?.push(e);model.available[c]=true;
  }
 }
 function parseFiles(files,DOMParserClass){
  const m=model(),selected=new Map();
  for(const f of files){const c=category(f.path);if(!c)continue;const path=canonical(f.path),key=path.replace(/\.(html|json)$/i,'');const previous=selected.get(key);
   if(previous&&previous.path.split('.').pop()===path.split('.').pop()&&previous.text!==f.text)throw Error('Há versões diferentes do mesmo arquivo. Importe uma exportação por vez.');
   if(!previous||/\.json$/i.test(path))selected.set(key,{...f,path});
  }
  for(const f of selected.values()){if(/\.json$/i.test(f.path)){parseJSON(m,f.path,f.text);m.formats.add('JSON');}else{parseHTML(m,f.path,f.text,DOMParserClass);m.formats.add('HTML');}m.fileCount++;}
  if(!Object.entries(m.available).some(([key,value])=>key!=='profile'&&value))throw Error('Nenhuma categoria de atividade ou conexões foi encontrada. Selecione o ZIP original ou a pasta extraída.');
  for(const t of m.threads){const names=new Set(m.messages.filter(x=>x.thread===t.id).map(x=>x.sender));if(names.size>2)t.group=true;}
  const senderNames=[...new Set(m.messages.map(x=>x.sender))];m.suggestedOwner=senderNames.find(n=>Core.identity(n)===Core.identity(m.profile.name))||senderNames.find(n=>Core.identity(n)===Core.identity(m.profile.username))||'';
  if(!m.profile.username)m.profile.username='meu.instagram';
  return m;
 }
 return {category,canonical,parseDate,decode,parseFiles,model};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=IGImport;
