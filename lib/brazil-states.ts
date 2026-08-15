/** Metadados de regiões e estados brasileiros (códigos IBGE). */

export type BrazilRegionId =
  | "norte"
  | "nordeste"
  | "centro-oeste"
  | "sudeste"
  | "sul"

export type BrazilState = {
  uf: string
  name: string
  ibgeCode: string
  regionId: BrazilRegionId
  /** Preenchido após gerar os GeoJSONs; fallback seguro. */
  municipalityCount: number
}

export type BrazilRegion = {
  id: BrazilRegionId
  name: string
}

export const BRAZIL_REGIONS: BrazilRegion[] = [
  { id: "norte", name: "Norte" },
  { id: "nordeste", name: "Nordeste" },
  { id: "centro-oeste", name: "Centro-Oeste" },
  { id: "sudeste", name: "Sudeste" },
  { id: "sul", name: "Sul" },
]

export const BRAZIL_STATES: BrazilState[] = [
  { uf: "AC", name: "Acre", ibgeCode: "12", regionId: "norte", municipalityCount: 22 },
  { uf: "AP", name: "Amapá", ibgeCode: "16", regionId: "norte", municipalityCount: 16 },
  { uf: "AM", name: "Amazonas", ibgeCode: "13", regionId: "norte", municipalityCount: 62 },
  { uf: "PA", name: "Pará", ibgeCode: "15", regionId: "norte", municipalityCount: 144 },
  { uf: "RO", name: "Rondônia", ibgeCode: "11", regionId: "norte", municipalityCount: 52 },
  { uf: "RR", name: "Roraima", ibgeCode: "14", regionId: "norte", municipalityCount: 15 },
  { uf: "TO", name: "Tocantins", ibgeCode: "17", regionId: "norte", municipalityCount: 139 },
  { uf: "AL", name: "Alagoas", ibgeCode: "27", regionId: "nordeste", municipalityCount: 102 },
  { uf: "BA", name: "Bahia", ibgeCode: "29", regionId: "nordeste", municipalityCount: 417 },
  { uf: "CE", name: "Ceará", ibgeCode: "23", regionId: "nordeste", municipalityCount: 184 },
  { uf: "MA", name: "Maranhão", ibgeCode: "21", regionId: "nordeste", municipalityCount: 217 },
  { uf: "PB", name: "Paraíba", ibgeCode: "25", regionId: "nordeste", municipalityCount: 223 },
  { uf: "PE", name: "Pernambuco", ibgeCode: "26", regionId: "nordeste", municipalityCount: 185 },
  { uf: "PI", name: "Piauí", ibgeCode: "22", regionId: "nordeste", municipalityCount: 224 },
  { uf: "RN", name: "Rio Grande do Norte", ibgeCode: "24", regionId: "nordeste", municipalityCount: 167 },
  { uf: "SE", name: "Sergipe", ibgeCode: "28", regionId: "nordeste", municipalityCount: 75 },
  { uf: "DF", name: "Distrito Federal", ibgeCode: "53", regionId: "centro-oeste", municipalityCount: 1 },
  { uf: "GO", name: "Goiás", ibgeCode: "52", regionId: "centro-oeste", municipalityCount: 246 },
  { uf: "MT", name: "Mato Grosso", ibgeCode: "51", regionId: "centro-oeste", municipalityCount: 141 },
  { uf: "MS", name: "Mato Grosso do Sul", ibgeCode: "50", regionId: "centro-oeste", municipalityCount: 79 },
  { uf: "ES", name: "Espírito Santo", ibgeCode: "32", regionId: "sudeste", municipalityCount: 78 },
  { uf: "MG", name: "Minas Gerais", ibgeCode: "31", regionId: "sudeste", municipalityCount: 853 },
  { uf: "RJ", name: "Rio de Janeiro", ibgeCode: "33", regionId: "sudeste", municipalityCount: 92 },
  { uf: "SP", name: "São Paulo", ibgeCode: "35", regionId: "sudeste", municipalityCount: 645 },
  { uf: "PR", name: "Paraná", ibgeCode: "41", regionId: "sul", municipalityCount: 399 },
  { uf: "RS", name: "Rio Grande do Sul", ibgeCode: "43", regionId: "sul", municipalityCount: 496 },
  { uf: "SC", name: "Santa Catarina", ibgeCode: "42", regionId: "sul", municipalityCount: 295 },
]

export const DEFAULT_STATE_UF = "RS"

export function getStateByUf(uf: string): BrazilState | undefined {
  return BRAZIL_STATES.find((s) => s.uf === uf.toUpperCase())
}

export function getStateByMuniId(muniId: string): BrazilState | undefined {
  return BRAZIL_STATES.find((s) => muniId.startsWith(s.ibgeCode))
}

export function getRegionName(regionId: BrazilRegionId): string {
  return BRAZIL_REGIONS.find((r) => r.id === regionId)?.name ?? regionId
}

export function getStatesByRegion(regionId: BrazilRegionId): BrazilState[] {
  return BRAZIL_STATES.filter((s) => s.regionId === regionId).sort((a, b) =>
    a.name.localeCompare(b.name, "pt-BR"),
  )
}

export function stateGeoPath(uf: string): string {
  return `/api/geo/${uf.toLowerCase()}`
}

export function stateGeoStaticPath(uf: string): string {
  return `/geo/${uf.toLowerCase()}.json`
}

export function muniBelongsToState(muniId: string, ibgeCode: string): boolean {
  return muniId.startsWith(ibgeCode)
}
