let audioContext;

function wakeSound() {
  if (audioContext && audioContext.state !== "running") audioContext.resume();
}

function sound(from, to = from, delay = 0) {
  if (!prefs.audio || !window.AudioContext) return;
  audioContext ??= new AudioContext();
  wakeSound();
  const now = audioContext.currentTime + delay;
  const note = audioContext.createOscillator();
  const gain = audioContext.createGain();
  note.frequency.setValueAtTime(from, now);
  note.frequency.exponentialRampToValueAtTime(to, now + 0.09);
  gain.gain.setValueAtTime(0.055, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
  note.connect(gain).connect(audioContext.destination);
  note.start();
  note.stop(now + 0.12);
}

const tick = (correct) => sound(correct ? 670 : 190);
const popSound = () => sound(760, 130);
