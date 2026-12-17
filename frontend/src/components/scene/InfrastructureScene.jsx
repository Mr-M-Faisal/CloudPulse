"use client";

import { Box, Layers3, Pause, Play, RotateCcw, RotateCw, ScanLine } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export default function InfrastructureScene() {
  const canvas = useRef(null);
  const scene = useRef(null);
  const drag = useRef(null);
  const [ready, setReady] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const spinLabel = spinning ? "Pause rotation" : "Start rotation";

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setSpinning(!preference.matches);
    syncMotion();
    preference.addEventListener("change", syncMotion);
    return () => preference.removeEventListener("change", syncMotion);
  }, []);

  useEffect(() => {
    if (ready) scene.current?.spin(spinning);
  }, [ready, spinning]);

  useEffect(() => {
    let active = true;
    function onContextLost(event) {
      event.preventDefault();
      setReady(false);
    }
    function onContextRestored() {
      scene.current?.resize();
      setReady(true);
    }

    import("./infrastructure").then(({ mountInfrastructure }) => {
      if (!active) return;
      scene.current = mountInfrastructure(canvas.current, { onContextLost, onContextRestored });
      setReady(Boolean(scene.current));
    }).catch(() => {
      if (active) setReady(false);
    });

    return () => {
      active = false;
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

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
    <figure className="infrastructure-scene" data-expanded={expanded} data-spinning={spinning}>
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
        <button className="scene-control spin-control" type="button" aria-label={spinLabel} title={spinLabel} onClick={() => setSpinning(!spinning)}>
          {spinning ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        </button>
        {ready ? <>
            <span className="px-2 text-xs text-muted">Drag to rotate</span>
            <button type="button" className="scene-control" aria-label="Rotate left" title="Rotate left" onClick={() => scene.current?.rotate(-Math.PI / 6)}><RotateCcw size={17} aria-hidden="true" /></button>
            <button type="button" className="scene-control" aria-label="Reset view" title="Reset view" onClick={() => { setExpanded(false); scene.current?.reset(); }}><ScanLine size={17} aria-hidden="true" /></button>
            <button type="button" className="scene-control" aria-label="Rotate right" title="Rotate right" onClick={() => scene.current?.rotate(Math.PI / 6)}><RotateCw size={17} aria-hidden="true" /></button>
        </> : <span className="px-2 text-xs text-muted">Auto-rotate</span>}
      </div>
    </figure>
  );
}
