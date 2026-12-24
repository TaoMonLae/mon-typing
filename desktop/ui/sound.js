let context;

export function tick(right) {
  context ??= new AudioContext();
  if (context.state !== "running") context.resume();
  const note = context.createOscillator();
  const volume = context.createGain();
  note.frequency.value = right ? 670 : 190;
  volume.gain.setValueAtTime(0.055, context.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.12);
  note.connect(volume).connect(context.destination);
  note.start();
  note.stop(context.currentTime + 0.12);
}
