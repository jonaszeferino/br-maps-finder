import { createReadStream } from "node:fs"
import { access } from "node:fs/promises"
import path from "node:path"
import { NextResponse } from "next/server"
import { getStateByUf } from "@/lib/brazil-states"
import { Readable } from "node:stream"

export const runtime = "nodejs"

type Params = { params: Promise<{ uf: string }> }

export async function GET(_request: Request, { params }: Params) {
  const { uf: raw } = await params
  const state = getStateByUf(raw ?? "")
  if (!state) {
    return NextResponse.json({ error: "Estado inválido" }, { status: 404 })
  }

  const filePath = path.join(
    process.cwd(),
    "public",
    "geo",
    `${state.uf.toLowerCase()}.json`,
  )

  try {
    await access(filePath)
  } catch {
    return NextResponse.json({ error: "Mapa não encontrado" }, { status: 404 })
  }

  // Serve o arquivo cru (sem reprocessar) — evita falha/timeout no RS detalhado.
  const stream = Readable.toWeb(createReadStream(filePath)) as ReadableStream
  return new NextResponse(stream, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  })
}
