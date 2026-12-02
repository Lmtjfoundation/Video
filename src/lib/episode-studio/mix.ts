/**
 * Episode Studio's sound, as ffmpeg arguments: the mix graph (stereo, and 5.1 surround for Theater) and the audio
 * tracks of the finished file. Pure, so tests pin it down.
 */

/**
 * The mix as one ffmpeg graph: the voices, the score and effects ducked under them, and the accents, to [out] (stereo).
 * With surround, also [out51]: dialogue in the centre speaker, the score and effects across the front, a delayed and
 * softened copy of them in the surrounds (so the room opens up without echoing the front), and their low end in the
 * subwoofer channel.
 */
export function mixGraph(o: { parts: string[]; voices: string[]; bed: string[]; accents: string; surround: boolean }): string {
  const n = Math.max(1, o.voices.length);
  if (!o.surround)
    return [
      ...o.parts,
      `${o.voices.join("")}amix=inputs=${n}:normalize=0,asplit=2[vox][key]`,
      `${o.bed.join("")}amix=inputs=${o.bed.length}:normalize=0[bed]`,
      `[bed][key]sidechaincompress=threshold=0.03:ratio=6:attack=15:release=350[ducked]`,
      `[vox][ducked]${o.accents}amix=inputs=3:normalize=0,alimiter=limit=0.9[out]`,
    ].join(";");
  return [
    ...o.parts,
    `${o.voices.join("")}amix=inputs=${n}:normalize=0,asplit=3[vox][key][vox51]`,
    `${o.bed.join("")}amix=inputs=${o.bed.length}:normalize=0[bed]`,
    `[bed][key]sidechaincompress=threshold=0.03:ratio=6:attack=15:release=350,asplit=2[ducked][ducked51]`,
    `${o.accents}asplit=2[acc][acc51]`,
    `[vox][ducked][acc]amix=inputs=3:normalize=0,alimiter=limit=0.9[out]`,
    `[vox51]pan=mono|c0=0.5*c0+0.5*c1[C]`,
    `[ducked51][acc51]amix=inputs=2:normalize=0,asplit=3[fr][sr][lf]`,
    `[fr]volume=-1dB,channelsplit=channel_layout=stereo[FL][FR]`,
    `[sr]adelay=12|17,lowpass=f=7000,volume=-4dB,channelsplit=channel_layout=stereo[SL][SR]`,
    `[lf]pan=mono|c0=0.5*c0+0.5*c1,lowpass=f=110,volume=-2dB[LFE]`,
    `[FL][FR][C][LFE][SL][SR]join=inputs=6:channel_layout=5.1:map=0.0-FL|1.0-FR|2.0-FC|3.0-LFE|4.0-BL|5.0-BR,alimiter=limit=0.9[out51]`,
  ].join(";");
}

/**
 * The sound tracks of the finished file. Social formats: one stereo track, loud and even for phones (-14 LUFS).
 * Theater: a film's dynamics (-18 LUFS, wide loudness range) on two tracks, stereo first (every player picks it) and
 * 5.1 surround second (home theaters and TVs offer it).
 */
export function muxArgs(surround: boolean): string[] {
  // loudnorm works at 192 kHz inside and hands that rate on: set 48 kHz back, or iPhones won't play the sound.
  if (!surround) return ["-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11,alimiter=limit=0.85:level=false", "-c:a", "aac", "-b:a", "256k", "-ar", "48000"];
  const film = "loudnorm=I=-18:TP=-2:LRA=16";
  return [
    "-map", "0:v", "-map", "1:a", "-map", "2:a", "-c:v", "copy",
    "-filter:a:0", `${film},alimiter=limit=0.79:level=false`, "-c:a:0", "aac", "-b:a:0", "256k", "-ac:a:0", "2",
    "-filter:a:1", `${film},alimiter=limit=0.79:level=false`, "-c:a:1", "aac", "-b:a:1", "512k", "-ac:a:1", "6",
    "-ar", "48000",
    "-metadata:s:a:0", "title=Stereo", "-metadata:s:a:0", "language=eng", "-metadata:s:a:1", "title=5.1 Surround", "-metadata:s:a:1", "language=eng",
    "-disposition:a:0", "default", "-disposition:a:1", "0",
  ];
}
