import {PeerStrategyRooms} from './peer-strategy-room.mjs';
import {sessionGameStorage as storage} from './storage.mjs';

const key='peer-chess-seat';
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),v=>v.toString(16).padStart(2,'0')).join('');
const notify=(type,detail)=>window.dispatchEvent(new CustomEvent('glimmer-friend-'+type,{detail}));

export class ChessFriend {
 constructor(update) {
  this.update=update;
  this.id=0;
  this.active=false;
  this.room=new PeerStrategyRooms({game:'chess',onStatus:(status,detail)=>{
   if(!this.active)return;
   this.status=status;
   this.detail=detail||({waiting:'等待朋友加入',connecting:'正在连接好友',reconnecting:'等待好友重新连接'}[status]||'');
   if(this.clock && status!=='connected'&&!this.clock.paused)
    this.clock={remaining:this.remaining(),at:performance.now(),paused:true};
   notify('status',this.detail);
   if(status==='closed'){this.leaveLocal(true);return;}
   this.update();
  }});
 }
 saved() {
  try{
   const s=JSON.parse(storage.getItem(key));
   if(/^\d{6}$/.test(s?.code)&&/^[a-f0-9]{48}$/.test(s.token)&&[0,1].includes(s.actor))return s;
  }catch{}
  return null;
 }
 async enter(code,restore) {
  if(this.active)this.detach();
  const id=++this.id;
  this.active=true;this.code=code;this.seat=null;this.state=null;this.clock=null;
  this.status='connecting';this.detail='正在连接好友';this.busy=false;this.polling=false;
  this.update();
  try{
   const seat=restore?await this.room.resume(restore):await this.room.matchFriend(code,{},token());
   if(!this.active||this.id!==id)throw Error('已取消连接');
   this.seat=seat;
   try{storage.setItem(key,JSON.stringify(seat));}catch{}
   notify('room',{game:'chess',code});
   await this.refresh();
   if(id===this.id)this.timer=setInterval(()=>this.refresh(),600);
  }catch(error){
   if(this.id===id){this.status='error';this.detail=error.message;this.update();notify('status',this.detail);}
   throw error;
  }
 }
 receive(view) {
  if(view.state&&this.state?.seq>view.state.seq)return;
  if(!view.state&&view.unchanged&&view.seq!==this.state?.seq)return;
  const changed=view.state?.seq!==undefined&&view.state.seq!==this.state?.seq;
  const pauseChanged=!!this.clock?.paused!==!!view.paused;
  this.clock={remaining:Math.max(0,view.deadline-view.now),at:performance.now(),paused:view.paused};
  if(view.state)this.state=view.state;
  if(changed||pauseChanged)this.update(changed);
 }
 async refresh(){
  if(this.busy||this.polling||!this.active||!this.seat)return;
  this.polling=true;
  const id=this.id;
  try{
   const view=await this.room.request(this.seat,'view',{since:this.state?.seq});
   if(id===this.id)this.receive(view);
  }catch(e){
   if(id===this.id&&e.message==='房间已关闭')this.leaveLocal(true);
  }finally{if(this.id===id)this.polling=false;}
 }
 async act(action) {
  if(!this.canMove())throw Error('等待对方准备或重新连接');
  this.busy=true;
  const id=this.id;
  try{
   const view=await this.room.request(this.seat,'action',{seq:this.state.seq,action});
   if(id===this.id)this.receive(view);
  }finally{if(id===this.id){this.busy=false;this.update();}}
 }
 canMove(){return this.status==='connected'&&!this.busy&&!this.clock?.paused&&!!this.state&&!this.state.players[0].ready&&this.state.phase==='prep';}
 remaining(){return this.clock?Math.max(0,this.clock.remaining-(this.clock.paused?0:performance.now()-this.clock.at)):0;}
 detach(permanent=false){
  this.active=false;this.id++;clearInterval(this.timer);
  this.room.disconnect(permanent);this.state=null;this.seat=null;this.clock=null;
 }
 leaveLocal(permanent){
  this.detach(permanent);
  try{storage.removeItem(key);}catch{}
  notify('room',null);notify('status','');this.update();
 }
 async leave(){
  if(!this.active)return;
  const id=this.id;
  if(this.seat)try{await this.room.request(this.seat,'leave',{});}catch{}
  if(id===this.id)this.leaveLocal(true);
 }
 replay(){return this.room.request(this.seat,'replay');}
}
