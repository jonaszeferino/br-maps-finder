"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { geoMercator, geoPath } from "d3-geo"
import type { Feature, FeatureCollection, Geometry, LineString } from "geojson"
import { Minus, Plus, RotateCcw } from "lucide-react"
import { cn } from "@/lib/utils"
import type { Border, HintLevel } from "@/lib/game/types"

const WIDTH = 820
const HEIGHT = 760
const MIN_ZOOM = 1
const MAX_ZOOM = 8
const ZOOM_STEP = 1.25
const DRAG_THRESHOLD_PX = 5

type Geo = FeatureCollection<Geometry, { id: string; name: string }>

type View = {
  zoom: number
  panX: number
  panY: number
}

const INITIAL_VIEW: View = { zoom: 1, panX: 0, panY: 0 }

function clampZoom(z: number) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z))
}

type Props = {
  geo: Geo
  border: Border
  hintLevel: HintLevel
  revealed: boolean
}

export function BorderMap({ geo, border, hintLevel, revealed }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 640, height: 560 })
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

  const showMuniFill = hintLevel >= 1 || revealed
  const showStateSilhouette = hintLevel >= 3 || revealed
  const showEdge = true
  const targetStateCodes = useMemo(
    () => new Set([border.a.id.slice(0, 2), border.b.id.slice(0, 2)]),
    [border.a.id, border.b.id],
  )
  const stateGeo = useMemo<FeatureCollection<Geometry, { id: string; name: string }>>(
    () => ({
      type: "FeatureCollection",
      features: geo.features.filter((f) =>
        targetStateCodes.has(String(f.properties?.id ?? "").slice(0, 2)),
      ),
    }),
    [geo, targetStateCodes],
  )

  const fitTarget = useMemo((): Feature | FeatureCollection => {
    const a = geo.features.find((f) => String(f.properties?.id) === border.a.id)
    const b = geo.features.find((f) => String(f.properties?.id) === border.b.id)

    if (showStateSilhouette) return stateGeo

    if (showMuniFill && a && b) {
      return {
        type: "FeatureCollection",
        features: [a, b],
      }
    }

    if (border.sharedEdge.length >= 2) {
      const line: Feature<LineString> = {
        type: "Feature",
        properties: {},
        geometry: {
          type: "LineString",
          coordinates: border.sharedEdge,
        },
      }
      return line
    }

    if (a && b) {
      return {
        type: "FeatureCollection",
        features: [a, b],
      }
    }

    return stateGeo
  }, [geo, border, showStateSilhouette, showMuniFill, stateGeo])

  const { statePaths, muniA, muniB, edgePath } = useMemo(() => {
    const projection = geoMercator().fitExtent(
      [
        [28, 28],
        [WIDTH - 28, HEIGHT - 28],
      ],
      fitTarget,
    )
    const pathGen = geoPath(projection)

    const statePaths = stateGeo.features
      .map((f) => {
        const id = String(f.properties?.id ?? "")
        const d = pathGen(f)
        if (!id || !d) return null
        return { id, d }
      })
      .filter((f): f is { id: string; d: string } => Boolean(f))

    const featA = geo.features.find((f) => String(f.properties?.id) === border.a.id)
    const featB = geo.features.find((f) => String(f.properties?.id) === border.b.id)

    const muniA = featA ? pathGen(featA) : null
    const muniB = featB ? pathGen(featB) : null

    let edgePath: string | null = null
    if (border.sharedEdge.length >= 2) {
      const line: Feature<LineString> = {
        type: "Feature",
        properties: {},
        geometry: {
          type: "LineString",
          coordinates: border.sharedEdge,
        },
      }
      edgePath = pathGen(line)
    }

    return { statePaths, muniA, muniB, edgePath }
  }, [geo, stateGeo, border, fitTarget])

  useEffect(() => {
    setView(INITIAL_VIEW)
    dragRef.current = null
  }, [border.id, hintLevel, showStateSilhouette])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const update = () => {
      const rect = el.getBoundingClientRect()
      setSize({
        width: Math.max(320, Math.floor(rect.width)),
        height: Math.max(280, Math.floor(rect.height)),
      })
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
    endDrag(e.currentTarget, e.pointerId)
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
        aria-label="Mapa da fronteira secreta"
        onPointerDown={onSvgPointerDown}
        onPointerMove={onSvgPointerMove}
        onPointerUp={onSvgPointerUp}
        onPointerCancel={onSvgPointerUp}
      >
        <g transform={`translate(${view.panX} ${view.panY}) scale(${view.zoom})`}>
          {showStateSilhouette &&
            statePaths.map((f) => (
              <path
                key={f.id}
                d={f.d}
                fill="var(--map-state-fill)"
                stroke="var(--map-state-stroke)"
                strokeWidth={0.4 / view.zoom}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}

          {showMuniFill && muniA && (
            <path
              d={muniA}
              fill="var(--map-muni-a)"
              stroke="var(--map-muni-a-stroke)"
              strokeWidth={1.2 / view.zoom}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          )}

          {showMuniFill && muniB && (
            <path
              d={muniB}
              fill="var(--map-muni-b)"
              stroke="var(--map-muni-b-stroke)"
              strokeWidth={1.2 / view.zoom}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          )}

          {showEdge && edgePath && (
            <path
              d={edgePath}
              fill="none"
              stroke="var(--map-edge)"
              strokeWidth={(showMuniFill ? 2.2 : 3.2) / view.zoom}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          )}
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
    </div>
  )
}
