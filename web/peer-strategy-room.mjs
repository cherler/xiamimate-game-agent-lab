import {sessionGameStorage} from './storage.mjs';

const openTransport = async options => (await import('./peer-room.mjs')).openPeerRoom(options);
const TURN_TIME = 60_000;

// The host keeps both hands. Only RoomStore's per-seat views cross the channel.
export class PeerStrategyRooms {
 constructor({game='cards',open=openTransport,storage=sessionGameStorage,onStatus=()=>{}}={}) {
  this.game=game;
  this.checkpointKey='peer-'+game+'-host';
  this.open=open;
  this.storage=storage;
  this.onStatus=onStatus;
  this.current=null;
 }
 roomState(context) {return context.store?.rooms.get(context.code);}
 persist(context) {
  if(context.actor!==0)return;
  const state=this.roomState(context);
  if(!state){try{this.storage.removeItem(this.checkpointKey);}catch{}return;}
  // Animations are transient. Each live peer already has its own animation history.
  const checkpoint={...state,match:null,recent:[],record:state.match?.record};
  try{this.storage.setItem(this.checkpointKey,JSON.stringify({code:context.code,savedAt:Date.now(),
   guestToken:context.reserved,room:checkpoint}));}catch{/* Live play still works without session storage. */}
 }
 setPaused(context,paused) {
  const state=this.roomState(context);
  if(!state?.match||state.match.state.winner!==null||!!state.paused===paused)return;
  if(paused)state.remaining=Math.max(0,state.deadline-Date.now());
  else state.deadline=Date.now()+(state.remaining??TURN_TIME);
  state.paused=paused;
  this.persist(context);
 }
 serve(context,{actor,token,method,body={}}) {
  const {store,code}=context;
  if(!this.roomState(context)){
   if(context.ended)throw Error('房间已关闭');
   store.matchFriends(this.game,code,context.config,context.token);
  }
  if(method==='join'){
   if(actor!==1||token===context.token)throw Error('房间凭据无效');
   // This host already owns the room number, even if a sleeping tab has not
   // polled for a while. A guest can only claim or resume the second seat.
   const room=this.roomState(context);
   const seat=room.tokens[1]===token?{code,token,actor:1}:store.join(code,{...body,game:this.game},token);
   this.setPaused(context,false);
   this.persist(context);
   return seat;
  }
  const {r,actor:seat}=store.get(code,token);
  if(seat!==actor)throw Error('房间凭据无效');
  const before=r.match?.state.seq;
  if(method==='view'){
   if(this.game==='chess' && Number.isInteger(body?.since)){
    store.tick(r);
    if(before!==r.match?.state.seq)this.persist(context);
    if(body.since===r.match?.state.seq)return {unchanged:true,seq:body.since,deadline:r.deadline,now:Date.now(),paused:!!r.paused};
   }
   const view=store.view(code,token);
   if(before!==r.match?.state.seq)this.persist(context);
   // An already applied animation never needs to travel across the connection again.
   if(view.presentations&&Number.isInteger(body?.since))view.presentations=view.presentations.filter(row=>row.cue.seq>body.since);
   return {...view,paused:!!r.paused};
  }
  if(method==='action'){
   if(r.paused)throw Error('等待好友重新连接');
   const view=store.act(code,token,body.seq,body.action);
   this.persist(context);
   return view.presentations ? {...view,presentations:view.presentations.filter(row=>row.cue.seq>body.seq)} : view;
  }
  if(method==='replay')return store.replay(code,token);
  if(method==='leave'){
   store.leave(code,token);
   context.ended=true;
   store.rooms.delete(code);
   this.persist(context);
   return {left:true};
  }
  throw Error('未知房间操作');
 }
 async connect(code,config,token,actor) {
  if(this.current)this.disconnect();
  const context={code,config,token,actor,store:null,status:'connecting',link:null,ended:false,
   abort:new AbortController()};
  this.current=context;
  try{
   const [{StrategyRoomStore},{rules}]=await Promise.all([
    import('../src/strategy-rooms.mjs'),
    this.game==='chess'?import('../src/chess-room-rules.mjs'):import('../src/card-room-rules.mjs')
   ]);
   if(context.abort.signal.aborted)throw Error('已取消连接');
   context.store=new StrategyRoomStore({[this.game]:rules});
   const {beginStrategy,advanceStrategy}=rules.strategy;
   let reserved;
   if(actor===0){
    let saved;
    try{saved=JSON.parse(this.storage.getItem(this.checkpointKey));}catch{}
    if(saved?.code!==code||saved.room?.tokens?.[0]!==token)throw Error('房主的对局存档已失效');
    const state=saved.room;
    if(state.record){
     const record=state.record;
     const match=beginStrategy(this.game,record.seed,record.configs,record.format);
     for(const row of record.actions)advanceStrategy(match,row.actor,row.action);
     state.match=match;
     delete state.record;
    }
    if(state.match && !state.paused){state.remaining=Math.max(0,state.deadline-saved.savedAt);state.paused=true;}
    context.store.rooms.set(code,state);
    context.config=state.configs[0];
    reserved=state.tokens[1]??saved.guestToken;
   }
   const link=await this.open({game:this.game,code,token,actor,guestToken:reserved,signal:context.abort.signal,
    onGuestToken:value=>{context.reserved=value;if(this.roomState(context))this.persist(context);},
    handleRequest:packet=>this.serve(context,packet),
    onStatus:(status,detail)=>{
     if(this.current!==context)return;
     context.status=status;
     if(status==='closed')context.ended=true;
     if(status==='reconnecting'||status==='waiting'||status==='closed'||status==='error')this.setPaused(context,true);
     if(status==='connected')this.setPaused(context,false);
     this.onStatus(status,detail);
    }});
   if(this.current!==context){link.close();throw Error('已取消连接');}
   context.link=link;
   context.actor=link.actor;
   if(link.actor===0){
    if(!this.roomState(context))context.store.matchFriends(this.game,code,context.config,token);
    this.persist(context);
   }else{
    const seat=await link.request('join',context.config);
    if(seat?.actor!==1||seat.code!==code||seat.token!==token)throw Error('好友席位无法确认');
   }
   return {code,token,actor:link.actor,transport:'peer'};
  }catch(error){
   if(this.current===context)this.disconnect();
   throw error;
  }
 }
 matchFriend(code,config,token){return this.connect(code,config,token);}
 resume(seat){return this.connect(seat.code,{},seat.token,seat.actor);}
 request(seat,suffix,body) {
  const context=this.current;
  if(!context||seat.code!==context.code||seat.token!==context.token||context.ended)throw Error('房间已关闭');
  if(!context.link)throw Error('正在连接好友');
  return context.link.request(suffix||'view',body);
 }
 disconnect(permanent=false) {
  const context=this.current;
  if(!context)return;
  this.current=null;
  this.setPaused(context,true);
  if(permanent && context.actor===0){
   try{this.storage.removeItem(this.checkpointKey);}catch{}
  }
  context.link?.close(permanent);
  context.abort.abort();
 }
}
