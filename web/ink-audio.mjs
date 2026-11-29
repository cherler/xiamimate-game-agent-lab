// A loop of softly filtered droplets follows the stream. All voices tail off
// through the game's effects bus, including on pause and when sound is muted.
export function createInkFlowSound(context, destination) {
 const seconds = 0.8;
 const buffer = context.createBuffer(1, Math.ceil(context.sampleRate*seconds), context.sampleRate);
 const wave = buffer.getChannelData(0);
 let previous = 0;
 for (let i=0;i<wave.length;i++) {
  previous = previous*.78 + (Math.random()*2-1)*.22;
  const phase = i / wave.length;
  wave[i] = previous*(.62+.24*Math.sin(phase*Math.PI*18)+.14*Math.sin(phase*Math.PI*26));
 }
 let voice = null, mode = 'off';
 return function flow(next) {
  if (mode === next) return;
  mode = next;
  const now = context.currentTime;
  if (next === 'off') {
   if (voice) {
    voice.volume.gain.setTargetAtTime(0,now,.018);
    voice.source.stop(now+.09);
    voice = null;
   }
   return;
  }
  if (!voice) {
   const source=context.createBufferSource(), filter=context.createBiquadFilter(), volume=context.createGain();
   source.loop=true;
   source.buffer=buffer;
   filter.type='bandpass';
   filter.Q.value=.85;
   volume.gain.value=0;
   source.connect(filter).connect(volume).connect(destination);
   source.onended=()=>{source.disconnect();filter.disconnect();volume.disconnect();};
   source.start();
   voice={source,filter,volume};
  }
  voice.filter.frequency.setTargetAtTime(next === 'wide' ? 1160 : 740, now, .055);
  voice.volume.gain.setTargetAtTime(next === 'wide' ? .26 : .13, now, .025);
 };
}
