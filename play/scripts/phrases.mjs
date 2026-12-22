// Prints, as a JSON list, every sentence the site can read aloud (input of make-audio.py).
import { createServer } from 'vite';

const server = await createServer({
  root: `${import.meta.dirname}/..`,
  server: { middlewareMode: true, hmr: false },
  logLevel: 'error',
});
const { LESSONS, PRAISE, TRY_AGAIN, TOO_MANY, TOO_FEW, FINISHED, GIFT, HOUSE_HELLO, THANKS } =
  await server.ssrLoadModule('/src/content/lessons.ts');
const journey = await server.ssrLoadModule('/src/content/journey.ts');
const daily = await server.ssrLoadModule('/src/content/daily.ts');
const duo = await server.ssrLoadModule('/src/content/duo.ts');
const garden = await server.ssrLoadModule('/src/content/garden.ts');
const seasons = await server.ssrLoadModule('/src/season.ts');
const phrases = new Set([
  ...PRAISE,
  TRY_AGAIN,
  TOO_MANY,
  TOO_FEW,
  FINISHED,
  GIFT,
  HOUSE_HELLO,
  THANKS,
]);
journey.sentences().forEach((s) => phrases.add(s));
duo.duoSentences().forEach((s) => phrases.add(s));
garden.gardenSentences().forEach((s) => phrases.add(s));
daily.dailySentences().forEach((s) => phrases.add(s));
seasons.allSeasons().forEach((s) => phrases.add(s.hello));
for (const lesson of LESSONS) {
  for (let level = 1; level <= lesson.levels; level++) {
    // Questions are random: build many rounds to meet every sentence.
    for (let i = 0; i < 400; i++) {
      for (const a of lesson.build(level)) {
        phrases.add(a.say);
        if (a.type === 'explore') a.config.cards.forEach((c) => phrases.add(c.say));
        if (a.type === 'rhyme') a.config.lines.forEach((l) => phrases.add(l));
        if (a.type === 'breathe') phrases.add(a.config.breatheIn).add(a.config.breatheOut);
      }
    }
  }
}
await server.close();
process.stdout.write(
  JSON.stringify(
    [...phrases].sort((a, b) => a.localeCompare(b, 'vi')),
    null,
    1,
  ),
);
process.exit(0);
