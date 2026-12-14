import * as ort from './runtime/ort.wasm.min.mjs';
import {createEngine} from './wasm-engine.mjs';
import {readFile,writeFile,mkdir,rename,stat,unlink} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const d=process.cwd();
const catalog=JSON.parse(await readFile(d+'/voices.json'));
const manifest=JSON.parse(await readFile(d+'/manifest.json'));
const readAsset=async n=>{const b=await readFile(d+'/assets/'+(n.includes('/')?n:'models_int8/'+n));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
const workers=Number(process.env.WORKERS||1), worker=Number(process.env.WORKER||0);
for(const v of catalog.voices.filter((v,i)=>process.env.VOICE ? v.id===process.env.VOICE : i%workers===worker)){
 if(v.id==='fortune')throw Error('Excluded voice');
 const e=await createEngine(ort,readAsset,v.id,catalog);
 try{for(const m of manifest.filter((_,i)=>!process.env.VOICE || i%workers===worker)){
 const dir=d+'/'+(m.split==='train'?'train':'validation')+'/'+v.id; await mkdir(dir,{recursive:true}); const dest=dir+'/'+m.id+'.wav';
 try{if((await stat(dest)).size>44)continue}catch{}
 const b=execFileSync('ffmpeg',['-v','error','-i',d+'/'+m.wav,'-ac','1','-ar','48000','-f','f32le','-'],{maxBuffer:32*1024*1024});
 const x=new Float32Array(b.buffer,b.byteOffset,b.length/4); e.reset(); const chunks=[]; const padded=new Float32Array(Math.ceil((x.length+24000)/960)*960); padded.set(x);
 for(let i=0;i<padded.length;i+=960){const y=await e.process(padded.subarray(i,i+960),2); if(!y.every(Number.isFinite))throw Error('Nonfinite '+m.id); chunks.push(Buffer.from(y.buffer,y.byteOffset,y.byteLength));}
 const raw=Buffer.concat(chunks); if(raw.length<48000*4)throw Error('Short output');
 const pcm=dest+'.pcm.tmp'; await writeFile(pcm,raw); try { execFileSync('ffmpeg',['-v','error','-y','-f','f32le','-ar','48000','-ac','1','-i',pcm,'-ar','24000','-t',String(x.length/48000),'-c:a','pcm_s16le','-f','wav',dest+'.tmp']); } finally { await unlink(pcm); } await rename(dest+'.tmp',dest); console.log(v.id,m.id,m.split,raw.length/192000);
 }}finally{await e.close()}
}
