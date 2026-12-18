"use client";

import { Box, Layers3, Pause, Play, RotateCcw, RotateCw, ScanLine } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export default function InfrastructureScene() {
  const canvas = useRef(null);
  const scene = useRef(null);
  const drag = useRef(null);
  const [ready, setReady] = useState(false);
  const [requested, requestModel] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [preview, setPreview] = useState(false);
  const spinLabel = spinning ? "Pause rotation" : "Start rotation";

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setSpinning(!preference.matches && !navigator.connection?.saveData);
    syncMotion();
    preference.addEventListener("change", syncMotion);
    return () => preference.removeEventListener("change", syncMotion);
  }, []);

  useEffect(() => {
    if (ready) scene.current?.spin(spinning);
  }, [ready, spinning]);

  useEffect(() => {
    const element = canvas.current;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const connection = navigator.connection;
    const compact = matchMedia("(max-width: 900px)");
    let active = true;
    let started = false;
    let visible = false;
    let idle;
    let timer;
    function unavailable() {
      if (!active) return;
      setFallback(true);
      setReady(false);
      setSpinning(false);
    }
    function onContextLost(event) {
      event.preventDefault();
      setReady(false);
    }
    function onContextRestored() {
      scene.current?.resize();
      setReady(true);
    }

    function start() {
      if (!active || started) return;
      // Keep the lightweight rotating rack on phones until the user asks for WebGL.
      const usePreview = !requested && compact.matches;
      setPreview(usePreview && visible && !document.hidden);
      if (!visible || document.hidden) return;
      if (!requested && (motion.matches || connection?.saveData || /^(slow-)?2g$/.test(connection?.effectiveType))) {
        setSpinning(false);
        return;
      }
      if (usePreview) return;
      started = true;
      // A CSS rack occupies the same space while the browser paints the hero.
      const quality = navigator.hardwareConcurrency <= 2 || navigator.deviceMemory <= 2 ? 0
        : matchMedia("(pointer: coarse), (max-width: 900px)").matches || navigator.hardwareConcurrency <= 4 ? 1 : 2;
      let context;
      try {
        context = element.getContext("webgl2", { alpha: true, antialias: quality > 0 });
      } catch {
        return unavailable();
      }
      if (!context) return unavailable();
      import("./infrastructure").then(({ mountInfrastructure }) => {
        if (!active) return;
        scene.current = mountInfrastructure(element, { context, quality, onContextLost, onContextRestored,
          onSlow: () => {
            scene.current?.dispose();
            scene.current = null;
            unavailable();
          },
        });
        setReady(Boolean(scene.current));
      }).catch(unavailable);
    }
    function schedule() {
      if (started) return;
      clearTimeout(timer);
      window.cancelIdleCallback?.(idle);
      if (requested) start();
      else if (window.requestIdleCallback) idle = window.requestIdleCallback(start, { timeout: 1200 });
      else timer = setTimeout(start, 0);
    }
    const observer = new IntersectionObserver(([entry]) => {
      // Avoid initializing a GPU context for a sliver below the mobile fold.
      visible = entry.isIntersecting && (requested || entry.intersectionRatio >= 0.35);
      schedule();
    }, { threshold: [0, 0.35] });
    observer.observe(element);
    document.addEventListener("visibilitychange", schedule);
    motion.addEventListener("change", schedule);
    compact.addEventListener("change", schedule);

    return () => {
      active = false;
      clearTimeout(timer);
      window.cancelIdleCallback?.(idle);
      observer.disconnect();
      motion.removeEventListener("change", schedule);
      compact.removeEventListener("change", schedule);
      document.removeEventListener("visibilitychange", schedule);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [requested]);

  useEffect(() => {
    if (ready) scene.current?.expand(expanded);
  }, [ready, expanded]);

  function startDrag(event) {
    if (!ready || !event.isPrimary || event.button !== 0) return;
    const pending = event.pointerType === "touch";
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, pending };
    if (!pending) scene.current.drag(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event) {
    if (drag.current?.id !== event.pointerId) return;
    const dx = event.clientX - drag.current.x;
    if (drag.current.pending) {
      const dy = event.clientY - drag.current.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        drag.current = null;
        return;
      }
      drag.current.pending = false;
      scene.current?.drag(true);
    }
    scene.current?.rotate(dx * 0.012);
    drag.current.x = event.clientX;
  }

  function endDrag(event) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    scene.current?.drag(false);
  }

  return (
    <figure className="infrastructure-scene" data-expanded={expanded} data-spinning={(ready || preview) && spinning}>
      <figcaption className="model-toolbar">
        <span><Box size={14} aria-hidden="true" /> Infrastructure model</span>
        <button className="model-mode" type="button" aria-pressed={expanded} onClick={() => setExpanded(!expanded)}>
          <Layers3 size={14} aria-hidden="true" /> Exploded view
        </button>
      </figcaption>
      <div className="scene-viewport" data-renderer={ready ? "webgl" : "css"}>
        {!ready && (
          <div className="fallback-rack" aria-hidden="true">
            <span /><span /><span /><span />
          </div>
        )}
        <canvas
          ref={canvas}
          aria-hidden="true"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onLostPointerCapture={endDrag}
        />
      </div>
      <div className="scene-caption" role="group" aria-label="Rotate the infrastructure model">
        {(ready || preview) && <button className="scene-control spin-control" type="button" aria-label={spinLabel} title={spinLabel} onClick={() => setSpinning(!spinning)}>
          {spinning ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        </button>}
        {ready ? <>
            <span className="px-2 text-xs text-muted">Drag to rotate</span>
            <button type="button" className="scene-control" aria-label="Rotate left" title="Rotate left" onClick={() => scene.current?.rotate(-Math.PI / 6)}><RotateCcw size={17} aria-hidden="true" /></button>
            <button type="button" className="scene-control" aria-label="Reset view" title="Reset view" onClick={() => { setExpanded(false); scene.current?.reset(); }}><ScanLine size={17} aria-hidden="true" /></button>
            <button type="button" className="scene-control" aria-label="Rotate right" title="Rotate right" onClick={() => scene.current?.rotate(Math.PI / 6)}><RotateCw size={17} aria-hidden="true" /></button>
        </> : fallback ? <span className="px-2 text-xs text-muted">Static view</span> :
          <button type="button" className="px-3 min-h-11 text-sm" disabled={requested} onClick={() => requestModel(true)}>
            {requested ? "Loading 3D…" : "Load 3D"}
          </button>}
      </div>
    </figure>
  );
}
