import {playMatchCue} from './match-audio.mjs';
import {initArenaAudio,readAudioPreferences} from './arena-audio.mjs';
const $=id=>document.getElementById(id);
export function initGameSound(scene){
let sound=readAudioPreferences().enabled,runnerAudio=null,audio=null,effectsBus=null,soundSystem=null;
function beep(freq=480){
  if(!sound||!audio)return;
  const start=audio.currentTime,osc=audio.createOscillator(),vol=audio.createGain();
  osc.type='sine';osc.frequency.value=freq;vol.gain.setValueAtTime(.048,start);
  vol.gain.exponentialRampToValueAtTime(.001,start+.075);osc.connect(vol);vol.connect(effectsBus||audio.destination);osc.onended=()=>{osc.disconnect();vol.disconnect();};osc.start(start);osc.stop(start+.08);
}
window.addEventListener('glimmer-effect',e=>{
 if(!sound || !audio || typeof e.detail!=='string') return;
 if(playMatchCue(audio,effectsBus,e.detail)) return;
 if(e.detail.startsWith('runner-')){if(sound&&audio)(runnerAudio??=scene().module?.createRunnerAudio?.(audio,effectsBus))?.cue(e.detail);return;}if(e.detail==='blast'){if(sound&&audio){const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.setValueAtTime(145,t);o.frequency.exponentialRampToValueAtTime(38,t+.16);g.gain.setValueAtTime(.16,t);g.gain.exponentialRampToValueAtTime(.001,t+.2);o.connect(g);g.connect(effectsBus);o.start(t);o.stop(t+.21);o.onended=()=>{o.disconnect();g.disconnect();};}return;}const frequencies={'ink-shot':260,'ink-splat':750,'rhythm-hit':650,'rhythm-hold':880,'rhythm-break':160,coin:820,cast:520,power:430,damage:170,heal:660,shield:780,block:260,freeze:880,buff:590,draw:360,silence:240,shot:125,rescue:720,infection:145,gate:320,victory:850};beep(frequencies[e.detail]||440);if(['heal','buff','cast','victory','rescue'].includes(e.detail))setTimeout(()=>beep((frequencies[e.detail]||440)*1.25),65);});
let inkFlowSound, inkFlowMode='off';
function syncInkFlow(){
 if(audio && effectsBus && (inkFlowMode !== 'off' || inkFlowSound)){
  inkFlowSound ??= scene().module?.createInkFlowSound?.(audio,effectsBus);
  inkFlowSound?.(sound && !document.hidden ? inkFlowMode : 'off');
 }
}
window.addEventListener('glimmer-ink-flow',event=>{
 inkFlowMode=event.detail;
 syncInkFlow();
});
window.addEventListener('glimmer-runner-motion',e=>{if(sound&&audio)(runnerAudio??=scene().module?.createRunnerAudio?.(audio,effectsBus))?.update(e.detail);else runnerAudio?.stop();});
function setSound(value){sound=value;syncInkFlow();if(!sound)runnerAudio?.stop();soundSystem?.setEnabled(value);}
$('sound').onclick=()=>setSound(!sound);
window.addEventListener('glimmer-sound',e=>{sound=e.detail;});
soundSystem=initArenaAudio(scene,(context,bus)=>{audio=context;effectsBus=bus;syncInkFlow();});
return soundSystem;
}
