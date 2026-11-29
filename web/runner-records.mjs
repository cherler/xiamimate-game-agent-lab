import {RUNNER_VERSION} from '../src/runner.mjs';
import {RUNNER_WORLDS} from './runner-world.mjs';

const emptyBook = () => ({farthest:null, highest:null, recent:[], shared:null});
const validMark = mark => mark && Number.isSafeInteger(mark.distance) && mark.distance >= 0 &&
  Number.isSafeInteger(mark.score) && mark.score >= 0;
export function runnerBookKey(version, difficulty, day) {
  return day ? 'runner-post-'+version+'-'+day : 'runner-records-'+version+'-'+difficulty;
}
function read(store,key) {
  try { return JSON.parse(store.getItem(key)); } catch { return null; }
}
export function loadRunnerBook(store, version, difficulty, day=null) {
  const key=runnerBookKey(version,difficulty,day), data=read(store,key);
  if (data) {
   const farthest=validMark(data.farthest)?data.farthest:null;
   const highest=validMark(data.highest)?data.highest:null;
   return {
    farthest:farthest||highest,
    highest:highest||farthest,
    recent:Array.isArray(data.recent)?data.recent.filter(validMark).slice(0,10):[],
    shared:day&&validMark(data.shared)?data.shared:null
   };
  }
  const book=emptyBook();
  if (day) return book;
  const legacy=read(store,'runner'+(version===1?'':version)+'-best-'+difficulty);
  if (validMark(legacy)) book.farthest=book.highest=legacy;
  return book;
}
export function byDistance(a,b) { return a.distance-b.distance || a.score-b.score; }
export function finishRun(book,mark) {
  return {
    ...book,
    farthest: !book.farthest || byDistance(mark,book.farthest)>0 ? mark : book.farthest,
    highest: !book.highest || mark.score>book.highest.score ||
      (mark.score===book.highest.score && mark.distance>book.highest.distance) ? mark : book.highest,
    recent:[mark,...book.recent].slice(0,10)
  };
}
export function keepSharedMark(book,mark) {
  return mark && (!book.shared || byDistance(mark,book.shared)>0) ? {...book,shared:mark} : book;
}
export function saveRunnerBook(store,version,difficulty,day,book) {
  try { store.setItem(runnerBookKey(version,difficulty,day),JSON.stringify(book)); } catch { /* The run remains playable when storage is full or disabled. */ }
}
export function postalDay(date=new Date()) {
  // The same Beijing calendar day gives friends one route even across time zones.
  return new Date(date.getTime()+8*3600000).toISOString().slice(0,10);
}
export function readPostalChallenge(params) {
  if(!params || !['4',String(RUNNER_VERSION)].includes(params.get('v')))return null;
  const day=params.get('day');
  if(!/^20\d{2}-\d{2}-\d{2}$/.test(day))return null;
  const timestamp=Date.parse(day+'T00:00:00Z');
  if(!Number.isFinite(timestamp)||new Date(timestamp).toISOString().slice(0,10)!==day)return null;
  const numeric = key => {
    const raw=params.get(key);
    return /^\d{1,8}$/.test(raw) ? Number(raw) : null;
  };
  const distance=numeric('meters'), score=numeric('score');
  const mark=distance!==null&&score!==null&&score>=distance&&(score-distance)%15===0 ? {distance,score} : null;
  return {day,mark};
}
export function postalRoute(day,version=RUNNER_VERSION) {
  let seed=2166136261;
  for (const char of 'ami/post/'+version+'/'+day) seed=Math.imul(seed^char.charCodeAt(0),16777619)>>>0;
  const count=version===4?6:RUNNER_WORLDS.length;
  return {seed,rules:version,difficulty:'standard',scenery:RUNNER_WORLDS[seed%count].id};
}
export function postalParams(day,mark,version=RUNNER_VERSION) {
  const params=new URLSearchParams({day,v:String(version)});
  if(mark){params.set('meters',mark.distance);params.set('score',mark.score);}
  return params;
}
