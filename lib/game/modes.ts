export type GameMode = "fronteiras" | "municipios"

export const GAME_MODE_LABELS: Record<GameMode, string> = {
  fronteiras: "Fronteiras",
  municipios: "Municípios",
}

export const GAME_MODE_DESCRIPTIONS: Record<GameMode, string> = {
  fronteiras: "Adivinhe os dois municípios pela linha da fronteira",
  municipios: "Adivinhe o município pela silhueta no mapa",
}
