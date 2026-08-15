"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { geoMercator, geoPath } from "d3-geo"
import type { FeatureCollection, Geometry } from "geojson"
import { Minus, Plus, RotateCcw } from "lucide-react"
import { cn } from "@/lib/utils"

export type MuniFeature = {
  id: string
  name: string
}

const WIDTH = 820
const HEIGHT = 760
const MIN_ZOOM = 1
const MAX_ZOOM = 6
const ZOOM_STEP = 1.25
const DRAG_THRESHOLD_PX = 5

type Props = {
  geo: FeatureCollection<Geometry, { id: string; name: string }>
  visitedIds: Set<string>
  selectedId: string | null
  onSelect: (feature: MuniFeature) => void
}

type View = {
  zoom: number
  panX: number
  panY: number
}

const INITIAL_VIEW: View = { zoom: 1, panX: 0, panY: 0 }

function clampZoom(z: number) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z))
}

export function RSMap({ geo, visitedIds, selectedId, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 640, height: 560 })
  const [hovered, setHovered] = useState<{ id: string; name: string } | null>(null)
  const [pointer, setPointer] = useState({ x: 0, y: 0 })
  const [view, setView] = useState<View>(INITIAL_VIEW)
  const viewRef = useRef(view)
  viewRef.current = view

  const dragRef = useRef<{
    pointerId: number
    startClientX: number
    startClientY: number
    originPanX: number
    originPanY: number
    dragging: boolean
    captured: boolean
  } | null>(null)

  useEffect(() => {
    setView(INITIAL_VIEW)
    dragRef.current = null
  }, [geo])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const update = () => {
      const rect = el.getBoundingClientRect()
      const width = Math.max(320, Math.floor(rect.width))
      const height = Math.max(280, Math.floor(rect.height))
      setSize({ width, height })
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    window.addEventListener("resize", update)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", update)
    }
  }, [])

  // Wheel com { passive: false } para poder preventDefault sem quebrar o scroll da página só sobre o mapa
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const factor = e.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP
      const pt = clientToViewBox(e.clientX, e.clientY)
      zoomAt(viewRef.current.zoom * factor, pt.x, pt.y)
    }

    el.addEventListener("wheel", onWheel, { passive: false })
    return () => el.removeEventListener("wheel", onWheel)
  }, [size.width, size.height])

  const { features } = useMemo(() => {
    if (!geo?.features?.length) {
      return { features: [] as Array<{ id: string; name: string; d: string }> }
    }

    const projection = geoMercator().fitExtent(
      [
        [12, 12],
        [WIDTH - 12, HEIGHT - 12],
      ],
      geo,
    )
    const pathGen = geoPath(projection)

    const feats = geo.features
      .map((f) => {
        const id = String(f.properties?.id ?? "")
        const name = String(f.properties?.name ?? id)
        if (!id) return null
        const d = pathGen(f)
        if (!d) return null
        return { id, name, d }
      })
      .filter((f): f is { id: string; name: string; d: string } => Boolean(f))

    return { features: feats }
  }, [geo])

  const updatePointer = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    setPointer({ x: clientX - rect.left, y: clientY - rect.top })
  }

  const clientToViewBox = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect || size.width === 0 || size.height === 0) {
      return { x: WIDTH / 2, y: HEIGHT / 2 }
    }
    const scale = Math.min(size.width / WIDTH, size.height / HEIGHT)
    const offsetX = (size.width - WIDTH * scale) / 2
    const offsetY = (size.height - HEIGHT * scale) / 2
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    }
  }

  const zoomAt = (nextZoom: number, anchorX: number, anchorY: number) => {
    setView((prev) => {
      const z = clampZoom(nextZoom)
      if (z === prev.zoom) return prev
      const worldX = (anchorX - prev.panX) / prev.zoom
      const worldY = (anchorY - prev.panY) / prev.zoom
      return {
        zoom: z,
        panX: anchorX - worldX * z,
        panY: anchorY - worldY * z,
      }
    })
  }

  const zoomBy = (factor: number) => {
    zoomAt(view.zoom * factor, WIDTH / 2, HEIGHT / 2)
  }

  const endDrag = (el?: Element | null, pointerId?: number) => {
    const drag = dragRef.current
    if (!drag) return
    if (drag.captured && el && pointerId != null) {
      try {
        ;(el as HTMLElement).releasePointerCapture(pointerId)
      } catch {
        // ignore
      }
    }
    dragRef.current = null
  }

  const onSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return
    // Só inicia possível pan se já estiver com zoom; captura só após limiar de movimento
    if (view.zoom <= 1) return
    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originPanX: view.panX,
      originPanY: view.panY,
      dragging: false,
      captured: false,
    }
  }

  const onSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    updatePointer(e.clientX, e.clientY)
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return

    const dist = Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY)
    if (!drag.dragging && dist < DRAG_THRESHOLD_PX) return

    if (!drag.dragging) {
      drag.dragging = true
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.captured = true
    }

    const scale = Math.min(size.width / WIDTH, size.height / HEIGHT) || 1
    const dx = (e.clientX - drag.startClientX) / scale
    const dy = (e.clientY - drag.startClientY) / scale
    setView((prev) => ({
      ...prev,
      panX: drag.originPanX + dx,
      panY: drag.originPanY + dy,
    }))
  }

  const onSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current
    const wasDragging = Boolean(drag?.dragging)
    endDrag(e.currentTarget, e.pointerId)
    // Se arrastou, evita que o click no path selecione município sem querer
    if (wasDragging) e.preventDefault()
  }

  const onPathClick = (f: { id: string; name: string }, e: React.MouseEvent) => {
    // Ignora click residual após pan
    if (dragRef.current?.dragging) {
      e.preventDefault()
      e.stopPropagation()
      return
    }
    onSelect({ id: f.id, name: f.name })
  }

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        width={size.width}
        height={size.height}
        preserveAspectRatio="xMidYMid meet"
        className={cn(
          "block touch-none",
          view.zoom > 1 ? "cursor-grab active:cursor-grabbing" : "",
        )}
        role="img"
        aria-label="Mapa dos municípios do estado selecionado"
        onMouseLeave={() => setHovered(null)}
        onPointerDown={onSvgPointerDown}
        onPointerMove={onSvgPointerMove}
        onPointerUp={onSvgPointerUp}
        onPointerCancel={onSvgPointerUp}
      >
        <g transform={`translate(${view.panX} ${view.panY}) scale(${view.zoom})`}>
          {features.map((f) => {
            const isVisited = visitedIds.has(f.id)
            const isSelected = selectedId === f.id
            const isHovered = hovered?.id === f.id

            let fill = "#d7dee7"
            let stroke = "#8b9aab"
            if (isVisited) {
              fill = "#2f9e9a"
              stroke = "#1f6f6c"
            }
            if (isHovered && !isSelected) {
              fill = isVisited ? "#278f8b" : "#b9cfe0"
            }
            if (isSelected) {
              fill = "#e8a04a"
              stroke = "#5c4030"
            }

            return (
              <path
                key={f.id}
                d={f.d}
                fill={fill}
                stroke={stroke}
                strokeWidth={(isSelected ? 1.4 : 0.7) / view.zoom}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                style={{ pointerEvents: "all" }}
                onMouseEnter={() => setHovered({ id: f.id, name: f.name })}
                onClick={(e) => onPathClick(f, e)}
                className="cursor-pointer outline-none"
                tabIndex={-1}
              />
            )
          })}
        </g>
      </svg>

      <div className="absolute right-3 top-3 z-20 flex flex-col overflow-hidden rounded-lg border border-border bg-card/95 shadow-sm backdrop-blur">
        <button
          type="button"
          aria-label="Ampliar mapa"
          disabled={view.zoom >= MAX_ZOOM}
          onClick={() => zoomBy(ZOOM_STEP)}
          className="flex h-9 w-9 items-center justify-center text-foreground transition-colors hover:bg-secondary disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
        </button>
        <div className="h-px bg-border" />
        <button
          type="button"
          aria-label="Reduzir mapa"
          disabled={view.zoom <= MIN_ZOOM}
          onClick={() => zoomBy(1 / ZOOM_STEP)}
          className="flex h-9 w-9 items-center justify-center text-foreground transition-colors hover:bg-secondary disabled:opacity-40"
        >
          <Minus className="h-4 w-4" />
        </button>
        <div className="h-px bg-border" />
        <button
          type="button"
          aria-label="Resetar zoom"
          disabled={view.zoom === 1 && view.panX === 0 && view.panY === 0}
          onClick={() => {
            setView(INITIAL_VIEW)
            dragRef.current = null
          }}
          className="flex h-9 w-9 items-center justify-center text-foreground transition-colors hover:bg-secondary disabled:opacity-40"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {hovered && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border border-border bg-popover px-2.5 py-1 text-xs font-medium text-popover-foreground shadow-md"
          style={{ left: pointer.x, top: pointer.y - 8 }}
        >
          <span className="flex items-center gap-1.5">
            <span
              className={cn(
                "inline-block h-1.5 w-1.5 rounded-full",
                visitedIds.has(hovered.id) ? "bg-primary" : "bg-muted-foreground/40",
              )}
              aria-hidden
            />
            {hovered.name}
          </span>
        </div>
      )}
    </div>
  )
}
