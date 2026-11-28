// Writes the scene-by-scene video scripts (docs/guides/video-*.md) from the
// same words as the PDFs, so the animation matches the guides.
//   node scripts/guides/video.mjs
import { writeFileSync } from "node:fs";

import { family, owner } from "./content.mjs";

const PALETTE =
  "cream #fff9f5, logo green #1f3b2d (outlines and text), icing pink #f4b4b6, sunny #ffd66b, mint #8fd8b5, sky #8cc8f0, berry #f07b9a, lavender #b9a2ee, tangerine #ffaa66";

function script(g, name, audience, seconds) {
  const per = Math.round((seconds - 10) / g.scenes.length);
  let t = 5;
  const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const rows = g.scenes.map((s, i) => {
    const from = t;
    t += per;
    return `## Scene ${i + 1} · ${clock(from)}–${clock(t)} · ${s.title}

- **Voiceover:** ${s.line}
- **On-screen text:** “${s.title}”
- **Visual:** the ${s.wide ? "laptop browser" : "phone"} screen \`docs/guides/screens/${s.shot}\` slides in on a ${s.color} background; ${s.wide ? "zoom slowly toward the key area" : "a finger taps the main button"}.
- **Callouts (pop in one by one):**
${s.tips.map((x) => `  - ${x}`).join("\n")}
${s.fun ? `- **Sticker:** ${s.fun[0]}: ${s.fun[1]}\n` : ""}`;
  });
  return `# ${name}: animated video script

Built from \`scripts/guides/content.mjs\` (the same words as the PDF guide). Regenerate with \`pnpm guides:build\`.

- **Audience:** ${audience}
- **Length:** about ${seconds} seconds, ${g.scenes.length} scenes, vertical 9:16 for social and a 16:9 cut for the website.
- **Look:** flat, playful cartoon style matching the app: thick dark-green outlines, offset “sticker” shadows, round color blobs. Palette: ${PALETTE}. Headlines in a bold Bodoni-style serif; body in a clean sans.
- **Assets:** app screenshots in \`docs/guides/screens/\`, the logo in \`public/brand/logo-512.webp\`. Use only real app screens; don't invent features.
- **Voice:** warm, friendly, unhurried. Background music: light ukulele or marimba, low under the voice.
- **Rules:** never say or show “allergen-free”. Show the allergy warning text exactly as it appears in the app.

## Opening · 0:00–0:05

- **Voiceover:** ${g.coverLine}
- **Visual:** the Smart Cookie logo bounces in on icing pink with color blobs floating; title “${g.title}”.

${rows.join("\n")}
## Closing · ${clock(t)}–${clock(t + 5)}

- **Voiceover:** ${g.closing.title}. ${g.closing.lines[0]}
- **Visual:** logo on dark green; website address; small print: “${g.closing.legal}”

## Higgsfield prompt starter

> Playful flat 2D cartoon explainer for a kids' healthy meal service called Smart Cookie. Cream background, thick dark green (#1f3b2d) outlines, icing-pink (#f4b4b6) accents with sunny yellow, mint, sky blue, berry and lavender color blobs. Bold serif headlines. Show a smartphone/laptop displaying the provided app screenshot; gentle camera push-in, UI callouts popping in as rounded sticker cards with check marks. Cheerful, calm pacing, no text other than the provided headline.
`;
}

writeFileSync(
  "docs/guides/video-family.md",
  script(family, "Family quick-start", "parents and guardians (new sign-ups)", 75),
);
writeFileSync("docs/guides/video-owner.md", script(owner, "Owner & staff guide", "Hannah and Smart Cookie staff", 120));
console.log("wrote docs/guides/video-family.md, docs/guides/video-owner.md");
