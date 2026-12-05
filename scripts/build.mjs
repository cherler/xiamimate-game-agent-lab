import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import {gzipSync} from 'node:zlib';
import {project} from './paths.mjs';

const pages=process.argv.includes('--static');
const directory=path.join(project,pages?'site':'dist/http');
const shell=await fs.readFile(path.join(project,'web/shell.template.html'),'utf8');
// Preserve cascade order when a game adds its styles on first visit.
const styles=[
 ['style'],['tabletop','cards chess'],['card-table','cards chess'],['card-effects','cards'],['chess-ui','chess'],
 ['rescue','rescue'],['gameplay','cards chess rescue'],['motion-games','kart dance runner'],['rhythm-runner','dance runner'],
 ['game-screen'],['audio'],['play-first'],['mobile-playfield'],['audit-polish'],['ink','ink'],['friend'],
 ['runner-records','runner'],['bubble','bubble'],['fruit','fruit'],['build','build'],['spirit','spirit']
];
const css=await Promise.all(styles.map(([name])=>fs.readFile(path.join(project,'web',name+'.css'),'utf8')));
const options={absWorkingDir:project,entryPoints:['web/app.mjs'],bundle:true,write:false,target:'es2022',minify:true,assetNames:'assets/music/[name]-[hash]'};
const manifest=[];
async function publish(name,contents){
 const dest=path.join(directory,name);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,contents);manifest.push(name);
}
function html(style,script){
 return shell.replace('<style>/* ARENA_STYLES */</style>',()=>style).replace('<script>/* ARENA_SCRIPT */</script>',()=>script);
}
// The hand detector is kept off the game's startup path and served from the same origin.
const visionPackage=path.join(project,'node_modules/@mediapipe/tasks-vision');
const visionDir='assets/spirit/vision-1.3.0/';
const handWorker=await build({...options,entryPoints:['web/spirit-worker.mjs'],format:'iife',legalComments:'inline',outfile:'hand-worker.js'});
const workerBytes=handWorker.outputFiles[0].contents;
const workerPath='assets/spirit/hand-worker-'+createHash('sha256').update(workerBytes).digest('hex').slice(0,12)+'.js';
await publish(workerPath,workerBytes);
// Short content-addressed downloads let a second attempt reuse every completed part.
const handPacks={};
for(const [id,file] of [
 ['loader',path.join(visionPackage,'wasm/vision_wasm_internal.js')],
 ['wasm',path.join(visionPackage,'wasm/vision_wasm_internal.wasm')],
 ['model',path.join(project,'assets/spirit/hand-landmarker.task')]
]){
 const compressed=gzipSync(await fs.readFile(file),{level:9}),parts=[];
 for(let offset=0;offset<compressed.length;offset+=448*1024){
  const bytes=compressed.subarray(offset,offset+448*1024);
  const hash=createHash('sha256').update(bytes).digest('hex');
  await publish('assets/spirit/packs/'+hash+'.bin',bytes);parts.push({hash,size:bytes.length});
 }
 handPacks[id]=parts;
}
// Keep the original loader available for browsers which restrict scripts from blob URLs.
for(const ext of ['js','wasm']){
 const name='vision_wasm_internal.'+ext;await publish(visionDir+name,await fs.readFile(path.join(visionPackage,'wasm',name)));
}
await publish('assets/spirit/hand-landmarker-v1.task',await fs.readFile(path.join(project,'assets/spirit/hand-landmarker.task')));
for(const name of ['LICENSE','NOTICE'])await publish(visionDir+name,await fs.readFile(path.join(visionPackage,name)));
options.define={SPIRIT_WORKER_PATH:JSON.stringify(workerPath),SPIRIT_HAND_PACKS:JSON.stringify(handPacks)};
const result=await build({...options,format:'esm',splitting:true,metafile:true,outdir:directory,entryNames:'app-[hash]',chunkNames:'[name]-[hash]',loader:{'.mp3':'file','.webp':'dataurl'}});
const entry=Object.entries(result.metafile.outputs).find(([,info])=>info.entryPoint==='web/app.mjs')[0];
const tags=[];
for(const [i,[name,games]] of styles.entries()){
 const hash=createHash('sha256').update(css[i]).digest('hex').slice(0,12),file='assets/style/'+name+'-'+hash+'.css';
 await publish(file,css[i]);
 tags.push(games?'<meta data-games="'+games+'" data-href="./'+file+'">':'<link rel="stylesheet" href="./'+file+'">');
}
for(const file of result.outputFiles)await publish(path.relative(directory,file.path),file.contents);
await publish('index.html',html(tags.join('\n'),'<script>globalThis.ARENA_STATIC='+pages+'</script><script type="module" src="./'+path.basename(entry)+'"></script>'));
if(pages)await publish('.nojekyll','');
const legal=['LICENSE','NOTICE','LICENSING.md','assets/music/CREDITS.md','assets/spirit/CREDITS.md'];
for(const file of legal)await publish(file,await fs.readFile(path.join(project,file)));
const vendorFiles=['fflate/LICENSE','peerjs/LICENSE','peerjs-js-binarypack/LICENSE','eventemitter3/LICENSE','sdp/LICENSE','webrtc-adapter/LICENSE.md','@msgpack/msgpack/LICENSE'];
const notices=await Promise.all(vendorFiles.map(async file=>file.split('/LICENSE')[0]+'\n'+await fs.readFile(path.join(project,'node_modules',file),'utf8')));
await publish('assets/THIRD-PARTY.txt',notices.join('\n\n'));
await fs.writeFile(path.join(directory,'.build-files.json'),JSON.stringify(manifest));
if(!pages){
 // Browsers restrict modules on file://. Keep the downloadable, self-contained edition.
 const dist=path.join(project,'dist');
 for(const file of [...legal,'assets/THIRD-PARTY.txt',visionDir+'LICENSE',visionDir+'NOTICE']){
  await fs.mkdir(path.join(dist,path.dirname(file)),{recursive:true});
  await fs.copyFile(path.join(directory,file),path.join(dist,file));
 }
 const offline=await build({...options,format:'iife',outdir:path.join(project,'dist'),loader:{'.mp3':'dataurl','.webp':'dataurl'}});
 const script=offline.outputFiles.find(f=>f.path.endsWith('.js')).text.replace(/<\/script/gi,'<\\/script');
 await fs.writeFile(path.join(project,'dist/index.html'),html('<style>'+css.join('\n')+'</style>','<script>globalThis.ARENA_STATIC=false;'+script+'</script>'));
}
console.log((pages?'GitHub Pages':'本地服务与离线版')+' 构建完成，网页入口 '+Math.round((await fs.stat(path.join(directory,'index.html'))).size/1024)+' KB');
