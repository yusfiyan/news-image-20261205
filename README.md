# The World in One Day — 5 December 2026

[![make.fun · news-image-20261205](https://make.fun/badge/news-image-20261205.svg)](https://make.fun/bounty/news-image-20261205?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261205)
[![rank](https://make.fun/badge/news-image-20261205/yusfiyan/news-image-20261205/rank.svg)](https://make.fun/bounty/news-image-20261205/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261205)
[![reward](https://make.fun/badge/news-image-20261205/yusfiyan/news-image-20261205/reward.svg)](https://make.fun/bounty/news-image-20261205?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261205)

A one-page newspaper front page summing up Saturday 5 December 2026 in seven
stories — plus eight more in brief and the day in numbers — drawn entirely from
code. No image files, no font files, no network: a hand-made 7×9 pixel font,
hand-rolled canvas helpers, and a hand-written PNG encoder (CRC32 + zlib
deflate). The output is deterministic: run it twice and the bytes are
identical.

## The seven stories

1. **BITCOIN BELOW $50,000** — Crashes on encryption-security fears, Wall
   Street Journal reports.
2. **BOLTON JAILED** — Ex-Trump adviser gets six months for classified
   material.
3. **US JET DOWN IN HORMUZ** — Pilot rescued by drone boat after crash in the
   Strait.
4. **FIVE DEAD AT SAROV** — Blast and fire at nuclear research centre kill
   five.
5. **HAITI FIGHTS BACK** — Forces retake power plant and Coast Guard HQ from
   gangs.
6. **KIM ENDS CHINA VISIT** — Xi pledges closer ties as Kim concludes state
   visit.
7. **GRENADES IN LEBANON** — Grenade attack injures soldiers amid Hezbollah
   protests.

In brief: India passes women's + delimitation bills; UN appeals $2.8bn for
Horn of Africa hunger; Germany summons Russian envoy; Gukesh draws Game 9,
Sindarov leads the World Chess final; King Charles unveils AI principles;
Papua toll rises to 62; Tesla FSD in China; India raises rate 50bp to 6%.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/entry.png` — a 1024×1024 RGBA PNG.
