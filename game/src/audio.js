// WAKE THIEF audio: every sound is synthesised in Web Audio — twin-engine
// hum that tracks the throttle, wind over the canopy, ring chimes that climb
// with the chain, dash whoosh, storm thunder and a slow dawn pad. No files.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicT = 0;
    this.chordStep = 0;
  }

  // Browsers demand a gesture first; main.js calls this on key/click.
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);

    // Engine: two detuned saws through a low-pass, pitch follows throttle.
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc = [0, 7].map((detune) => {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = 72;
      o.detune.value = detune;
      o.connect(this.engineFilter);
      o.start();
      return o;
    });
    this.engineFilter.connect(this.engineGain).connect(this.master);

    // Wind: looping filtered noise, gain follows airspeed and storm distance.
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    this.windSource = this.ctx.createBufferSource();
    this.windSource.buffer = buffer;
    this.windSource.loop = true;
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 640;
    this.windFilter.Q.value = 0.55;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.0;
    this.windSource.connect(this.windFilter).connect(this.windGain).connect(this.master);
    this.windSource.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.55;
  }

  // Continuous flight sound, called every frame while playing.
  flight(throttle, speedKt, stormM, dashing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 58 + throttle * 74 + (dashing ? 26 : 0);
    for (const o of this.engineOsc) o.frequency.setTargetAtTime(rpm, t, 0.09);
    this.engineFilter.frequency.setTargetAtTime(320 + throttle * 640, t, 0.1);
    this.engineGain.gain.setTargetAtTime(0.045 + throttle * 0.05, t, 0.12);
    const stormNear = Math.max(0, 1 - stormM / 430);
    this.windGain.gain.setTargetAtTime(0.015 + (speedKt / 190) * 0.05 + stormNear * 0.075, t, 0.15);
    this.windFilter.frequency.setTargetAtTime(520 + speedKt * 3.4 + stormNear * 420, t, 0.2);
  }

  quiet() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(0.012, t, 0.3);
    this.windGain.gain.setTargetAtTime(0.008, t, 0.3);
  }

  tone(freq, seconds, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    o.connect(g).connect(this.master);
    o.start(t0);
    o.stop(t0 + seconds + 0.05);
  }

  noiseBurst(seconds, filterFreq, gain = 0.2, type = 'lowpass') {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(filterFreq, t0);
    f.frequency.exponentialRampToValueAtTime(Math.max(60, filterFreq * 0.3), t0 + seconds);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    src.connect(f).connect(g).connect(this.master);
    src.start(t0);
    src.stop(t0 + seconds + 0.05);
  }

  // Ring chime climbs a pentatonic ladder with the chain: you hear the theft.
  ring(chain, centred) {
    const ladder = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5];
    const base = ladder[Math.min(ladder.length - 1, Math.floor(chain / 3))];
    this.tone(base, 0.34, 'sine', 0.17);
    this.tone(base * 2, 0.22, 'triangle', 0.07);
    if (centred) { this.tone(base * 1.5, 0.4, 'sine', 0.13, null, 0.05); this.tone(base * 3, 0.3, 'sine', 0.06, null, 0.09); }
  }

  miss() { this.tone(196, 0.34, 'triangle', 0.15, 130); this.noiseBurst(0.4, 900, 0.10, 'bandpass'); }
  dash() { this.noiseBurst(0.75, 2400, 0.22, 'bandpass'); this.tone(330, 0.5, 'sine', 0.08, 880); }
  dashDenied() { this.tone(220, 0.14, 'square', 0.05, 185); }
  rockHit() { this.noiseBurst(0.5, 700, 0.3); this.tone(82, 0.45, 'sine', 0.26, 48); }
  relic() { [880, 1108.7, 1318.5, 1760].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.12, null, i * 0.07)); }
  thunder() { this.noiseBurst(1.5, 240, 0.32); this.tone(55, 1.2, 'sine', 0.2, 38); }
  stallWarning() { this.tone(990, 0.11, 'square', 0.035); }
  landed(good) {
    const notes = good ? [523.25, 659.25, 783.99, 1046.5] : [392, 329.63, 261.63];
    notes.forEach((f, i) => this.tone(f, 0.65, 'triangle', 0.15, null, i * 0.13));
    this.noiseBurst(0.8, 500, 0.10);
  }
  uiClick() { this.tone(740, 0.08, 'triangle', 0.08); }

  // Slow dawn pad: four chords, one every four seconds, kept under the wind.
  music(dt, intensity) {
    if (!this.ctx || this.muted) return;
    this.musicT -= dt;
    if (this.musicT > 0) return;
    this.musicT = 4;
    const chords = [[220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66], [164.81, 220, 329.63]];
    const chord = chords[this.chordStep % chords.length];
    this.chordStep += 1;
    for (const f of chord) this.tone(f, 4.4, 'triangle', 0.028 + intensity * 0.02);
    if (intensity > 0.55) this.tone(chord[0] * 4, 1.6, 'sine', 0.03, null, 1.2);
  }
}
