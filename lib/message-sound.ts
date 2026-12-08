let audioContext: AudioContext | null = null;
let audioUnlocked = false;

/** Call from a click or other user gesture so browsers permit later sounds. */
export function unlockMessageSounds() {
  if (typeof window === "undefined") return;
  const Context = window.AudioContext;
  if (!Context) return;
  try {
    audioContext ??= new Context();
    audioUnlocked = true;
    if (audioContext.state === "suspended") void audioContext.resume();
  } catch {
    audioUnlocked = false;
  }
}

export function playMessageReceivedSound() {
  if (!audioUnlocked || !audioContext || audioContext.state !== "running" || document.hidden) return;
  try {
    const start = audioContext.currentTime;
    [740, 988].forEach((frequency, index) => {
      const oscillator = audioContext!.createOscillator();
      const gain = audioContext!.createGain();
      const at = start + index * 0.12;
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, at);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.12, at + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.15);
      oscillator.connect(gain);
      gain.connect(audioContext!.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.16);
    });
  } catch {
    // Audio is a convenience; keep chat working if the browser blocks playback.
  }
}
