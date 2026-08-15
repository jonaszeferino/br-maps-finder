export type HintLevel = 0 | 1 | 2 | 3 | 4 | 5

export type BorderMunicipality = {
  id: string
  name: string
  uf?: string
}

export type Border = {
  id: string
  a: BorderMunicipality
  b: BorderMunicipality
  sharedEdge: [number, number][]
}

export type BordersCatalog = {
  uf: string
  generatedAt: string
  borderCount: number
  borders: Border[]
}

export type RoundStatus = "playing" | "won" | "lost"

export type RoundState = {
  border: Border
  hintLevel: HintLevel
  status: RoundStatus
  score: number
  sessionScore: number
}
