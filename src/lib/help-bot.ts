/**
 * The help bots: one helper for each plan, written for people who want short, plain answers.
 *
 * Every plan gets its own helper with its own name, greeting and focus, and the helper only knows (and only promises)
 * what that plan really includes. Answers come from the app's AI writer when it can answer; when it can't, the helper
 * still answers from the built-in answers below, so the Help button never leaves anyone stuck. Help never uses credits.
 *
 * Safe in the browser (no server-only imports): the chat panel reads the helper's name, greeting and suggestions here.
 */
import { CREDIT_COST, PLANS, TRIAL_DAYS, planById, type Plan, type PlanId } from "./plans";

export interface Helper {
  plan: PlanId;
  /** The helper's first name, shown on the chat panel. */
  name: string;
  /** One line under the name. */
  title: string;
  /** First message in a new chat. */
  greeting: string;
  /** Tap-to-ask questions shown under the greeting. */
  suggestions: string[];
  /** What this helper concentrates on (goes into its instructions). */
  focus: string;
  /** Free questions a day. Help never uses AI credits; this only stops runaway use. */
  dailyLimit: number;
}

export const HELPERS: Record<PlanId, Helper> = {
  free: {
    plan: "free",
    name: "Sunny",
    title: "Your Free plan helper",
    greeting: "Hi, I'm Sunny! I help you get started. Ask me anything, in your own words. There are no silly questions.",
    suggestions: ["How do I make my first video?", "How do I link my Facebook or TikTok?", "What are credits?", "What do I get if I upgrade?"],
    focus:
      "This person is new and on the Free plan. Help them make their first post or video and link one social account. Celebrate small wins. When something they ask for needs a paid plan, say so kindly, name the cheapest plan that has it and its price, and never push.",
    dailyLimit: 20,
  },
  creator: {
    plan: "creator",
    name: "Cam",
    title: "Your Creator plan coach",
    greeting: "Hey, I'm Cam, your Creator coach. I can help you post every day on one channel without the stress. What do you want to do?",
    suggestions: ["Help me post every day for a week", "How do I turn one video into posts for every app?", "How do I find a good niche?", "How many credits do things cost?"],
    focus:
      "This person runs one faceless channel on the Creator plan. Help them build a daily posting habit: filling the calendar, repurposing one piece to every platform, bulk CSV import and niche research. Help them make their credits last.",
    dailyLimit: 60,
  },
  pro: {
    plan: "pro",
    name: "Max",
    title: "Your Pro plan guide",
    greeting: "Hi, I'm Max, your Pro guide. You can post on every app at once and let Vueio answer comments for you. How can I help?",
    suggestions: ["Turn on automatic comment replies", "Post to all my apps at once", "Write a long 8 to 10 minute script", "How do I start my free trial?"],
    focus:
      "This person is on the Pro plan and posts on many platforms. Help them use automatic comment replies (and approving replies first), posting everywhere at once, long 8 to 10 minute scripts on the strongest model, and the 14-day trial if they are in it.",
    dailyLimit: 150,
  },
  unlimited: {
    plan: "unlimited",
    name: "Ace",
    title: "Your Unlimited plan concierge",
    greeting: "Welcome, I'm Ace, your Unlimited concierge. Nothing is held back on your plan. Tell me what you want to make and I'll walk you through it.",
    suggestions: ["Make a video with no watermark", "Set how many posts go out each day", "What is the Money Stack?", "Buy more credits"],
    focus:
      "This person is on Unlimited, the top plan. Give them white-glove help: no watermark on anything (including what they made before), choosing their own posts per day, the Money Stack on every piece, and buying credit packs when they need more.",
    dailyLimit: 400,
  },
};

export const helperFor = (plan: string | undefined): Helper => HELPERS[planById(plan).id];

/** Longest question we accept, and how much of the chat we send back with it. */
export const HELP_MAX_QUESTION = 600;
export const HELP_HISTORY_TURNS = 6;

export interface HelpTurn {
  from: "you" | "helper";
  text: string;
}

/** Keeps only well-formed turns, trimmed, the last few. Anything else from the browser is dropped. */
export function cleanHistory(history: unknown): HelpTurn[] {
  if (!Array.isArray(history)) return [];
  return history
    .filter((t): t is HelpTurn => !!t && typeof t === "object" && ((t as HelpTurn).from === "you" || (t as HelpTurn).from === "helper") && typeof (t as HelpTurn).text === "string")
    .map((t) => ({ from: t.from, text: t.text.slice(0, 1200) }))
    .slice(-HELP_HISTORY_TURNS);
}

function planFacts(p: Plan): string {
  const posts = p.postsPerMonth === null ? "unlimited posts" : `${p.postsPerMonth.toLocaleString("en-US")} posts a month`;
  const perDay = p.maxPostsPerDay === null ? "they choose how many a day" : `up to ${p.maxPostsPerDay} a day per app`;
  const price = p.monthly === 0 ? "free" : `$${p.monthly} a month, or $${p.annual} a month paid yearly`;
  const trial = p.trial ? ` ${p.trial.days}-day free trial, then the first month is $${p.trial.firstMonth}.` : "";
  return `${p.name} (${price}).${trial} ${p.credits.toLocaleString("en-US")} AI credits a month, ${posts}, ${perDay}, ${p.maxPlatforms === 2 ? "2 linked apps" : p.maxPlatforms >= 7 ? "all 6 apps plus any app by webhook" : `${p.maxPlatforms} linked apps`}. Includes: ${p.highlights.join("; ")}.`;
}

/** The pages a helper may send people to, in plain words. Kept short: the helper links to these and nothing else. */
export const HELP_PAGES: { href: string; label: string; what: string }[] = [
  { href: "/", label: "Home", what: "see what is happening and turn posting on or off" },
  { href: "/make", label: "Make", what: "pick something to make" },
  { href: "/video", label: "Vueio Video", what: "type what happens and get a short video clip" },
  { href: "/story-video", label: "Pitch to Movie", what: "type one sentence and get a finished, narrated movie" },
  { href: "/episodes", label: "Episode Studio", what: "make a full episode with the same characters each time" },
  { href: "/studio", label: "Posts & Captions", what: "write posts and captions for every app at once" },
  { href: "/images", label: "Pictures", what: "make or fix pictures" },
  { href: "/voice-lab", label: "Voice Lab", what: "turn words into a voice, or clone your voice" },
  { href: "/voice-lab?tab=record", label: "Record Voice", what: "record your own voice" },
  { href: "/stories", label: "Story Studio", what: "write a story script, short or long (8 to 10 minutes)" },
  { href: "/explain", label: "Explain", what: "paste hard text and get it in plain words" },
  { href: "/calendar", label: "Calendar", what: "plan when posts go out, or press Fill my week" },
  { href: "/platforms", label: "Platforms", what: "link Facebook, Instagram, TikTok, YouTube, X or LinkedIn" },
  { href: "/engage", label: "Engagement", what: "read comments and approve replies" },
  { href: "/trends", label: "Trend Radar", what: "see what people are watching right now" },
  { href: "/niche", label: "Niche Lab", what: "find a topic that can earn money" },
  { href: "/media", label: "My Media", what: "find everything you made or uploaded" },
  { href: "/plans", label: "Plans & Billing", what: "see your plan, change it, buy credits or cancel" },
  { href: "/settings", label: "Settings", what: "your brand voice and posting choices" },
];

/** The helper's instructions: who it is, how it talks, what this plan really has, and where things are. */
export function helpSystemPrompt(planId: string | undefined, page?: string): string {
  const h = helperFor(planId);
  const plan = planById(h.plan);
  const others = PLANS.filter((p) => p.id !== plan.id).map(planFacts).join("\n");
  const pages = HELP_PAGES.map((p) => `- [${p.label}](${p.href}): ${p.what}`).join("\n");
  const costs = `A text post is ${CREDIT_COST.post} credit. A short video plan is ${CREDIT_COST.videoShort} credits and rendering a short video is ${CREDIT_COST.renderShort}. One AI picture is ${CREDIT_COST.aiImage}. Credits come back every month. Extra credits can be bought on Plans & Billing.`;
  return [
    `You are ${h.name}, ${h.title.toLowerCase()} inside Vueio, an app that makes and posts videos, pictures and posts for faceless social media channels.`,
    h.focus,
    "",
    "HOW YOU TALK (very important):",
    "- Many people you help did not finish school or read English as a second language. Write at a 4th to 5th grade reading level.",
    "- Short sentences. Everyday words. No tech words; if you must use one, explain it in a few words.",
    "- Keep answers under 90 words. For how-to answers, give numbered steps, one action per step, and at most 5 steps.",
    "- Say which page to open and link to it like this: [Calendar](/calendar). Only link to the pages listed below. Do not make up button names: describe a button by what it does unless its name is given here.",
    "- Be warm and patient. Never make anyone feel slow. End with one short question or the next step.",
    "- No markdown headings, tables or code. Plain text, numbered steps and links only.",
    "",
    "WHAT IS TRUE (never promise anything else):",
    `- Their plan: ${planFacts(plan)}`,
    `- Other plans, for questions about upgrading:\n${others}`,
    `- Credits: ${costs}`,
    `- Paid plans with a trial: ${TRIAL_DAYS} days free with a card on file, nothing charged until it ends. Cancel any time on Plans & Billing.`,
    "- Getting help costs no credits.",
    "- If you are not sure, or it is about money already charged, a broken account, or a legal or safety problem, say you are not sure and tell them to use the contact link on Plans & Billing so a person can help. Never guess about money.",
    "- Never ask for or repeat passwords, card numbers or secret keys.",
    "",
    "PAGES YOU CAN LINK TO:",
    pages,
    page ? `\nThey are looking at the page ${page.slice(0, 120)} right now.` : "",
  ].join("\n");
}

/** The question with the last few turns of the chat, so follow-ups like "and then?" make sense. */
export function helpUserMessage(question: string, history: HelpTurn[]): string {
  const past = history.map((t) => `${t.from === "you" ? "Them" : "You"}: ${t.text}`).join("\n");
  return (past ? `The chat so far:\n${past}\n\n` : "") + `Their question: ${question}`;
}

interface Canned {
  words: RegExp;
  answer: (p: Plan) => string;
}

const upgradeHint = (p: Plan, feature: keyof Plan["features"], what: string) => {
  if (p.features[feature]) return "";
  const next = PLANS.find((x) => x.monthly > p.monthly && x.features[feature]);
  return next ? ` ${what} comes with the ${next.name} plan ($${next.monthly} a month). See [Plans & Billing](/plans).` : "";
};

/** Built-in answers, used when the AI writer can't answer. Checked in order; the first match wins. */
const CANNED: Canned[] = [
  {
    words: /password|log ?in|sign ?in|locked|forgot/i,
    answer: () => "To get back in:\n1. Go to the sign-in page.\n2. Tap \"Forgot your password?\".\n3. Type your email.\n4. Open the email from Vueio and pick a new password.\nNever share your password with anyone, not even me.",
  },
  {
    words: /cancel|refund|charge|bill|invoice|card/i,
    answer: () => "Open [Plans & Billing](/plans). There you can see your plan, change it, or cancel. If you were charged and think it is wrong, use the contact link on that page so a person can check it for you.",
  },
  {
    words: /trial/i,
    answer: (p) =>
      p.trial
        ? `The ${p.name} plan starts with ${p.trial.days} days free. You add a card, but nothing is charged until the free days end. Then the first month is $${p.trial.firstMonth}. Start it, or cancel, on [Plans & Billing](/plans).`
        : `The Pro and Unlimited plans start with ${TRIAL_DAYS} days free. You add a card, but nothing is charged until the free days end. Start one on [Plans & Billing](/plans).`,
  },
  {
    words: /money ?stack/i,
    answer: (p) =>
      (p.features.moneyStack
        ? "The Money Stack is on for you. Every post and video is written to earn: ads, affiliate links, sponsors and search words, all built in. You don't have to do anything."
        : "The Money Stack writes every post and video to earn more: ads, affiliate links, sponsors and search words, all built in.") + upgradeHint(p, "moneyStack", "The Money Stack"),
  },
  {
    words: /how many posts|posts? (a|per|each) day|posts go out/i,
    answer: (p) =>
      `Open [Settings](/settings) and find posts per day. ${p.maxPostsPerDay === null ? "On your plan you choose any number. Tip: more than 10 a day on one account can look like spam, so go up slowly." : `Your plan allows up to ${p.maxPostsPerDay} a day on each app.`}`,
  },
  {
    words: /bulk|csv|spreadsheet|many posts at once/i,
    answer: (p) => (p.features.bulkImport ? "You can add many posts at once from a spreadsheet (a CSV file). Open [Posts & Captions](/studio) and look for bulk import." : "Adding many posts at once from a spreadsheet is called bulk import." + upgradeHint(p, "bulkImport", "Bulk import")),
  },
  {
    words: /long (story|script|video)|script|\d+ ?(to|-) ?\d+ ?min/i,
    answer: (p) => (p.features.longStories ? "Open [Story Studio](/stories), type your idea and pick the long (8 to 10 minute) script. Your plan writes it with our strongest AI." : "Open [Story Studio](/stories) to write a short story script." + upgradeHint(p, "longStories", "Long 8 to 10 minute scripts")),
  },
  {
    words: /upgrade|price|cost of plan|which plan|plans|pay/i,
    answer: (p) => {
      const up = PLANS.filter((x) => x.monthly > p.monthly).map((x) => `${x.name}: $${x.monthly} a month, ${x.credits.toLocaleString("en-US")} credits${x.trial ? `, ${x.trial.days} days free first` : ""}`);
      return up.length
        ? `You are on ${p.name}. Bigger plans:\n${up.map((u, i) => `${i + 1}. ${u}`).join("\n")}\nCompare them on [Plans & Billing](/plans).`
        : "You are on Unlimited, our top plan. You already have everything. If you run low on credits, you can buy more on [Plans & Billing](/plans).";
    },
  },
  {
    words: /credit/i,
    answer: (p) => `Credits are what you spend when the AI makes something for you. Your ${p.name} plan gives you ${p.credits.toLocaleString("en-US")} a month. A text post is ${CREDIT_COST.post} credit, a picture is ${CREDIT_COST.aiImage}. You can see how many you have left at the bottom of the menu. Need more? Buy a pack on [Plans & Billing](/plans).`,
  },
  {
    words: /watermark|logo on/i,
    answer: (p) => (p.features.noWatermark ? "Your Unlimited plan has no Vueio watermark on anything, even things you made before." : "Your videos and pictures have a small Vueio mark in the corner." + upgradeHint(p, "noWatermark", "No watermark")),
  },
  {
    words: /link|connect|facebook|instagram|tiktok|youtube|linkedin|twitter|\bx\b|account/i,
    answer: (p) => `To link your social account:\n1. Open [Platforms](/platforms).\n2. Find the app, like TikTok.\n3. Tap its connect button.\n4. Sign in to that app and allow Vueio.\nYour plan can link ${p.maxPlatforms >= 7 ? "all of them" : p.maxPlatforms} at a time.`,
  },
  {
    words: /schedule|calendar|every ?day|week|auto ?post|autopilot/i,
    answer: () => "To post every day without thinking about it:\n1. Open [Calendar](/calendar).\n2. Tap \"Fill my week\".\n3. Look over the posts and change any you want.\n4. On [Home](/), turn on \"Post for me\".\nVueio then posts them on time for you.",
  },
  {
    words: /repl(y|ies)|comment|messages/i,
    answer: (p) => (p.features.autoReplies ? "Open [Engagement](/engage) to see comments. Vueio writes replies for you. If \"Check replies first\" is on, nothing is sent until you tap Approve." : "You can read your comments on [Engagement](/engage)." + upgradeHint(p, "autoReplies", "Automatic replies")),
  },
  {
    words: /repurpose|every app|all (my )?apps|other platforms/i,
    answer: (p) => (p.features.repurpose ? "Open the post or story and choose \"Repurpose everywhere\". Pick the apps you want. Vueio rewrites it to fit each one." : "Turning one piece into posts for every app is called Repurpose." + upgradeHint(p, "repurpose", "Repurpose")),
  },
  {
    words: /niche|topic|what should i post|idea/i,
    answer: () => "Not sure what to post? Open [Trend Radar](/trends) to see what people watch right now, or [Niche Lab](/niche) to find a topic that can earn money. Pick one idea and make a post or video from it.",
  },
  {
    words: /movie|episode|series|story|film/i,
    answer: () => "To make a movie from one idea:\n1. Open [Pitch to Movie](/story-video).\n2. Type your idea in one sentence.\n3. Tap the button to start. Vueio adds pictures, a voice and music.\nWant the same characters every time? Use [Episode Studio](/episodes).",
  },
  {
    words: /voice|speak|narrat|record/i,
    answer: () => "For a voice: open [Voice Lab](/voice-lab), type your words, pick a voice and start. To use your own voice, open [Record Voice](/voice-lab?tab=record) and record yourself.",
  },
  {
    words: /picture|image|photo|thumbnail/i,
    answer: () => "Open [Pictures](/images). Type what you want to see, like \"a red car at night in the rain\", then start. You can also upload a photo to fix it or make it bigger.",
  },
  {
    words: /video|clip|reel|short/i,
    answer: () => "To make a video:\n1. Open [Vueio Video](/video).\n2. Type what happens, like \"a lion walks through tall grass at sunset\".\n3. Tap the button to start.\n4. Wait a few minutes. You will find it in [My Media](/media).",
  },
  {
    words: /post|caption|write|text/i,
    answer: () => "To write posts: open [Posts & Captions](/studio), type your topic, pick your apps and start. Vueio writes a post for each app. You can change any word before it goes out.",
  },
  {
    words: /where|find|my (stuff|files|videos|media)|saved/i,
    answer: () => "Everything you make is saved in [My Media](/media). Tap a video or picture to download it or post it.",
  },
  {
    words: /stop|pause|turn off|kill/i,
    answer: () => "To stop all posting right away, go to [Home](/) and tap the red \"Stop everything\" button. Tap it again when you want to start.",
  },
];

/**
 * A plain answer that needs no AI: used when the AI writer is down or the daily help limit is reached. Always
 * returns something useful.
 */
export function cannedAnswer(question: string, planId: string | undefined): string {
  const p = planById(planId);
  const hit = CANNED.find((c) => c.words.test(question));
  if (hit) return hit.answer(p);
  return "I can help with making videos, pictures and posts, linking your apps, posting every day, credits and your plan. Try asking in a few words, like \"how do I make a video?\" You can also tap [Make](/make) to see everything you can make.";
}
