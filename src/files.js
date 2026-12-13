'use strict';
const IGFiles=(()=>{
 const importer=typeof IGImport!=='undefined'?IGImport:require('./importer.js');
 const zip=typeof fflate!=='undefined'?fflate:require('fflate');
 const MAX_ENTRY=32*1024*1024,MAX_TOTAL=200*1024*1024,MAX_FILES=10000;
 const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n&1)?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
 function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
 async function zipDirectory(file){
  if(file.size<22)throw Error('O ZIP está incompleto ou inválido.');
  const tail=new Uint8Array(await file.slice(Math.max(0,file.size-65557)).arrayBuffer());let at=-1;
  const dv=new DataView(tail.buffer);for(let i=tail.length-22;i>=0;i--)if(dv.getUint32(i,true)===0x06054b50&&i+22+dv.getUint16(i+20,true)===tail.length){at=i;break;}
  if(at<0)throw Error('Não foi possível ler o ZIP. Selecione o arquivo completo ou importe a pasta extraída.');
  if(dv.getUint16(at+4,true)||dv.getUint16(at+6,true))throw Error('Extraia as partes desse ZIP e importe a pasta resultante.');
  const count=dv.getUint16(at+10,true),size=dv.getUint32(at+12,true),offset=dv.getUint32(at+16,true);
  if(count===65535||size===0xffffffff||offset===0xffffffff)throw Error('Para este ZIP grande, extraia o conteúdo e use “Selecionar pasta”.');
  if(count>MAX_FILES||size>16*1024*1024||offset+size>file.size)throw Error('Este ZIP excede o tamanho de leitura. Importe uma pasta com as categorias que deseja analisar.');
  const bytes=new Uint8Array(await file.slice(offset,offset+size).arrayBuffer()),v=new DataView(bytes.buffer);let i=0;const entries=new Map();
  for(let n=0;n<count;n++){
   if(i+46>bytes.length||v.getUint32(i,true)!==0x02014b50)throw Error('O índice do ZIP está danificado.');
   const nameSize=v.getUint16(i+28,true),extra=v.getUint16(i+30,true),comment=v.getUint16(i+32,true);if(i+46+nameSize+extra+comment>bytes.length)throw Error('O índice do ZIP está incompleto.');
   const name=new TextDecoder().decode(bytes.subarray(i+46,i+46+nameSize));
   if(importer.category(name)){
    if(v.getUint16(i+8,true)&1)throw Error('Este ZIP tem senha. Extraia o conteúdo e selecione a pasta.');
    const method=v.getUint16(i+10,true);if(method!==0&&method!==8)throw Error('Use “Selecionar pasta” para este tipo de compactação.');
    const length=v.getUint32(i+24,true);if(length>MAX_ENTRY)throw Error('Um arquivo de texto ultrapassa 32 MB. Importe um período menor.');
    if(entries.has(name))throw Error('O ZIP contém arquivos repetidos com o mesmo nome.');
    entries.set(name,{crc:v.getUint32(i+16,true),length});
   }
   i+=46+nameSize+extra+comment;
  }
  return entries;
 }
 async function read(files,{onProgress=()=>{},signal}={}){
  if(!files?.length)throw Error('Selecione o ZIP original ou a pasta extraída do Instagram.');
  const entries=[];let textBytes=0,processed=0;
  const total=files.reduce((n,f)=>n+f.size,0)||1;
  function check(){if(signal?.aborted)throw new DOMException('Importação cancelada','AbortError');}
  function add(path,bytes){check();textBytes+=bytes.length;if(textBytes>MAX_TOTAL||entries.length>=MAX_FILES)throw Error('O conjunto de dados é muito grande. Importe um período menor.');let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw Error('Um arquivo não está em UTF-8. Use uma nova exportação do Instagram.');}entries.push({path,text});}
  for(const file of files){check();
   if(/\.zip$/i.test(file.name)){
    const directory=await zipDirectory(file);let failure=null,finished=0;
    const unzipper=new zip.Unzip(part=>{
     if(!directory.has(part.name))return;const meta=directory.get(part.name);let chunks=[],size=0;
     part.ondata=(error,data,final)=>{
      if(error){failure=Error('Um arquivo do ZIP está danificado. Extraia e importe a pasta para conferir.');return;}
      size+=data.length;if(size>MAX_ENTRY||textBytes+size>MAX_TOTAL){failure=Error('O conteúdo descompactado excede o limite. Importe um período menor.');part.terminate?.();return;}
      chunks.push(data);
      if(final){const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}chunks=[];
       if(size!==meta.length||crc32(bytes)!==meta.crc){failure=Error('A integridade de um arquivo do ZIP falhou. Baixe o arquivo novamente.');return;}
       try{add(part.name,bytes);finished++;}catch(e){failure=e;}
      }
     };part.start();
    });unzipper.register(zip.UnzipInflate);
    const reader=file.stream().getReader();try{
     while(true){check();const {value,done}=await reader.read();if(done)break;unzipper.push(value,false);processed+=value.length;if(failure)throw failure;onProgress(Math.min(.88,processed/total*.88),`Lendo ${entries.length} arquivos de dados`);}
     unzipper.push(new Uint8Array(0),true);if(failure)throw failure;if(finished!==directory.size)throw Error('O ZIP não contém todos os arquivos indicados no índice.');
    }finally{await reader.cancel().catch(()=>{});}
   }else{
    const path=file.webkitRelativePath||file.name;
    if(importer.category(path)){if(file.size>MAX_ENTRY)throw Error('Um arquivo de texto ultrapassa 32 MB.');add(path,new Uint8Array(await file.arrayBuffer()));}
    processed+=file.size;onProgress(Math.min(.88,processed/total*.88),`Lendo ${entries.length} arquivos de dados`);
   }
  }
  check();if(!entries.length)throw Error('Nenhuma categoria do Instagram foi encontrada. Selecione o ZIP original ou a pasta extraída.');onProgress(.92,'Calculando sua retrospectiva');return entries;
 }
 return {read,crc32,zipDirectory};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=IGFiles;
