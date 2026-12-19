// Exemplos da tela inicial. Cada arte traz grupos que combinam com ela.
// As artes não podem conter crase, por causa do String.raw.

export const USERS = ["maria", "joao", "bia", "pixel", "lucas", "nina", "caio", "tina", "rafa", "duda"];

export const ARTS: { label: string; groups: string[]; art: string }[] = [
  {
    label: "gato",
    groups: ["meus-gatos", "gato-do-dia", "miau"],
    art: String.raw`
  /\_____/\
 /  o   o  \
(  == ^ ==  )
 )         (
(           )
( (  ) (  ) )
 \_(__)(__)_/
`,
  },
  {
    label: "xícara de café",
    groups: ["cafe-da-manha", "pausa", "cafeteria"],
    art: String.raw`
     )  (  )
    (   )  (
  .___________.
  |           |__
  |           |  |
  |           |__|
  |           |
   \_________/
 '-------------'
`,
  },
  {
    label: "foguete",
    groups: ["foguetes", "espaco", "lancamentos"],
    art: String.raw`
      /\
     /  \
    |    |
    | () |
    |    |
   /|    |\
  / |    | \
 /__|____|__\
     )()(
    ( )( )
`,
  },
  {
    label: "fantasma",
    groups: ["fantasmas", "halloween", "sustos"],
    art: String.raw`
    .-------.
   /         \
  |   O   O   |
  |     o     |
  |           |
  |           |
  |  /\   /\  |
   \/  \_/  \/
`,
  },
  {
    label: "montanhas",
    groups: ["montanhas", "trilhas", "viagens"],
    art: String.raw`
  *        /\      *
      *   /**\
    /\   /    \   *
   /**\ /      \/\
  /    \        \ \
 /      \        \ \
/________\________\_\
`,
  },
  {
    label: "cacto",
    groups: ["plantas", "cactos", "meu-jardim"],
    art: String.raw`
       .-.
  .-.  | |
  | |  | |  .-.
  | '--' |  | |
   '---. '--' |
       | .---'
       | |
    ___|_|___
    \       /
     \_____/
`,
  },
  {
    label: "robô",
    groups: ["robos", "bots", "ficcao"],
    art: String.raw`
        o
   _____|_____
  |  _     _  |
 [| |o|   |o| |]
  |    ___    |
  |___|||||___|
     __| |__
    |  ===  |
    |_______|
`,
  },
  {
    label: "veleiro",
    groups: ["barcos", "alto-mar", "ferias"],
    art: String.raw`
        |\
        | \
       /|  \
      / |   \
     /  |    \
    /___|_____\
 ______|________
 \   o   o   o  /
~~\____________/~~~
`,
  },
];
