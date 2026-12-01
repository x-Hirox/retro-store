/** Legal homebrew / HTML5 playables only — no commercial ROM dumps. */
export const ARCADE_GAME_SEED = [
  {
    slug: "super-boss-gaiden",
    title: "Super Boss Gaiden",
    platform: "SNES",
    description:
      "SNES homebrew ბოს-რაში — სწრაფი არკადა, ნეონური პიქსელი, იურიდიულად სუფთა ROM.",
    descriptionEn:
      "SNES homebrew boss-rush — fast arcade action and a fully legal ROM.",
    coverUrl: "/arcade/covers/super-boss-gaiden.jpg",
    playUrl:
      "/arcade/embed.html?core=snes&rom=%2Farcade%2Froms%2Fsuper-boss-gaiden.sfc&name=Super%20Boss%20Gaiden",
    author: "ChronoMoogle & Dieter von Laser",
    sourceUrl: "https://superbossgaiden.superfamicom.org/",
    license: "Homebrew",
    hint: "ისრები · Z/X",
    poster: "linear-gradient(165deg, #ff007f 0%, #1a0533 55%, #050508 100%)",
    enabled: true,
    order: 0,
  },
  {
    slug: "starburst",
    title: "STARBURST",
    platform: "HTML5",
    description:
      "თანამედროვე ნეონური bullet hell — ბოსები, აპგრეიდები, Phaser-ზე აწყობილი პიქსელ-არტი.",
    descriptionEn:
      "A modern neon bullet hell — bosses, upgrades and authored pixel art in Phaser.",
    coverUrl: "/arcade/covers/starburst.png",
    playUrl:
      "https://html-classic.itch.zone/html/20045735-2385635/index.html?v=1794672019",
    author: "Kiril Petrovski",
    sourceUrl: "https://kirilp.itch.io/starburst",
    license: "MIT · CC BY 4.0",
    hint: "WASD / ისრები · სროლა · თაჩი",
    poster: "linear-gradient(165deg, #7c3aed 0%, #0b1220 70%)",
    enabled: true,
    order: 1,
  },
] as const;
