// --------------------------------------------------
// Wish music box
//
// Original, royalty-free melodies synthesised live with the
// Web Audio API: no audio files, nothing to license, works
// offline inside the Android app too. Browsers only allow
// sound after a user gesture, so start() must be called from
// a tap/click handler (the "Open your surprise" button).
// --------------------------------------------------

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const PENTATONIC = [0, 2, 4, 7, 9];
const MINOR_PENTATONIC = [0, 3, 5, 7, 10];

// melody: [scaleDegree | null (rest), beats]
// chords: bass root per bar, in semitones from the song root.
// Each song's melody adds up to chords.length * beatsPerBar.
const SONGS = {
  // Bright and bouncy: birthdays, festivals, "other".
  party: {
    bpm: 128, root: 72, scale: MAJOR, beatsPerBar: 4, volume: 0.22, harmony: true,
    chords: [0, 7, 5, 0],
    melody: [
      [4, 0.5], [4, 0.5], [5, 0.5], [4, 0.5], [2, 1], [0, 1],
      [1, 0.5], [2, 0.5], [4, 1], [7, 2],
      [7, 0.5], [6, 0.5], [5, 0.5], [4, 0.5], [5, 1], [3, 1],
      [2, 0.5], [1, 0.5], [2, 0.5], [4, 0.5], [0, 2],
    ],
  },
  // A slow waltz: weddings, anniversaries, engagements.
  romantic: {
    bpm: 92, root: 65, scale: MAJOR, beatsPerBar: 3, volume: 0.2, harmony: true,
    chords: [0, 7, 5, 0, 0, 5, 7, 0],
    melody: [
      [2, 1], [4, 1], [7, 1],
      [6, 2], [4, 1],
      [5, 1], [4, 1], [2, 1],
      [4, 3],
      [2, 1], [4, 1], [9, 1],
      [8, 2], [7, 1],
      [6, 1], [5, 1], [1, 1],
      [0, 3],
    ],
  },
  // Uplifting: graduation, new job, promotion, retirement.
  anthem: {
    bpm: 116, root: 67, scale: MAJOR, beatsPerBar: 4, volume: 0.2, harmony: true,
    chords: [0, 5, 5, 7, 0, 5, 7, 0],
    melody: [
      [0, 1], [4, 1], [7, 1.5], [6, 0.5],
      [5, 1], [4, 1], [2, 2],
      [3, 1], [5, 1], [7, 1], [9, 1],
      [8, 3], [null, 1],
      [7, 1], [6, 0.5], [5, 0.5], [4, 1], [7, 1],
      [5, 1], [4, 1], [3, 2],
      [2, 1], [4, 1], [1, 1], [2, 1],
      [0, 3], [null, 1],
    ],
  },
  // A soft lullaby: baby shower, newborn.
  lullaby: {
    bpm: 72, root: 72, scale: PENTATONIC, beatsPerBar: 3, volume: 0.18, harmony: false,
    chords: [0, 5, 0, 7, 0, 5, 7, 0],
    melody: [
      [2, 2], [3, 1],
      [4, 2], [3, 1],
      [2, 1], [1, 1], [0, 1],
      [1, 3],
      [2, 2], [3, 1],
      [4, 1], [5, 1], [4, 1],
      [3, 1], [2, 1], [1, 1],
      [0, 3],
    ],
  },
  // Quiet and spacious: memorial.
  calm: {
    bpm: 58, root: 69, scale: MINOR_PENTATONIC, beatsPerBar: 4, volume: 0.14, harmony: false,
    chords: [0, -4, 3, -2, -4, 0, -2, 0],
    melody: [
      [2, 2], [1, 1], [0, 1],
      [1, 4],
      [2, 1], [3, 1], [4, 2],
      [3, 4],
      [4, 2], [3, 1], [2, 1],
      [1, 2], [2, 2],
      [1, 1], [0, 1], [-1, 2],
      [0, 4],
    ],
  },
  // Gentle and warm: housewarming, get well, thank you, just because.
  warm: {
    bpm: 100, root: 67, scale: MAJOR, beatsPerBar: 4, volume: 0.2, harmony: true,
    chords: [0, 5, 7, 0],
    melody: [
      [4, 1], [2, 0.5], [4, 0.5], [5, 1], [4, 1],
      [3, 1], [2, 1], [1, 2],
      [2, 1], [0, 0.5], [2, 0.5], [3, 1], [2, 1],
      [1, 1], [2, 1], [0, 2],
    ],
  },
};

// --------------------------------------------------
// Choices shown to the donor in the donation form.
// The ids must match the backend enum (OccasionDonation.wishMusic).
// "auto" picks the tune that fits the occasion; "none" is silent.
// --------------------------------------------------

export const WISH_MUSIC_OPTIONS = [
  { id: "auto", emoji: "✨", label: "Match the occasion" },
  { id: "party", emoji: "🎉", label: "Celebration" },
  { id: "romantic", emoji: "💞", label: "Romantic waltz" },
  { id: "anthem", emoji: "🏆", label: "Proud moment" },
  { id: "lullaby", emoji: "🌙", label: "Lullaby" },
  { id: "warm", emoji: "☀️", label: "Warm & gentle" },
  { id: "calm", emoji: "🕊️", label: "Peaceful" },
  { id: "none", emoji: "🔇", label: "No music" },
];

const OCCASION_MOODS = {
  Birthday: "party",
  Festival: "party",
  Other: "party",
  Wedding: "romantic",
  "Wedding Anniversary": "romantic",
  Engagement: "romantic",
  Graduation: "anthem",
  "New Job": "anthem",
  Promotion: "anthem",
  Retirement: "anthem",
  "Baby Shower": "lullaby",
  "Newborn / Naming Ceremony": "lullaby",
  "Memorial / In Loving Memory": "calm",
};

// The default tune for an occasion ("auto").
export const defaultMoodFor = (occasionType) => OCCASION_MOODS[occasionType] || "warm";

// The tune to play for a wish: the donor's choice, else the occasion's
// default. Returns null when the donor chose no music.
export const resolveWishMood = (choice, occasionType) => {
  if (choice === "none") return null;
  return SONGS[choice] ? choice : defaultMoodFor(occasionType);
};

const LOOKAHEAD = 0.3; // seconds of audio scheduled ahead
const TICK_MS = 60;

const midiToFreq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

export function createWishMusic(mood = "warm") {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;

  if (!mood || mood === "none") return null;
  const song = SONGS[mood] || SONGS.warm;
  let ctx;

  try {
    ctx = new Ctx();
  } catch {
    return null;
  }

  // master -> compressor -> speakers; bus feeds master + a soft echo.
  const compressor = ctx.createDynamicsCompressor();
  compressor.connect(ctx.destination);

  const master = ctx.createGain();
  master.gain.value = 0.0001;
  master.connect(compressor);

  const bus = ctx.createGain();
  bus.connect(master);

  const echo = ctx.createDelay(1);
  echo.delayTime.value = (60 / song.bpm) * 0.75;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.25;
  const wet = ctx.createGain();
  wet.gain.value = 0.3;
  bus.connect(echo);
  echo.connect(feedback);
  feedback.connect(echo);
  echo.connect(wet);
  wet.connect(master);

  const spb = 60 / song.bpm;
  const len = song.scale.length;
  const degreeToMidi = (deg) =>
    song.root + song.scale[((deg % len) + len) % len] + 12 * Math.floor(deg / len);

  // A music-box voice: sine + a quiet triangle an octave up, with a
  // fast pluck and a long natural decay.
  const voice = (midi, t, dur, vol, bright = true) => {
    const ring = Math.max(0.7, dur * 1.8);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ring);
    g.connect(bus);

    const o1 = ctx.createOscillator();
    o1.type = "sine";
    o1.frequency.value = midiToFreq(midi);
    o1.connect(g);
    o1.start(t);
    o1.stop(t + ring + 0.05);

    if (bright) {
      const g2 = ctx.createGain();
      g2.gain.value = 0.16;
      g2.connect(g);
      const o2 = ctx.createOscillator();
      o2.type = "triangle";
      o2.frequency.value = midiToFreq(midi + 12);
      o2.connect(g2);
      o2.start(t);
      o2.stop(t + ring + 0.05);
    }
  };

  const playBar = (offset, t) => {
    const bass = song.root - 24 + offset;
    voice(bass, t, song.beatsPerBar * spb, 0.2, false);

    if (song.beatsPerBar === 3) {
      // Waltz "oom-pah-pah".
      voice(bass + 19, t + spb, spb, 0.06, false);
      voice(bass + 19, t + 2 * spb, spb, 0.06, false);
    } else {
      voice(bass + 7, t + 2 * spb, 2 * spb, 0.12, false);
    }
  };

  let timer = null;
  let suspendTimer = null;
  let nextTime = 0;
  let idx = 0;
  let barBeat = 0;
  let bar = 0;
  let loop = 0;
  let destroyed = false;

  const tick = () => {
    while (nextTime < ctx.currentTime + LOOKAHEAD) {
      const [deg, beats] = song.melody[idx];

      if (barBeat === 0) playBar(song.chords[bar % song.chords.length], nextTime);

      if (deg !== null) {
        voice(degreeToMidi(deg), nextTime, beats * spb, 0.3);
        if (song.harmony && loop % 2 === 1) {
          voice(degreeToMidi(deg - 2), nextTime, beats * spb, 0.1);
        }
      }

      nextTime += beats * spb;
      barBeat += beats;
      if (barBeat >= song.beatsPerBar - 1e-6) {
        barBeat = 0;
        bar += 1;
      }

      idx += 1;
      if (idx >= song.melody.length) {
        idx = 0;
        bar = 0;
        loop += 1;
        nextTime += spb; // a breath between loops
      }
    }
  };

  const fadeTo = (value, seconds) => {
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now);
    master.gain.exponentialRampToValueAtTime(Math.max(value, 0.0001), now + seconds);
  };

  return {
    start() {
      if (destroyed) return;
      clearTimeout(suspendTimer);
      ctx.resume?.().catch(() => {});
      if (!timer) {
        nextTime = ctx.currentTime + 0.12;
        timer = setInterval(tick, TICK_MS);
        tick();
      }
      fadeTo(song.volume, 1.2);
    },

    pause() {
      if (destroyed) return;
      clearInterval(timer);
      timer = null;
      fadeTo(0.0001, 0.35);
      clearTimeout(suspendTimer);
      suspendTimer = setTimeout(() => ctx.suspend?.().catch(() => {}), 450);
    },

    // A short sparkle for celebrations. Silent while paused.
    chime() {
      if (destroyed || !timer) return;
      const t = ctx.currentTime + 0.02;
      const steps = mood === "calm" ? [0, 7, 12, 19] : [0, 4, 7, 12, 16, 19, 24];
      steps.forEach((s, i) => voice(song.root + 12 + s, t + i * 0.07, 0.4, 0.16));
    },

    destroy() {
      destroyed = true;
      clearInterval(timer);
      clearTimeout(suspendTimer);
      timer = null;
      ctx.close?.().catch(() => {});
    },
  };
}

// --------------------------------------------------
// The donor's own song (uploaded from their device)
//
// Same interface as createWishMusic(), so the wishes page treats
// both alike. If the song can't be loaded or played, it switches
// to the occasion's tune (fallbackMood) by itself.
// --------------------------------------------------

export const SONG_FILE_TYPES = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  aac: "audio/aac",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  opus: "audio/ogg",
  wav: "audio/wav",
  weba: "audio/webm",
  webm: "audio/webm",
};
export const MAX_SONG_SIZE = 15 * 1024 * 1024;

const SONG_TYPE_ALIASES = {
  "audio/mp3": "audio/mpeg",
  "audio/x-mp3": "audio/mpeg",
  "audio/x-m4a": "audio/mp4",
  "audio/m4a": "audio/mp4",
  "audio/x-aac": "audio/aac",
  "audio/aacp": "audio/aac",
  "audio/x-wav": "audio/wav",
  "audio/wave": "audio/wav",
  "audio/vnd.wave": "audio/wav",
  "audio/opus": "audio/ogg",
};

// Phones often report "" or odd types for audio: go by the extension
// and return a File with the type the server expects, or null.
export function normalizeSongFile(file) {
  if (!file) return null;
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  const declared = SONG_TYPE_ALIASES[file.type] || file.type;
  const type = Object.values(SONG_FILE_TYPES).includes(declared) ? declared : SONG_FILE_TYPES[ext] || "";
  if (!type) return null;
  return type === file.type ? file : new File([file], file.name, { type, lastModified: file.lastModified });
}

export function createSongPlayer(sources, fallbackMood) {
  if (typeof window === "undefined") return null;
  const list = (Array.isArray(sources) ? sources : [sources]).filter(Boolean);
  if (!list.length) return createWishMusic(fallbackMood);

  const VOLUME = 0.6;
  const audio = new Audio();
  audio.loop = true;
  audio.preload = "auto";
  audio.volume = 0;

  let sourceIndex = 0;
  let playing = false;
  let destroyed = false;
  let fader = null;
  let fallback = null;

  const fade = (to, ms, done) => {
    clearInterval(fader);
    const from = audio.volume;
    const steps = Math.max(1, Math.round(ms / 40));
    let i = 0;
    fader = setInterval(() => {
      i += 1;
      audio.volume = Math.min(1, Math.max(0, from + ((to - from) * i) / steps));
      if (i >= steps) {
        clearInterval(fader);
        fader = null;
        done?.();
      }
    }, 40);
  };

  const useFallback = () => {
    if (destroyed || fallback) return;
    audio.removeAttribute("src");
    fallback = createWishMusic(fallbackMood) || { start() {}, pause() {}, chime() {}, destroy() {} };
    if (playing) fallback.start();
  };

  const play = () => {
    audio.play().then(
      () => fade(VOLUME, 1200),
      (err) => {
        // NotAllowedError = no user gesture yet; anything else = bad file.
        if (err?.name !== "NotAllowedError" && err?.name !== "AbortError") useFallback();
      }
    );
  };

  audio.addEventListener("error", () => {
    if (destroyed || fallback) return;
    sourceIndex += 1;
    if (sourceIndex < list.length) {
      audio.src = list[sourceIndex];
      if (playing) play();
    } else {
      useFallback();
    }
  });

  audio.src = list[0];

  return {
    isSong: true,
    start() {
      if (destroyed) return;
      playing = true;
      if (fallback) return fallback.start();
      play();
    },
    pause() {
      if (destroyed) return;
      playing = false;
      if (fallback) return fallback.pause();
      fade(0, 350, () => {
        if (!playing) audio.pause();
      });
    },
    // Sparkles over someone's song would clash; only the tune chimes.
    chime() {
      fallback?.chime();
    },
    destroy() {
      destroyed = true;
      clearInterval(fader);
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      fallback?.destroy();
    },
  };
}
