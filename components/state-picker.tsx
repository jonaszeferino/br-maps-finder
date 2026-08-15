"use client"

import { useMemo, useState } from "react"
import { ChevronDown, MapPinned } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  BRAZIL_REGIONS,
  BRAZIL_STATES,
  getStateByUf,
  getStatesByRegion,
  type BrazilRegionId,
} from "@/lib/brazil-states"

type Props = {
  selectedUf: string
  onSelect: (uf: string) => void
}

export function StatePicker({ selectedUf, onSelect }: Props) {
  const [open, setOpen] = useState(false)
  const [regionId, setRegionId] = useState<BrazilRegionId>(() => {
    return getStateByUf(selectedUf)?.regionId ?? "sul"
  })

  const selected = getStateByUf(selectedUf)
  const states = useMemo(() => getStatesByRegion(regionId), [regionId])

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="inline-flex max-w-full items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-left text-sm shadow-sm transition-colors hover:bg-secondary/60"
      >
        <MapPinned className="h-4 w-4 shrink-0 text-primary" />
        <span className="min-w-0">
          <span className="block truncate font-medium text-foreground">
            {selected?.name ?? selectedUf}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {BRAZIL_REGIONS.find((r) => r.id === selected?.regionId)?.name} · {selectedUf}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "ml-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Fechar seletor"
            className="fixed inset-0 z-30 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="absolute left-0 top-full z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-border bg-popover shadow-lg">
            <div className="border-b border-border p-2">
              <div className="flex flex-wrap gap-1">
                {BRAZIL_REGIONS.map((region) => (
                  <button
                    key={region.id}
                    type="button"
                    onClick={() => setRegionId(region.id)}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                      regionId === region.id
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {region.name}
                  </button>
                ))}
              </div>
            </div>

            <ul className="max-h-64 overflow-y-auto p-1" role="listbox">
              {states.map((state) => {
                const active = state.uf === selectedUf
                return (
                  <li key={state.uf}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        onSelect(state.uf)
                        setOpen(false)
                      }}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors",
                        active ? "bg-primary/10 text-primary" : "hover:bg-secondary",
                      )}
                    >
                      <span className="font-medium">{state.name}</span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {state.uf}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>

            <div className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
              {BRAZIL_STATES.length} estados e DF · municípios carregados sob demanda
            </div>
          </div>
        </>
      )}
    </div>
  )
}
