/** What the ad says. a* lines are the announcer (Heart), n* lines narrate the true story in scene 3 (Fable). */
export const LINES = [
  { id: "a1", voice: "af_heart", speed: 1.05, text: "Got an idea? Vueio turns it into a finished video." },
  { id: "a2", voice: "af_heart", speed: 1.05, text: "Just type it in." },
  { id: "a3", voice: "af_heart", speed: 1.05, text: "Vueio writes it, paints it, voices it, and scores it." },
  { id: "n1", voice: "bm_fable", speed: 0.95, text: "Dresden, 2019. The street lights go dark." },
  { id: "n2", voice: "bm_fable", speed: 0.95, text: "Two thieves. One axe. A vault of jewels." },
  { id: "n3", voice: "bm_fable", speed: 0.95, text: "Their getaway car? Set on fire." },
  { id: "a4", voice: "af_heart", speed: 1.05, text: "Your characters keep the same face, scene after scene." },
  { id: "a5", voice: "af_heart", speed: 1.05, text: "Make cinematic short films, too." },
  { id: "a6", voice: "af_heart", speed: 1.05, text: "Then post everywhere, on autopilot." },
  { id: "a7", voice: "af_heart", speed: 0.95, text: "Vueio. Start free today." },
];

/**
 * Pronunciation fixes, applied to the phonemes: the engine reads "Vueio" as two quick syllables ("VYOO-yo");
 * a long, tense middle vowel gives the three the name has: VIEW-ee-oh.
 */
export const SAY = [["vjˈuːɪˌoʊ", "vjˈuːiːˌoʊ"]];
