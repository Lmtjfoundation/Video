/**
 * Mature (18+) videos: an opt-in mode each member turns on for themselves (Settings → Voice & mature mode) after
 * confirming they're 18 or older. Episode Studio and the Writers Room can then write romance the way a TV drama or an
 * R-rated comedy shows it: dating, flirting, kissing, a couple waking up under the covers, innuendo and sex jokes in
 * the dialogue. Never nudity, never sex on screen, adults only, and a mature video is never posted automatically.
 *
 * Pure (no server imports), so the rules can be unit-tested.
 */

/** What the writers never put in a video on the normal setting. Both writers' prompts carry this exact sentence. */
export const NEVER_DEFAULT =
  "Never: sexual content or nudity, sexual violence, children or anyone who looks underage hurt or in danger, torture, dismemberment or lingering gore, self-harm, hate symbols or slurs, or how-to detail for weapons, drugs or crimes.";

/** The same list for a Mature (18+) video: romance and innuendo are allowed (see the addon), sex and nudity still aren't. */
export const NEVER_MATURE =
  "Never: nudity of any kind (no bare breasts, buttocks or genitals, no see-through clothing), sex or any sexual act on screen or in a picture description, sexual violence or anything without clear consent, any romantic, flirtatious or sexual moment involving or aimed at someone who is or looks under 18, children or anyone who looks underage hurt or in danger, torture, dismemberment or lingering gore, self-harm, hate symbols or slurs, or how-to detail for weapons, drugs or crimes.";

/** Appended to the writer's instructions for a Mature (18+) video. */
export const MATURE_VIDEO_ADDON = `MATURE (18+) MODE
The member who asked for this video is an adult who turned on Mature (18+) videos. Romance can be on screen the way a TV drama or an R-rated comedy shows it.
- Allowed: dating, flirting, chemistry, kissing, a couple in bed under the covers (talking, laughing, waking up), a door closing on a couple, innuendo, sex jokes and adult banter in the dialogue, and strong language.
- Suggest, never show. Every intimate moment is filmed the way network television does it: the camera cuts away or the door closes before anything sexual begins. Everyone is clothed in every picture; in bed, people wear T-shirts, pyjamas or a slip, with the covers up. Say what they wear in each intimate still.
- Everyone in a romantic or flirtatious moment is clearly an adult: write their looks at 25 or older. No romance, flirting or innuendo involves or is aimed at anyone who is or looks under 18, and no children appear in those scenes.
- Consent is always clear: nothing sexual is pressured, forced, drugged, or with someone asleep or incapacitated.
- Jokes are about adult life. Never joke about minors in a sexual way, about sexual violence, or with sexual slurs.
- Film a kiss simply, so faces stay intact: a close two-shot as the couple lean in slowly, or the moment after (foreheads together, a smile). Never a long, moving kiss or an embrace that turns them around.
- Keep the still and motion text plain and non-graphic. The picture and video makers turn down anything sexual, and a turned-down shot is dropped from the episode.`;

/** Added to every picture prompt of a mature video, so the pictures keep everyone clothed. */
export const MATURE_PICTURE_RULE = "Everyone is fully clothed. No nudity and no see-through clothing.";

/** Added to the negative prompt (or the "avoid" list) of a mature video's clips. */
export const MATURE_NEGATIVE = "nudity, nude, naked, topless, nipples, genitals, see-through clothing, sexual activity";

/**
 * The writer's instructions for a video: unchanged on the normal setting; for a mature video, the "Never" sentence is
 * swapped for the mature one and the mature rules are added. A mature video refuses to start if the base prompt lost
 * its "Never" sentence, so an edit to a writer's prompt can't quietly drop the safety rules from mature videos.
 */
export function matureSystem(base: string, mature: boolean): string {
  if (!mature) return base;
  if (!base.includes(NEVER_DEFAULT)) throw new Error("Mature (18+) videos are unavailable: the writer's safety rules are missing.");
  const swapped = base.replace(NEVER_DEFAULT, NEVER_MATURE);
  // The mature rules go before the writer's closing "Return ONLY this JSON" instruction, so that stays the last word.
  const end = swapped.lastIndexOf("\nReturn ONLY");
  return end < 0 ? `${swapped}\n\n${MATURE_VIDEO_ADDON}` : `${swapped.slice(0, end)}\n${MATURE_VIDEO_ADDON}\n${swapped.slice(end)}`;
}

/**
 * The 18+ rule for a settings change, as the settings API applies it. `matureVideoAdult` is the member ticking
 * "I'm 18 or older" on the Settings page: it's taken out of the change, and the server records when (only it ever sets
 * `matureVideoAdultAt`). Mature videos turn on only with that confirmation, now or from before. Returns the message to
 * show when the change is refused, or null; the change is edited in place.
 */
export function applyMatureVideoConsent(
  patch: { matureVideo?: boolean; matureVideoAdultAt?: string; matureVideoAdult?: boolean },
  before: { matureVideo: boolean; matureVideoAdultAt?: string },
  now: string,
): string | null {
  const adultNow = patch.matureVideoAdult === true;
  delete patch.matureVideoAdult;
  delete patch.matureVideoAdultAt;
  if (patch.matureVideo !== undefined) patch.matureVideo = patch.matureVideo === true;
  if (patch.matureVideo && !before.matureVideo && !adultNow && !before.matureVideoAdultAt) return "Confirm you're 18 or older to turn on Mature (18+) videos.";
  if (adultNow && !before.matureVideoAdultAt) patch.matureVideoAdultAt = now;
  return null;
}
