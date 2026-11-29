import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

test('独立打开牌局和棋阵时各自加载规则，进入好友房才加载房间逻辑',async()=>{
 const entries=['web/strategy-ui.mjs','web/chess-ui.mjs','web/chess-classic-replay.mjs'];
 const {metafile}=await build({entryPoints:entries,outdir:'out',bundle:true,splitting:true,
  format:'esm',write:false,metafile:true});
 function eagerSources(entry){
  const seen=new Set();
  function visit(file){
   if(seen.has(file))return;
   seen.add(file);
   for(const {kind,path,external} of metafile.inputs[file].imports){
    if(!external&&kind!=='dynamic-import')visit(path);
   }
  }
  visit(entry);
  return [...seen];
 }
 for(const entry of entries){
  const sources=eagerSources(entry);
  const other=entry===entries[0]?/^src\/(chess|strategy-chess)/:/^src\/(card|catalog|strategy-cards)/;
  assert.deepEqual(sources.filter(file=>other.test(file)||file==='src/strategy-rooms.mjs'||file==='web/peer-room.mjs'),[],entry);
 }
 assert.deepEqual(eagerSources('src/card-room-rules.mjs').filter(file=>/^src\/chess/.test(file)),[]);
 assert.deepEqual(eagerSources('src/chess-room-rules.mjs').filter(file=>/^src\/(card|catalog)/.test(file)),[]);
});
