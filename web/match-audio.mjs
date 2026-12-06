// Short cues use the effects slider. Frequencies are in Hz; times are in seconds.
function tone(context, bus, at, wave, startHz, endHz, duration, volume) {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(startHz, at);
  oscillator.frequency.exponentialRampToValueAtTime(endHz, at + duration);
  envelope.gain.setValueAtTime(0.0001, at);
  envelope.gain.exponentialRampToValueAtTime(volume, at + 0.005);
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  oscillator.connect(envelope).connect(bus);
  oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
  oscillator.start(at);
  oscillator.stop(at + duration);
}

const cues = {
  'spirit-echo':    [[0,'sine',440,437,.24,.046],[.50,'sine',660,656,.32,.042]],
  'spirit-knock':   [[0,'triangle',235,150,.15,.065]],
  'spirit-kindle':  [[0,'sine',392,522,.16,.068],[.13,'sine',658,658,.24,.060]],
  'spirit-harbor':  [[0,'sine',392,392,.42,.065],[.18,'sine',494,494,.45,.066],[.42,'sine',587,587,.66,.072]],
  'spirit-reunion': [[0,'sine',196,262,.60,.085],[.44,'sine',294,247,.60,.070],[1.13,'sine',220,330,.56,.085],[1.52,'sine',392,392,.65,.060]],
  'spirit-chill':   [[0,'sine',466,932,.23,.075],[.12,'triangle',1175,1568,.24,.06]],
  'spirit-frozen':  [[0,'triangle',988,1568,.09,.09],[.07,'sine',1397,1397,.32,.08],[.12,'sine',1865,1865,.42,.055]],
  'spirit-thaw':    [[0,'sine',988,392,.28,.065]],
  'spirit-spark':   [[0,'triangle',165,350,.20,.09],[.13,'sine',660,805,.14,.07]],
  'spirit-linked':  [[0,'triangle',130,67,.11,.12],[.06,'sine',523,523,.17,.11],[.22,'sine',784,784,.25,.12]],
  'spirit-gather':  [[0,'sine',137,237,.39,.12],[.10,'triangle',339,455,.31,.07]],
  'spirit-ignite':  [[0,'triangle',130,258,.32,.11],[.15,'sine',320,510,.21,.08]],
  'spirit-ready':   [[0,'sine',659,784,.17,.09]],
  'spirit-miss':    [[0,'triangle',255,126,.14,.085]],
  'spirit-launch':  [[0,'triangle',660,203,.32,.13],[.03,'sine',170,90,.19,.10]],
  'spirit-flare':   [[0,'triangle',157,65,.23,.15]],
  'spirit-bloom':   [[0,'triangle',176,66,.25,.14],[.13,'sine',523,659,.22,.10],[.27,'sine',784,988,.31,.08]],
  'spirit-capture': [[0,'sine',196,98,.32,.16],[.12,'triangle',392,523,.25,.095],[.38,'sine',659,988,.48,.10]],
  'spirit-stamp':   [[0,'triangle',587,587,.13,.10],[.14,'sine',740,740,.15,.10],[.29,'sine',880,880,.30,.11],[.30,'sine',1175,1175,.38,.065]],
  'fruit-slice':       [[0, 'triangle', 1150, 240, .065, .09], [.025, 'sine', 470, 650, .08, .07]],
  'fruit-juice':       [[0, 'sine', 660, 880, .10, .11], [.07, 'sine', 880, 1100, .09, .095], [.14, 'sine', 1100, 1320, .15, .085]],
  'harbor-fit':        [[0, 'triangle', 430, 250, .07, .10], [.04, 'sine', 700, 680, .06, .065]],
  'harbor-ready':      [[0,'triangle',523,523,.10,.10],[.09,'sine',784,784,.22,.10]],
  'harbor-tide':       [[0,'sine',510,850,.14,.10],[.06,'sine',780,980,.19,.085]],
  'harbor-ferry':      [[0,'sine',392,440,.23,.09],[.12,'sine',587,660,.22,.08]],
  'harbor-clock':      [[0,'triangle',780,430,.055,.10],[.09,'triangle',640,390,.05,.08],[.19,'sine',880,880,.16,.09]],
  'harbor-delivered':  [[0,'triangle',523,523,.15,.10],[.16,'triangle',659,659,.16,.10],[.34,'sine',784,784,.25,.11]],
  'harbor-signed':     [[0,'triangle',170,65,.085,.14],[.04,'sine',1047,1047,.26,.12],[.19,'triangle',784,784,.16,.075],[.34,'sine',1047,1047,.38,.10],[.34,'sine',659,659,.41,.07]],
  'bubble-fire':       [[0, 'sine', 380, 710, .08, .095]],
  'bubble-wall':       [[0, 'sine', 640, 530, .065, .065]],
  'bubble-pop':        [[0, 'sine', 700, 980, .09, .12], [.055, 'sine', 940, 1250, .09, .085]],
  'bubble-drop':       [[0, 'triangle', 784, 784, .1, .08], [.08, 'triangle', 988, 988, .12, .075], [.16, 'sine', 1175, 1175, .18, .09]],
  'snake-eat-teal':    [[0, 'sine', 930, 1190, .12, .12]],
  'snake-eat-orange':  [[0, 'triangle', 460, 650, .14, .11]],
  'pong-hit-normal':   [[0, 'triangle', 660, 200, .047, .17]],
  'pong-hit-power':    [[0, 'triangle', 1250, 160, .075, .2], [.018, 'sine', 190, 80, .08, .12]],
  'pong-hit-spin':     [[0, 'triangle', 660, 230, .045, .16], [.028, 'sine', 350, 820, .13, .09]],
  'ink-lead':          [[0, 'triangle', 587, 587, .10, .11], [.1, 'triangle', 880, 880, .18, .12]],
  'ink-behind':        [[0, 'sine', 587, 494, .11, .09], [.11, 'sine', 440, 392, .14, .08]],
  'kart-start':        [[0, 'triangle', 465, 930, .19, .12]],
  'kart-charged':      [[0, 'sine', 780, 780, .08, .11], [.065, 'sine', 1170, 1170, .15, .13]],
  'kart-release':      [[0, 'triangle', 235, 770, .14, .18]],
  'kart-nitro':        [[0, 'sawtooth', 90, 330, .29, .067], [.07, 'triangle', 185, 570, .32, .11]],
  'chess-battle':      [[0, 'triangle', 294, 286, .16, .16], [.12, 'triangle', 440, 428, .23, .15]],
  'rescue-boarded':    [[0, 'sine', 523, 523, .13, .14], [.13, 'sine', 659, 659, .13, .14], [.26, 'triangle', 784, 784, .3, .14]],
  'rescue-gate-break': [[0, 'sawtooth', 155, 55, .23, .16], [.07, 'triangle', 235, 46, .27, .16]],
  'rescue-reinforcements': [[0, 'triangle', 620, 390, .22, .14], [.26, 'triangle', 620, 390, .24, .13]],
  'card-cast':         [[0, 'sine', 370, 740, .24, .11], [.04, 'triangle', 554, 830, .19, .055]],
  'card-block':        [[0, 'triangle', 1080, 940, .2, .13], [.02, 'sine', 1584, 1510, .25, .085]],
  'card-damage':       [[0, 'triangle', 320, 68, .13, .19], [.014, 'sine', 112, 57, .14, .13]],
};

export function playMatchCue(context, bus, name) {
  if (!Object.hasOwn(cues, name)) return false;
  const now = context.currentTime;
  for (const [delay, ...voice] of cues[name]) tone(context, bus, now + delay, ...voice);
  return true;
}

// A bar of percussion can sit under any chord in the existing recording.
// [eighth note, drum, velocity]. The two mastered loops contain 96 / 128 beats.
const rhythm = {
  finale: [[0,'kick',.8],[1,'hat',.35],[2,'rim',.8],[3,'hat',.44],[4,'kick',.9],[5,'kick',.34],[6,'rim',.85],[7,'hat',.65]],
  station: [[0,'rim',.8],[2,'rim',.48],[4,'rim',.75],[7,'hat',.35]],
  market: [[0,'wood',.8],[3,'wood',.6],[4,'rim',.75],[6,'wood',.5]],
  river: [[0,'drop',.85],[2,'drop',.55],[5,'drop',.7],[7,'drop',.42]],
  forest: [[0,'wood',.7],[2,'hat',.4],[3,'wood',.65],[6,'wood',.6]],
  canyon: [[0,'kick',.85],[2,'kick',.4],[4,'rim',.8],[6,'rim',.35]],
  snow: [[0,'bell',.72],[3,'bell',.5],[6,'bell',.65]],
};
const drums = {
  kick: ['sine', 155, 48, .15, .34], rim: ['triangle', 1500, 510, .053, .17],
  hat: ['square', 4900, 2800, .025, .05], wood: ['triangle', 890, 550, .08, .18],
  drop: ['sine', 900, 1380, .096, .15], bell: ['sine', 2360, 2300, .2, .15],
};

export function createMusicAccents(context) {
  let nextEighth = null;
  let current = null;
  function strike(source, drum, velocity, when) {
    const [wave, start, end, length, level] = drums[drum];
    tone(context, source.gain, when, wave, start, end, length, level * velocity);
  }
  return {
    updateFinale(source, enabled) {
      if (!enabled || source?.id !== 'raspberry') { nextEighth = null; current = null; return; }
      const now = context.currentTime;
      const eighth = source.duration / (96 * 2);
      const origin = source.at - source.offset;
      const first = Math.ceil((now - origin) / eighth);
      if (current !== source) { current = source; nextEighth = first; }
      nextEighth = Math.max(first, nextEighth);
      while (origin + nextEighth * eighth < now + .17) {
        const [, drum, velocity] = rhythm.finale[nextEighth % 8];
        strike(source, drum, velocity, origin + nextEighth * eighth);
        nextEighth++;
      }
    },
    enterZone(source, zone) {
      if (source?.id !== 'skyline' || !Object.hasOwn(rhythm, zone) || zone === 'finale') return;
      const eighth = source.duration / (128 * 2);
      const origin = source.at - source.offset;
      const nextBeat = Math.ceil((context.currentTime - origin) / (2 * eighth));
      const start = origin + nextBeat * 2 * eighth;
      for (const [step, drum, velocity] of rhythm[zone]) strike(source, drum, velocity, start + step * eighth);
    },
  };
}
