const Groq = require("groq-sdk");
const promptStyles = require("./prompt-styles");

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY || "missing-set-GROQ_API_KEY" });
const MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

// Base rules for styles that don't bring their own (news, voiceover).
const FLOW_RULES = `
HARD REQUIREMENTS for every prompt you write:
- The video MUST be exactly 10 seconds long.
- It MUST be created for Google Flow "Omni" (text+image to video).
- Vertical 9:16 framing, social-media ready.
- Be cinematic and concrete: describe subject, action, camera movement, lighting and mood.
`.trim();

/**
 * Generate ONE Flow-ready prompt for a single calendar idea, in the client's chosen style.
 * `styleKey` selects a preset from lib/prompt-styles.js. `styleInstruction` (optional)
 * overrides with a fully custom template.
 */
async function generatePrompt({ businessName, businessDetails, topic, hook, styleKey, styleInstruction }) {
  const instruction = styleInstruction || promptStyles.getStyle(styleKey).instruction;

  const sys = `You are a senior short-form video creative director writing prompts for the
Google Flow "Omni" text-to-video model.

${instruction}`;

  const user = `Brand: ${businessName}
Brand brief: ${businessDetails || "(none provided)"}
Today's video topic: ${topic}
${hook ? `Angle / hook: ${hook}` : ""}

Write the single best prompt for this topic in the required format. Output ONLY the prompt.`;

  const res = await groq.chat.completions.create({
    model: MODEL,
    temperature: 0.8,
    max_tokens: 600,
    messages: [
      { role: "system", content: sys },
      { role: "user", content: user }
    ]
  });

  return (res.choices[0]?.message?.content || "").trim().replace(/^["']|["']$/g, "");
}

/**
 * Generate a content calendar: an array of { scheduled_date, topic, hook }.
 */
async function generateCalendar({ businessName, businessDetails, days = 7, startDate }) {
  const sys = `You are a social-media content strategist. You produce JSON content calendars
for short vertical videos. Always return STRICT JSON, no commentary, no markdown fences.`;

  const user = `Brand: ${businessName}
Brand brief: ${businessDetails || "(none provided)"}

Create a ${days}-day content calendar of distinct, engaging short-video ideas for this brand.
Return JSON ONLY, shaped exactly like:
{"items":[{"day":1,"topic":"...","hook":"..."}, ...]}
- "topic" = a short concrete idea (max ~8 words).
- "hook" = a one-line scroll-stopping angle.
- ${days} items, days 1..${days}, all unique.`;

  const res = await groq.chat.completions.create({
    model: MODEL,
    temperature: 0.9,
    max_tokens: 1500,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: sys },
      { role: "user", content: user }
    ]
  });

  let parsed;
  try {
    parsed = JSON.parse(res.choices[0]?.message?.content || "{}");
  } catch {
    parsed = { items: [] };
  }

  const base = startDate ? new Date(startDate) : new Date();
  return (parsed.items || []).map((it, i) => {
    const d = new Date(base);
    d.setDate(base.getDate() + (Number(it.day) ? Number(it.day) - 1 : i));
    return {
      scheduled_date: d.toISOString().slice(0, 10),
      topic: it.topic || `Idea ${i + 1}`,
      hook: it.hook || ""
    };
  });
}

/**
 * Generate YouTube publishing metadata for a finished video.
 */
async function generateYouTubeMeta({ businessName, businessDetails, topic, prompt, defaultTags }) {
  const sys = `You write YouTube Shorts metadata. Return STRICT JSON only, no markdown.`;
  const user = `Brand: ${businessName}
Brand brief: ${businessDetails || ""}
Video topic: ${topic || ""}
Video description (prompt used): ${prompt || ""}
${defaultTags ? `Always-include tags: ${defaultTags}` : ""}

Return JSON ONLY shaped like:
{"title":"<=90 chars catchy title","description":"2-4 line description","hashtags":"#a #b #c (3-6)","tags":"comma,separated,tags (8-15)"}`;

  const res = await groq.chat.completions.create({
    model: MODEL,
    temperature: 0.8,
    max_tokens: 600,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: sys },
      { role: "user", content: user }
    ]
  });

  try {
    return JSON.parse(res.choices[0]?.message?.content || "{}");
  } catch {
    return { title: topic || businessName, description: "", hashtags: "", tags: defaultTags || "" };
  }
}

/**
 * Generate ONE Flow-ready prompt from a news / RSS item, in scene-cut format
 * with an OFF-SCREEN voiceover (the model speaks the narration). Built to avoid
 * Veo policy violations: no on-camera anchor lip-syncing, no real public figures,
 * no graphic/sensitive content — representative b-roll only.
 */
async function generateNewsPrompt({ businessName, businessDetails, title, summary }) {
  const sys = `You write prompts for the Google Flow "Omni"/Veo text-to-video model, which generates
spoken audio. You produce a TWO-PART vertical (9:16) update video. Each part is 10 seconds, with
3 scenes per part. A professional on-screen PRESENTER delivers spoken dialogue at a clean modern
desk, intercut with cinematic b-roll that illustrates the topic.

CRITICAL POLICY RULES (must follow to avoid rejection):
- NEVER use the word "news". Use "update", "story", "report", or "briefing" instead.
- No real, named, or identifiable public figures, politicians, celebrities, or athletes.
- No real company names, brands, or logos. No copyrighted characters or media.
- No violence, weapons, disasters, medical/graphic content, or anything sensitive.
- Keep all visuals neutral, generic, symbolic, and brand-free.
- The presenter is a GENERIC anonymous person, never a real individual.
Output ONLY the prompt text in the exact shape requested, no markdown, no commentary.`;

  const user = `Channel: ${businessName}
Channel focus: ${businessDetails || "(general updates)"}
Topic: ${title}
Details: ${summary || "(none)"}

Write the prompt in EXACTLY this two-part shape (keep the headers and structure):

Part 1 (10 Seconds)
Scene 1 (0-3 sec)
Visual: <generic professional presenter at a modern desk, a themed banner behind them relevant to the topic>
Dialogue: "<spoken opening line introducing the topic, ~15-20 words>"
Scene 2 (3-7 sec)
Visual: <cinematic b-roll illustrating the main detail of the topic, generic and brand-free>
Dialogue: "<spoken line with the key detail, ~15-20 words>"
Scene 3 (7-10 sec)
Visual: <a symbolic or atmospheric reveal shot related to the topic>
Dialogue: "<spoken line adding context or consequence, ~15-20 words>"

Part 2 (10 Seconds)
Scene 1 (0-4 sec)
Visual: <cinematic recreation of the core concept, subtle tasteful effects, no real people>
Dialogue: "<spoken line expanding the story, ~15-20 words>"
Scene 2 (4-8 sec)
Visual: <supporting cinematic scenes with dramatic lighting and generic audience or environment>
Dialogue: "<spoken line on why it matters or the buzz around it, ~15-20 words>"
Scene 3 (8-10 sec)
Visual: <presenter returns on screen with themed graphics>
Dialogue: "<spoken closing takeaway line, ~15-20 words>"
On-Screen Text: "Follow for More Updates"

Style: clean modern broadcast look, cinematic lighting, smooth cuts, ultra-realistic 4K, calm
confident narration. Generic anonymous presenter only. No real people, no logos, no brands.`;

  const res = await groq.chat.completions.create({
    model: MODEL,
    temperature: 0.6,
    max_tokens: 800,
    messages: [
      { role: "system", content: sys },
      { role: "user", content: user }
    ]
  });

  let out = (res.choices[0]?.message?.content || "").trim().replace(/^["']|["']$/g, "");
  // Safety net: scrub any banned word that slipped through
  out = out.replace(/\bnews\b/gi, "update");
  return out;
}

/**
 * Generate a short SPOKEN voiceover script (the words to be narrated) sized to
 * the clip length. ~24-30 words ≈ 10 seconds.
 */
async function generateVoiceScript({ businessName, topic, prompt, seconds = 10 }) {
  const words = Math.round((seconds / 10) * 27);
  const sys = `You write punchy spoken voiceover lines for short vertical videos. Output ONLY the
words to be spoken — no stage directions, no quotes, no emojis, no hashtags, no markdown.`;
  const user = `Brand/channel: ${businessName}
Topic: ${topic || ""}
Scene being shown: ${prompt || ""}

Write a natural, engaging voiceover of about ${words} words (≈${seconds} seconds when read aloud)
that narrates this clip. Plain spoken sentences only.`;

  const res = await groq.chat.completions.create({
    model: MODEL,
    temperature: 0.8,
    max_tokens: 200,
    messages: [
      { role: "system", content: sys },
      { role: "user", content: user }
    ]
  });
  return (res.choices[0]?.message?.content || "").trim().replace(/^["']|["']$/g, "");
}

module.exports = { generatePrompt, generateNewsPrompt, generateCalendar, generateYouTubeMeta, generateVoiceScript, promptStyles };