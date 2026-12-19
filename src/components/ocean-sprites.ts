// Todos os bichos são desenhados virados para a direita; a versão para a
// esquerda é espelhada. As artes não podem conter crase (String.raw).

export type Sprite = { lines: string[]; blink: string[]; width: number };
export type Species = { right: Sprite; left: Sprite };

const MIRROR: Record<string, string> = {
  "/": "\\", "\\": "/", "(": ")", ")": "(", "<": ">", ">": "<", "{": "}", "}": "{", "[": "]", "]": "[",
};

function species(art: string): Species {
  const raw = art.replace(/^\n|\n$/g, "").split("\n");
  const width = Math.max(...raw.map((line) => line.length));
  const lines = raw.map((line) => line.padEnd(width));
  const mirrored = lines.map((line) => [...line].reverse().map((char) => MIRROR[char] ?? char).join(""));
  // O olho é o único "o" ou "*" de cada arte.
  const sprite = (frame: string[]): Sprite => ({
    lines: frame,
    blink: frame.map((line) => line.replace(/[o*]/, "-")),
    width,
  });
  return { right: sprite(lines), left: sprite(mirrored) };
}

export const FISH = [
  "><>",
  "><(((o>",
  "><{{{*>",
  ">=(o>",
  String.raw`
   _____
|\/     \
| )  ))  o>
|/\_____/
`,
  String.raw`
    /|
\\_/ |__
 >_  )) o\
// \___v_/
`,
].map(species);

export const SHARK = species(String.raw`
                  /|
                 / |
|\              /  |
\ \      ______/   |________
 \ \__--'                   '--.__
  >  __           |||        o    '-.
 / /'  '--.__                  _____/
/ /          '---.   ____/vvvvv
|/                \  \
                   \  \
                    \__\
`);

// O ":" nas costas marca de onde sai o jato d'água.
export const WHALE = species(String.raw`
 ___   ___         ___________:_____
 \  \ /  /    _.--'                 '-.
  \  V  /__.-'                         '.
   \                                  o  \
    '.                                    |
      '-._                     __________/
          '--.__      __     /_/_/_/_/_/
                '-----\ \-----------'
                       \_\
`);
