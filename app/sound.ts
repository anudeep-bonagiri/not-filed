// Four short noises made in the browser: hinge, clap, paper, flag. No files. Nothing plays until the switch is on and the door has been pulled.
let ctx: AudioContext | null = null;
let on = false;

export function setSound(v: boolean) {
  on = v;
  if (v && !ctx) ctx = new AudioContext();
  if (v) ctx?.resume();
}

function noise(c: AudioContext, secs: number) {
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * secs), c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(); s.buffer = b; return s;
}

export type Noise = "hinge" | "clap" | "paper" | "flag" | "thud";

export function play(kind: Noise, delay = 0) {
  if (!on || !ctx) return;
  const c = ctx, t = c.currentTime + delay, g = c.createGain();
  g.connect(c.destination);
  const env = (peak: number, attack: number, len: number) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len); };
  if (kind === "hinge") {
    const o = c.createOscillator(), f = c.createBiquadFilter();
    o.type = "sawtooth"; o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(880, t + 0.28);
    f.type = "bandpass"; f.frequency.value = 1400; f.Q.value = 9;
    o.connect(f).connect(g); env(0.05, 0.04, 0.3); o.start(t); o.stop(t + 0.32);
  } else if (kind === "clap" || kind === "thud") {
    const n = noise(c, 0.12), f = c.createBiquadFilter(), o = c.createOscillator();
    f.type = "lowpass"; f.frequency.value = kind === "clap" ? 1100 : 420;
    o.type = "sine"; o.frequency.setValueAtTime(kind === "clap" ? 110 : 70, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    n.connect(f).connect(g); o.connect(g); env(kind === "clap" ? 0.5 : 0.35, 0.004, 0.14); n.start(t); o.start(t); o.stop(t + 0.16);
  } else if (kind === "paper") {
    const n = noise(c, 0.34), f = c.createBiquadFilter();
    f.type = "highpass"; f.frequency.setValueAtTime(1800, t); f.frequency.linearRampToValueAtTime(4200, t + 0.3);
    n.connect(f).connect(g); env(0.09, 0.12, 0.32); n.start(t);
  } else {
    const n = noise(c, 0.03), f = c.createBiquadFilter(), o = c.createOscillator();
    f.type = "highpass"; f.frequency.value = 2500;
    o.type = "square"; o.frequency.value = 1650;
    n.connect(f).connect(g); o.connect(g); env(0.16, 0.002, 0.05); n.start(t); o.start(t); o.stop(t + 0.05);
  }
}
