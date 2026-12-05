import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {project} from './paths.mjs';

// Exercise exactly the files sent to Pages, including repository subpaths.
export async function sitePreview(prefix='/',onRequest=()=>{}){
 const root=path.join(project,'site');
 const files=new Set(JSON.parse(await readFile(path.join(root,'.build-files.json'),'utf8')));
 const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.mp3':'audio/mpeg','.wasm':'application/wasm','.task':'application/octet-stream','.bin':'application/octet-stream'};
 return createServer(async(req,res)=>{
  const route=new URL(req.url,'http://localhost').pathname;onRequest(route);
  const file=route.startsWith(prefix)?route.slice(prefix.length)||'index.html':null;
  if(!files.has(file)){res.writeHead(404).end();return;}
  try{const data=await readFile(path.join(root,file));res.writeHead(200,{'Content-Type':types[path.extname(file)]||'text/plain'}).end(data);}
  catch{res.writeHead(404).end();}
 });
}
