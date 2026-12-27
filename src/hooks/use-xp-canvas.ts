import type { RefObject } from "react"
import { useCallback, useEffect, useRef, useState } from "react"
import { Draggable, gsap } from "../lib/gsap"
import type { ZoomLevel } from "../lib/types"

// Each level keeps scale × factor ≈ 1 so the scaled wrapper still fills the
// viewport while exposing `factor`× more of the canvas. Level 0 is a deep
// zoom-out for browsing large collections (~2.5× more reach than level 1).
const ZOOM_CONFIGS: Record<ZoomLevel, { scale: number; wFactor: number; hFactor: number }> = {
  2: { scale: 1.0, wFactor: 1, hFactor: 1 },
  1: { scale: 0.6, wFactor: 1.67, hFactor: 1.67 },
  0: { scale: 0.24, wFactor: 4.17, hFactor: 4.17 },
}

const PINCH_ZOOM_THRESHOLD = 12
const PINCH_ZOOM_COOLDOWN_MS = 550
const PINCH_ZOOM_RESET_MS = 180

const boundsFor = (ww: number, wh: number, cw: number, ch: number) => ({
  minX: -cw,
  maxX: ww,
  minY: -ch,
  maxY: wh,
})

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export function useXpCanvas(active: boolean, navigationLockedRef?: RefObject<boolean>) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const collectionRef = useRef<HTMLDivElement>(null)
  const draggableRef = useRef<Draggable[]>([])
  const [zoomLevel, setZoomLevel] = useState<ZoomLevel>(2)
  const zoomRef = useRef<ZoomLevel>(2)
  const [entranceComplete, setEntranceComplete] = useState(false)

  const positionRef = useRef({ x: 0, y: 0 })
  const targetRef = useRef({ x: 0, y: 0 })
  const rafRef = useRef<number>(0)
  const pinchZoomDeltaRef = useRef(0)
  const pinchZoomAtRef = useRef(-PINCH_ZOOM_COOLDOWN_MS)
  const pinchZoomResetRef = useRef<number | null>(null)
  const xSet = useRef<((v: number) => void) | null>(null)
  const ySet = useRef<((v: number) => void) | null>(null)

  const getBounds = useCallback(() => {
    const wrapper = wrapperRef.current
    const collection = collectionRef.current
    if (!wrapper || !collection) return { minX: 0, maxX: 0, minY: 0, maxY: 0 }
    return boundsFor(
      wrapper.offsetWidth,
      wrapper.offsetHeight,
      collection.scrollWidth,
      collection.scrollHeight,
    )
  }, [])

  const clamp = useCallback(
    (x: number, y: number) => {
      const b = getBounds()
      return {
        x: Math.max(b.minX, Math.min(b.maxX, x)),
        y: Math.max(b.minY, Math.min(b.maxY, y)),
      }
    },
    [getBounds],
  )

  const tick = useCallback(function step() {
    const dx = targetRef.current.x - positionRef.current.x
    const dy = targetRef.current.y - positionRef.current.y

    if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) return

    const next = {
      x: lerp(positionRef.current.x, targetRef.current.x, 0.085),
      y: lerp(positionRef.current.y, targetRef.current.y, 0.085),
    }
    positionRef.current = next
    xSet.current?.(next.x)
    ySet.current?.(next.y)
    rafRef.current = requestAnimationFrame(step)
  }, [])

  const initDraggable = useCallback(() => {
    const collection = collectionRef.current
    if (!collection) return
    draggableRef.current.forEach((d) => d.kill())

    const b = getBounds()
    draggableRef.current = Draggable.create(collection, {
      type: "x,y",
      inertia: true,
      throwResistance: 6000,
      edgeResistance: 0.9,
      bounds: { minX: b.minX, maxX: b.maxX, minY: b.minY, maxY: b.maxY },
      onPress() {
        this.update()
      },
      onDrag() {
        positionRef.current = { x: this.x, y: this.y }
        targetRef.current = { x: this.x, y: this.y }
      },
      onThrowUpdate() {
        positionRef.current = { x: this.x, y: this.y }
        targetRef.current = { x: this.x, y: this.y }
      },
    })
  }, [getBounds])

  const applyZoom = useCallback(
    (level: ZoomLevel, prevLevel: ZoomLevel) => {
      const wrapper = wrapperRef.current
      const collection = collectionRef.current
      if (!wrapper || !collection) return
      const cfg = ZOOM_CONFIGS[level]
      const prevCfg = ZOOM_CONFIGS[prevLevel]
      const viewport = wrapper.parentElement ?? wrapper
      const vw = viewport.clientWidth
      const vh = viewport.clientHeight

      // Shift the collection so the canvas point at the host center stays centered.
      // Derivation: the canvas center point in wrapper-local coords is
      //   P = wFactor * vw/2 - collection.x
      // For P to stay at host center after zoom, new collection.x must be:
      //   new_x = old_x + (newWFactor - oldWFactor) * vw/2
      const newXraw = positionRef.current.x + ((cfg.wFactor - prevCfg.wFactor) * vw) / 2
      const newYraw = positionRef.current.y + ((cfg.hFactor - prevCfg.hFactor) * vh) / 2

      const tb = boundsFor(
        cfg.wFactor * vw,
        cfg.hFactor * vh,
        collection.scrollWidth,
        collection.scrollHeight,
      )
      const newX = Math.max(tb.minX, Math.min(tb.maxX, newXraw))
      const newY = Math.max(tb.minY, Math.min(tb.maxY, newYraw))

      positionRef.current = { x: newX, y: newY }
      targetRef.current = { x: newX, y: newY }

      gsap.to(collection, { x: newX, y: newY, duration: 1.5, ease: "expo.inOut" })
      gsap.to(wrapper, {
        scale: cfg.scale,
        width: cfg.wFactor * vw,
        height: cfg.hFactor * vh,
        left: ((1 - cfg.wFactor) * vw) / 2,
        top: ((1 - cfg.hFactor) * vh) / 2,
        duration: 1.5,
        ease: "expo.inOut",
        onComplete: () => {
          initDraggable()
        },
      })
    },
    [initDraggable],
  )

  // Snap the collection to the centred position for the new cluster and reset to
  // the base zoom level. This is intentionally instant: the caller pairs it with
  // a Flip tween that glides the pieces from their old on-screen positions to
  // these new ones, so the centring is absorbed into a single smooth motion
  // rather than a separate camera pan.
  const recenter = useCallback(() => {
    const wrapper = wrapperRef.current
    const collection = collectionRef.current
    if (!wrapper || !collection) return

    if (zoomRef.current !== 2) {
      const cfg = ZOOM_CONFIGS[2]
      gsap.set(wrapper, {
        scale: cfg.scale,
        width: "100%",
        height: "100%",
        left: 0,
        top: 0,
      })
      zoomRef.current = 2
      setZoomLevel(2)
    }

    // Measure against the host size: at rest the wrapper fills its route panel.
    const viewport = wrapper.parentElement ?? wrapper
    const centerX = (viewport.clientWidth - collection.scrollWidth) / 2
    const centerY = (viewport.clientHeight - collection.scrollHeight) / 2
    positionRef.current = { x: centerX, y: centerY }
    targetRef.current = { x: centerX, y: centerY }
    cancelAnimationFrame(rafRef.current)
    gsap.killTweensOf(collection, "x,y")
    gsap.set(collection, { x: centerX, y: centerY })
    initDraggable()
  }, [initDraggable])

  const zoomIn = useCallback(() => {
    if (zoomRef.current >= 2) return
    const prev = zoomRef.current as ZoomLevel
    const next = (prev + 1) as ZoomLevel
    zoomRef.current = next
    setZoomLevel(next)
    applyZoom(next, prev)
  }, [applyZoom])

  const zoomOut = useCallback(() => {
    if (zoomRef.current <= 0) return
    const prev = zoomRef.current as ZoomLevel
    const next = (prev - 1) as ZoomLevel
    zoomRef.current = next
    setZoomLevel(next)
    applyZoom(next, prev)
  }, [applyZoom])

  const handlePinchZoom = useCallback(
    (deltaY: number) => {
      pinchZoomDeltaRef.current += deltaY

      if (pinchZoomResetRef.current !== null) {
        window.clearTimeout(pinchZoomResetRef.current)
      }
      pinchZoomResetRef.current = window.setTimeout(() => {
        pinchZoomDeltaRef.current = 0
        pinchZoomResetRef.current = null
      }, PINCH_ZOOM_RESET_MS)

      if (Math.abs(pinchZoomDeltaRef.current) < PINCH_ZOOM_THRESHOLD) return

      const zoomingOut = pinchZoomDeltaRef.current > 0
      if ((zoomingOut && zoomRef.current <= 0) || (!zoomingOut && zoomRef.current >= 2)) {
        pinchZoomDeltaRef.current = 0
        return
      }

      const now = performance.now()
      if (now - pinchZoomAtRef.current < PINCH_ZOOM_COOLDOWN_MS) return

      pinchZoomAtRef.current = now
      if (zoomingOut) {
        zoomOut()
      } else {
        zoomIn()
      }
      pinchZoomDeltaRef.current = 0
    },
    [zoomIn, zoomOut],
  )

  const onWheel = useCallback(
    (e: WheelEvent) => {
      if (!active || navigationLockedRef?.current) return
      e.preventDefault()

      if (e.ctrlKey) {
        handlePinchZoom(e.deltaY)
        return
      }

      const next = clamp(targetRef.current.x - e.deltaX * 0.7, targetRef.current.y - e.deltaY * 0.7)
      targetRef.current = next
      cancelAnimationFrame(rafRef.current)
      rafRef.current = requestAnimationFrame(tick)
    },
    [active, clamp, handlePinchZoom, navigationLockedRef, tick],
  )

  const onKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!active || navigationLockedRef?.current || (!e.metaKey && !e.ctrlKey) || e.altKey) return

      const zoomingIn = e.key === "+" || e.key === "="
      const zoomingOut = e.key === "-" || e.key === "_"
      if (!zoomingIn && !zoomingOut) return

      e.preventDefault()
      if (zoomingIn) {
        zoomIn()
      } else {
        zoomOut()
      }
    },
    [active, navigationLockedRef, zoomIn, zoomOut],
  )

  const runEntrance = useCallback(() => {
    const wrapper = wrapperRef.current
    const collection = collectionRef.current
    if (!wrapper || !collection) return

    const items = collection.querySelectorAll<HTMLElement>(".xp-item")

    // Allow items at the edges to be visible during the zoomed-out entrance -
    // the wrapper's layout box matches the route panel, so overflow:hidden would
    // clip them.
    gsap.set(wrapper, { scale: 0.92, transformOrigin: "center center", overflow: "visible" })
    // Each artwork pops in individually rather than the whole cluster fading as
    // one. Items are laid out center-outward (index 0 is the middle), so a plain
    // index stagger ripples the pop from the center out. `amount` caps the total
    // spread so large collections don't drag the entrance out.
    gsap.set(items, {
      opacity: 0,
      scale: 0.6,
      transformOrigin: "center center",
      clearProps: "filter",
    })

    gsap.to(wrapper, { scale: 1, duration: 1.6, ease: "expo.inOut" })

    gsap.to(items, {
      opacity: 1,
      scale: 1,
      duration: 0.6,
      ease: "back.out(1.7)",
      stagger: { amount: 0.9 },
      onComplete: () => {
        gsap.set(wrapper, { overflow: "hidden" })
        gsap.set(items, { clearProps: "filter,transform,opacity" })
        initDraggable()
        zoomRef.current = 2
        setZoomLevel(2)
        setEntranceComplete(true)
      },
    })
  }, [initDraggable])

  useEffect(() => {
    if (!active) return
    const wrapper = wrapperRef.current
    const collection = collectionRef.current
    if (!wrapper || !collection) return

    xSet.current = gsap.quickSetter(collection, "x", "px") as (v: number) => void
    ySet.current = gsap.quickSetter(collection, "y", "px") as (v: number) => void

    // Center the canvas so the middle of the collection is at the viewport center
    const centerX = (wrapper.offsetWidth - collection.scrollWidth) / 2
    const centerY = (wrapper.offsetHeight - collection.scrollHeight) / 2
    positionRef.current = { x: centerX, y: centerY }
    targetRef.current = { x: centerX, y: centerY }
    gsap.set(collection, { x: centerX, y: centerY })

    window.addEventListener("wheel", onWheel, { passive: false, capture: true })
    window.addEventListener("keydown", onKeyDown, { capture: true })
    return () => {
      window.removeEventListener("wheel", onWheel, { capture: true })
      window.removeEventListener("keydown", onKeyDown, { capture: true })
      draggableRef.current.forEach((d) => d.kill())
      cancelAnimationFrame(rafRef.current)
      if (pinchZoomResetRef.current !== null) {
        window.clearTimeout(pinchZoomResetRef.current)
      }
    }
  }, [active, onKeyDown, onWheel])

  return {
    wrapperRef,
    collectionRef,
    zoomLevel,
    zoomIn,
    zoomOut,
    runEntrance,
    entranceComplete,
    recenter,
  }
}
