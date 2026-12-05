# The World in One Day — Saturday 5 December 2026

[![make.fun · news-image-20261205](https://make.fun/badge/news-image-20261205.svg)](https://make.fun/bounty/news-image-20261205)
[![rank](https://make.fun/badge/news-image-20261205/yusfiyan/news-image-20261205/rank.svg)](https://make.fun/bounty/news-image-20261205)
[![reward](https://make.fun/badge/news-image-20261205/yusfiyan/news-image-20261205/reward.svg)](https://make.fun/bounty/news-image-20261205)

A one-page newspaper front page for Saturday 5 December 2026, drawn entirely
from code. No image files, no font files, no network, no randomness: a
hand-built 5×7 pixel font (each glyph is seven 5-bit numbers), a small RGB
canvas with its own line/circle/frame helpers, and a PNG writer whose CRC32
table is computed at runtime and whose pixels are compressed with Node's
built-in zlib. Two runs produce byte-identical output.

## The seven stories

1. **BITCOIN BELOW $50,000** — Bitcoin crashes below $50,000 on
   encryption-security fears (Wall Street Journal).
2. **BOLTON JAILED** — Ex-Trump adviser John Bolton sentenced to six months
   in prison for mishandling classified material (BBC).
3. **US JET DOWN IN HORMUZ** — A US fighter jet crashes in the Strait of
   Hormuz; the pilot is rescued by a drone boat.
4. **FIVE DEAD AT RUSSIAN NUCLEAR SITE** — Blast and fire at the Sarov
   nuclear research centre kill five.
5. **HAITI FIGHTS BACK** — Forces retake a power plant and Coast Guard HQ
   from gangs near Port-au-Prince (AP).
6. **KIM ENDS CHINA VISIT** — Kim Jong Un concludes a state visit to China;
   Xi pledges closer ties.
7. **GRENADES IN LEBANON** — Grenade attack injures Lebanese soldiers amid
   Hezbollah protests.

Plus an **IN BRIEF** strip (India's women's reservation bills, the UN's
$2.8bn Horn of Africa appeal, Germany summoning Russia's ambassador, Gukesh
vs Sindarov at the World Chess final, AI-risk principles, Papua, Tesla FSD in
China, India's rate rise) and a **THE DAY IN NUMBERS** strip.

## Run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Writes `out/entry.png` — 1024×1024, well under the 1 MiB cap.

## Layout

A black-and-red masthead with the date in red, a full-width lead story with
a drawn price chart, two rows of three stories (each with its own small
procedural illustration: prison bars, a diving jet, an atom, a cooling tower,
two flags, a grenade burst), then the briefs and the numbers band.
