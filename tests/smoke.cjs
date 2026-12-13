const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {File}=require('node:buffer');
const {DOMParser,parseHTML}=require('linkedom');
const fflate=require('fflate');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const Core=require('../src/core.js'),Importer=require('../src/importer.js'),Files=require('../src/files.js'),Card=require('../src/card.js');
let checks=0;const check=(value,label)=>{assert.ok(value,label);checks++;};
const jsonFile=(path,obj)=>({path,text:JSON.stringify(obj)});
const sec=iso=>Date.parse(iso)/1000;
const prefix='sample-account/';
function fixtures(){return [
 jsonFile(prefix+'personal_information/personal_information/personal_information.json',{profile_user:[{string_map_data:{Username:{value:'ana.teste'},Name:{value:'Ana'}}}]}),
 jsonFile(prefix+'your_instagram_activity/messages/inbox/bruno_123/message_1.json',{participants:[{name:'Ana'},{name:'Bruno'}],title:'Bruno',messages:[
 {sender_name:'Ana',timestamp_ms:Date.parse('2026-01-01T23:59:00Z'),content:'Olá man 😂😂 🙌🏻'},
 {sender_name:'Bruno',timestamp_ms:Date.parse('2026-01-02T00:01:00Z'),content:'Oi'},
 {sender_name:'Ana',timestamp_ms:Date.parse('2026-01-02T12:00:00Z'),content:'You started an audio call'},
 {sender_name:'Bruno',timestamp_ms:Date.parse('2026-01-02T12:01:00Z'),content:'Reacted 😂 to your message'},
 {sender_name:'Ana',timestamp_ms:Date.parse('2026-01-02T14:00:00Z'),audio_files:[{uri:'audio/a.ogg'}]}
 ]}),
 jsonFile(prefix+'your_instagram_activity/messages/inbox/bruno_123/message_2.json',{participants:[{name:'Ana'},{name:'Bruno'}],title:'Bruno',messages:[{sender_name:'Ana',timestamp_ms:Date.parse('2026-01-03T01:00:00Z'),content:'kkkk man'}]}),
 jsonFile(prefix+'your_instagram_activity/messages/inbox/grupo_77/message_1.json',{participants:[{name:'Ana'},{name:'Bruno'},{name:'Carla'}],title:'Grupo',messages:[{sender_name:'Carla',timestamp_ms:Date.parse('2026-01-03T02:00:00Z'),content:'Olá'}]}),
 jsonFile(prefix+'your_instagram_activity/likes/liked_posts.json',{likes_media_likes:[{title:'perfil.autor',string_list_data:[{timestamp:sec('2026-01-02T12:00:00Z'),href:'https://instagram.com/p/AAA'}]}]}),
 jsonFile(prefix+'your_instagram_activity/saved/saved_posts.json',{saved_saved_media:[{title:'autor.salvo',string_map_data:{'Saved on':{timestamp:sec('2026-01-02T12:00:00Z'),href:'https://instagram.com/p/BBB'}}}]}),
 jsonFile(prefix+'your_instagram_activity/comments/post_comments_1.json',{comments_media_comments:[{string_map_data:{Comment:{value:'Muito bom'},'Media Owner':{value:'autor.comentado'},Time:{timestamp:sec('2026-01-02T12:00:00Z')}}}]}),
 jsonFile(prefix+'your_instagram_activity/likes/liked_comments.json',{likes_comment_likes:[{title:'autor.comentario',string_list_data:[{timestamp:sec('2026-01-02T12:00:00Z')}]}]}),
 jsonFile(prefix+'your_instagram_activity/media/stories.json',{ig_stories:[{media:[{uri:'media/story.mp4',creation_timestamp:sec('2026-01-02T12:00:00Z')}],title:'Meu story'}]}),
 jsonFile(prefix+'your_instagram_activity/story_interactions/story_likes.json',{story_activities_story_likes:[{title:'autor.story',string_list_data:[{timestamp:sec('2026-01-02T12:00:00Z')}]},{title:'fora',string_list_data:[{timestamp:sec('2025-01-02T12:00:00Z')}]}]}),
 jsonFile(prefix+'your_instagram_activity/story_interactions/stories_viewed.json',{stories_viewed:[{string_map_data:{Author:{value:'autor.visto'},Time:{timestamp:sec('2026-01-02T12:00:00Z')}}}]}),
 jsonFile(prefix+'connections/followers_and_following/followers_1.json',[{title:'',string_list_data:[{value:'bruno',timestamp:sec('2020-01-01T00:00:00Z')}]},{title:'',string_list_data:[{value:'BRUNO',timestamp:sec('2020-01-01T00:00:00Z')}]}]),
 jsonFile(prefix+'connections/followers_and_following/following.json',{relationships_following:[{title:'bruno',string_list_data:[{value:'bruno',timestamp:sec('2020-01-01T00:00:00Z')}]}]})
 ];}
function shimDocument(html){
 const {document,window}=parseHTML(html);
 document.querySelectorAll('dialog').forEach(d=>{d.showModal=()=>{d.open=true;d.setAttribute('open','');};d.close=()=>{d.open=false;d.removeAttribute('open');};});
 document.querySelectorAll('select').forEach(el=>Object.defineProperty(el,'value',{configurable:true,get(){return [...this.querySelectorAll('option')].find(o=>o.hasAttribute('selected'))?.getAttribute('value')||this.querySelector('option')?.getAttribute('value')||'';},set(value){this.querySelectorAll('option').forEach(o=>{if(o.getAttribute('value')===value)o.setAttribute('selected','');else o.removeAttribute('selected');});}}));
 const create=document.createElement.bind(document);document.createElement=tag=>tag==='canvas'?createCanvas(1080,1920):create(tag);
 return {document,window};
}
async function main(){
 assert.deepEqual(Importer.parseDate('fev 29, 2024 12:03 da manhã'),{day:'2024-02-29',hour:0,minute:3});checks++;
 check(!Importer.parseDate('fev 29, 2026 3:00 da manhã').day,'reject invalid leap date');
 check(Importer.parseDate('Dec 31, 2026 12:00 pm').hour===12,'English noon');
 check(Importer.parseDate('dez 31, 2026 12:00 da tarde/noite').hour===12,'Portuguese noon');
 check(Importer.parseDate(Date.parse('2026-01-01T00:00:00Z')).day==='2026-01-01','milliseconds UTC');
 check(Importer.decode('JoÃ£o')==='João','repair encoded JSON text');
 for(const text of ['You started an audio call','bruno started a video chat','Video chat ended','Você iniciou uma chamada de áudio'])check(Core.classify(text)==='call',text);
 for(const text of ['Reacted 😂 to your message','bruno reacted 😮 to a message','Liked a message','Curtiu uma mensagem'])check(Core.classify(text)==='reaction',text);
 check(Core.classify('Eu vi um vídeo sobre chamada de áudio')==='text','retain genuine text about calls');
 check(Core.identity('João')!==Core.identity('Joao'),'identity keeps distinguishing accents');
 check(Core.classify('',[{kind:'',uri:'arquivo.pdf'}])==='shared','unknown attachment is not typed text or photo');
 const input=fixtures(),model=Importer.parseFiles(input,DOMParser);const st=Core.buildStats(model,'2026-01-01','2026-01-03','Ana');
 check(st.messages===5&&st.sent===3&&st.received===2,'known message totals');
 check(st.calls===1&&st.reactions===1,'exclude one call and one reaction');
 check(st.activeChats===2&&st.groups===1&&st.directChats===1,'separate group and individual');
 check(st.kindCounts.audio===1&&st.kindCounts.text===2,'types reconcile');
 check(st.sentDays===3&&st.sentStreak.days===3,'sent-day streak');
 check(st.connections.followers===1&&st.connections.following===1&&st.connections.mutual===1,'deduplicate handles, not messages');
 check(st.emoji.find(e=>e.name==='😂').count===2,'count typed emoji, exclude reaction');
 check(st.emoji.some(e=>e.name==='🙌🏻'),'preserve emoji skin tone');
 check(st.likes===1&&st.likedRanking[0].name==='perfil.autor','JSON likes date and author');
 check(st.saved===1&&st.savedRanking[0].name==='autor.salvo','JSON saved field-map date');
 check(st.comments===1&&st.likedComments===1,'JSON comments and comment likes');
 check(st.ownStories===1&&st.storyTypes.video===1,'JSON nested story media and date');
 check(st.storyLikes===1&&st.storyLikeRanking[0].name==='autor.story','JSON story likes and period filter');
 check(st.storyViews===1&&st.storyViewRanking[0].name==='autor.visto','JSON story views');
 const creatorCase={...JSON.parse(JSON.stringify(model)),formats:[...model.formats]};creatorCase.events.likes.push({...creatorCase.events.likes[0],author:'PERFIL.AUTOR'});check(Core.buildStats(creatorCase,'2026-01-01','2026-01-03','Ana').likedCreators===1,'creator handles are case-insensitive');
 creatorCase.events.likes[0].caption='#fé #fe #FÉ';check(Core.buildStats(creatorCase,'2026-01-01','2026-01-03','Ana').hashtags.length===2,'distinct accented hashtags stay distinct');
 check(!st.available.reposts&&st.reposts===0,'missing category stays unavailable');
 const zipBytes=fflate.zipSync(Object.fromEntries(input.map(f=>[f.path,fflate.strToU8(f.text)])));
 const zipFile=new File([zipBytes],'instagram.zip');
 const loaded=await Files.read([zipFile]);check(loaded.length===input.length,'ZIP reader completeness');
 const zippedModel=Importer.parseFiles(loaded,DOMParser);check(Core.buildStats(zippedModel,'2026-01-01','2026-01-03','Ana').messages===5,'ZIP and source totals match');
 const duplicate=Importer.parseFiles([...input,{path:input[1].path.replace('.json','.html'),text:'<html><main><p>Ignored HTML mirror</p></main></html>'}],DOMParser);check(duplicate.messages.length===model.messages.length,'HTML and JSON mirrors are counted once');
 const bad=new Uint8Array(zipBytes);for(let i=0;i<bad.length-20;i++)if(bad[i]===0x50&&bad[i+1]===0x4b&&bad[i+2]===1&&bad[i+3]===2){bad[i+16]^=255;break;}
 await assert.rejects(()=>Files.read([new File([bad],'corrupt.zip')]),/integridade/);checks++;
 await assert.rejects(()=>Files.read([new File([zipBytes.slice(0,-15)],'truncated.zip')]),/ZIP/);checks++;
 assert.throws(()=>Importer.parseFiles([{path:input[1].path,text:'invalid JSON'}],DOMParser),/JSON inválido/);checks++;
 assert.throws(()=>Importer.parseFiles([input[1],{...input[1],text:input[1].text+' '}],DOMParser),/versões diferentes/);checks++;
 const abort=new AbortController();abort.abort();await assert.rejects(()=>Files.read([zipFile],{signal:abort.signal}),e=>e.name==='AbortError');checks++;
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 check(new DOMParser().parseFromString(html,'text/html').querySelector('#prepared-data').textContent.trim()==='null','generic build has no prepared account');
 const {document,window}=shimDocument(html);
 const ctx=vm.createContext({document,DOMParser,console,setTimeout,clearTimeout,AbortController,DOMException,TextDecoder,TextEncoder,Uint8Array,Uint32Array,DataView,Map,Set,File,fflate,Intl,Date});
 for(const script of ['core.js','importer.js','files.js','card.js','app.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',script),'utf8'),ctx,{timeout:10000});
 await vm.runInContext('IGApp.importFiles(testFiles)',Object.assign(ctx,{testFiles:[zipFile]}),{timeout:10000});
 check(!document.querySelector('#ready-state').hidden,'import UI reaches ready screen');
 check(document.querySelector('#username').value==='ana.teste','account identified by import');
 check(document.querySelector('#owner').value==='Ana','owner identified from profile');
 vm.runInContext('IGApp.generateFromModel()',ctx);check(!document.querySelector('#experience').hidden,'generate opens wrapped');
 for(const range of vm.runInContext('IGApp.state.bundle.ranges.map(x=>x.id)',ctx)){
  vm.runInContext(`IGApp.state.range=${JSON.stringify(range)};IGApp.render()`,ctx);
  const count=vm.runInContext('IGApp.createSlides().length',ctx);for(let i=0;i<count;i++){vm.runInContext(`IGApp.go(${i})`,ctx);check(!/(?:>NaN<|>undefined<|Infinity)/.test(document.querySelector('#stage').innerHTML),'slide renders '+range+':'+i);}
 }
 const ranges=Core.ranges(model),bundle={profile:model.profile,ranges,defaultRange:'2026',stats:Object.fromEntries(ranges.map(r=>[r.id,Core.buildStats(model,r.start,r.end,'Ana')]))};ctx.example=bundle;vm.runInContext('IGApp.openBundle(example,"2026")',ctx);
 const count=vm.runInContext('IGApp.createSlides().length',ctx);for(let i=0;i<count;i++){vm.runInContext(`IGApp.go(${i})`,ctx);check(!/(?:>NaN<|>undefined<|Infinity)/.test(document.querySelector('#stage').innerHTML),'example slide renders '+i);}
 document.querySelector('#privacy').dispatchEvent(new window.Event('click',{bubbles:true}));
 for(let i=0;i<count;i++){vm.runInContext(`IGApp.go(${i})`,ctx);const text=document.querySelector('#stage').textContent;check(!text.includes('Bruno')&&!text.includes('ana.teste'),'hidden names in slide '+i);}
 vm.runInContext('IGApp.generateCard()',ctx);const src=document.querySelector('#card-preview')?.getAttribute('src');check(src?.startsWith('data:image/png;base64,'),'PNG generated through app');
 const image=await loadImage(Buffer.from(src.split(',')[1],'base64'));check(image.width===1080&&image.height===1920,'PNG dimensions');
 document.querySelector('#modal').close();vm.runInContext('IGApp.state.hidden=false;IGApp.generateCard()',ctx);
 const card=document.querySelector('#card-preview').getAttribute('src');fs.mkdirSync(path.join(__dirname,'../work'),{recursive:true});fs.writeFileSync(path.join(__dirname,'../work/test-card.png'),Buffer.from(card.split(',')[1],'base64'));
 const poison={...bundle,profile:{username:'<img src=x onerror=alert(1)>'}};ctx.poison=poison;vm.runInContext('IGApp.openBundle(poison,"2026")',ctx);check(!document.querySelector('#stage img'),'imported text is escaped');
 const missing=Importer.model();missing.profile={username:'empty',name:''};missing.available.likes=true;missing.period={start:'2026-01-01',end:'2026-12-10'};const empty=Core.buildStats(missing,'2026-01-01','2026-12-10');check(empty.messages===0&&empty.words.length===0&&empty.busiestDay===null,'zero-data calculation');
 const missingBundle={profile:missing.profile,ranges:[{id:'2026',label:'2026',start:empty.start,end:empty.end}],defaultRange:'2026',stats:{'2026':empty}};ctx.missing=missingBundle;vm.runInContext('IGApp.openBundle(missing,"2026")',ctx);for(let i=0;i<vm.runInContext('IGApp.createSlides().length',ctx);i++)vm.runInContext(`IGApp.go(${i})`,ctx);checks++;
 const summary={checks,uiImport:'passed',png:'1080x1920',preparedAccountIncluded:false,fixtures:'synthetic'};
 console.log(JSON.stringify(summary));
}
main().catch(error=>{console.error(error);process.exitCode=1;});
