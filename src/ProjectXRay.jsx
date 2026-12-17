import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowSquareOut, GithubLogo, Scan, Stack } from "@phosphor-icons/react";
import { useReducedMotion } from "./useMotionPreference.js";
import { PROJECT_XRAY } from "./project-xray-data.js";
import "./project-xray.css";
import { FailureTrace } from "./FailureTrace.jsx";
import { ProjectPortal, readProjectStagePosition } from "./ProjectPortal.jsx";
import { XRayCircuit } from "./XRayCircuit.jsx";

const STAGES = [
  { name: "Surface", depth: 0 },
  { name: "Structure", depth: 55 },
  { name: "Decisions", depth: 100 },
];

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function InspectionInstrument({ project, previousProject, cinematicEntry = false, onProofChange }) {
  const reducedMotion = useReducedMotion();
  const [depth, setDepth] = useState(0);
  const [layerIndex, setLayerIndex] = useState(1);
  const [manual, setManual] = useState(false);
  const [traceControlVersion, setTraceControlVersion] = useState(0);
  const [circuitVersion, setCircuitVersion] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);
  const visualRef = useRef(null);
  const hasInteracted = useRef(false);
  const sliderId = useId();
  const notes = PROJECT_XRAY[project.id];
  const layer = notes.layers[layerIndex];
  const inspecting = depth >= 25;
  const sourceDepth = depth >= 78;
  const currentStage = depth < 25 ? 0 : depth < 78 ? 1 : 2;
  useEffect(() => { onProofChange?.({ projectId: project.id, layerIndex }); }, [project.id, layerIndex, onProofChange]);

  // A short first peel follows ordinary page scroll. There is no pinned scene,
  // scroll interception or timeline after the visitor touches a control.
  useEffect(() => {
    // Selecting another project already expresses visitor control. Its handoff
    // lands on an intact surface rather than competing with an automatic peel.
    if (cinematicEntry || previousProject || reducedMotion || manual || !window.matchMedia("(min-width: 900px)").matches) return;
    const visual = visualRef.current;
    let frame = 0;
    let visible = false;
    let highestDepth = 0;
    const update = () => {
      frame = 0;
      if (!visible || hasInteracted.current || document.hidden) return;
      const top = visual.getBoundingClientRect().top;
      const next = Math.round(clamp((window.innerHeight * 0.54 - top) / (window.innerHeight * 0.55), 0, 1) * 34);
      if (next > highestDepth) {
        highestDepth = next;
        setDepth(next);
      }
    };
    const request = () => { if (visible && !frame) frame = window.requestAnimationFrame(update); };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) request();
    });
    observer.observe(visual);
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request, { passive: true });
    document.addEventListener("visibilitychange", request);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      document.removeEventListener("visibilitychange", request);
      window.cancelAnimationFrame(frame);
    };
  }, [cinematicEntry, manual, previousProject, reducedMotion]);

  const takeControl = () => {
    hasInteracted.current = true;
    setManual(true);
    setTraceControlVersion(value => value + 1);
  };
  const changeDepth = (value) => {
    takeControl();
    setDepth(value);
  };
  const selectLayer = (index) => {
    takeControl();
    setLayerIndex(index);
    setDepth(100);
    setCircuitVersion(value => value + 1);
  };
  const inspectTrace = useCallback((index, step) => {
    hasInteracted.current = true;
    setManual(true);
    setLayerIndex(index);
    setDepth(STAGES[step].depth);
    setCircuitVersion(value => value + 1);
  }, []);

  return (
    <div className="xray-instrument" data-depth={Math.round(depth)} data-stage={STAGES[currentStage].name.toLowerCase()} data-project={project.id}>
      <div className="xray-instrument-bar">
        <div className="xray-build-name"><span className="xray-signal-dot" aria-hidden="true" /><strong>{project.name}</strong><span>{project.status}</span></div>
        <div className="xray-stages" role="group" aria-label="Inspection stage">
          {STAGES.map((stage, index) => (
            <button key={stage.name} type="button" aria-pressed={currentStage === index} className={currentStage === index ? "is-active" : ""} onClick={() => changeDepth(stage.depth)}>
              <span aria-hidden="true">0{index + 1}</span>{stage.name}
            </button>
          ))}
        </div>
      </div>

      <div className="xray-main">
        <div className="xray-visual" ref={visualRef} style={{ "--xray-depth": depth / 100 }} data-reduced-motion={Boolean(reducedMotion)}>
          <div className="xray-scene-label"><span>{project.feed}</span><span aria-hidden="true">FIG. {project.index} / EXPLODED VIEW</span></div>
          <div className="xray-lens" aria-label={`${project.name} interface and architectural layers`}>
            <div className="xray-registration" aria-hidden="true"><i /><i /><i /><i /></div>
            <div className="xray-depth-axis" aria-hidden="true"><span>SURFACE</span><i /><span>DECISIONS</span></div>

            <div className="xray-object">
              {notes.layers.map((item, index) => (
                <div className={`xray-plane ${layerIndex === index ? "is-selected" : ""}`} key={item.label} style={{ "--layer-index": index }} aria-hidden="true">
                  <XRayCircuit projectId={project.id} layerIndex={index} active={inspecting && layerIndex === index} reducedMotion={reducedMotion} replayToken={circuitVersion} showGuards={sourceDepth} />
                  <div className="xray-plane-label"><span>0{index + 1}</span><strong>{item.label}</strong><small>{item.contract}</small></div>
                  <span className="xray-plane-terminal" />
                </div>
              ))}
              <figure className="xray-surface">
                {imageFailed ? (
                  <div className="xray-image-fallback"><strong>{project.name}</strong><span>Preview unavailable. The architecture and source links remain available.</span></div>
                ) : (
                  <img src={project.image} alt={project.imageAlt} loading="lazy" decoding="async" onError={() => setImageFailed(true)} />
                )}
                <figcaption><span>{project.live ? "CAPTURED INTERFACE" : "AUTHORED SYSTEM BLUEPRINT"}</span><span>{project.name}</span></figcaption>
                <div className="xray-cut-line" aria-hidden="true"><span>CUT THROUGH THE SURFACE</span></div>
              </figure>
            </div>
            <ProjectPortal previousProject={previousProject} project={project} reducedMotion={reducedMotion} />
          </div>
          <div className="xray-lens-caption" aria-hidden="true">
            <span>{inspecting ? "THE PART THE SCREEN DOESN’T SHOW" : "THE PRODUCT IS ONLY THE SURFACE"}</span>
            <strong>{inspecting ? "Every layer has a reason." : "There’s more underneath."}</strong>
          </div>

          <div className="xray-depth-control">
            <label htmlFor={sliderId}><Scan size={18} aria-hidden="true" /><span>Inspection depth</span><output htmlFor={sliderId}>{String(Math.round(depth)).padStart(3, "0")}</output></label>
            <input id={sliderId} type="range" min="0" max="100" step="1" value={depth} aria-label="Inspection depth" aria-valuetext={`${Math.round(depth)} percent — ${STAGES[currentStage].name}`} onPointerDown={takeControl} onKeyDown={takeControl} onChange={(event) => changeDepth(Number(event.target.value))} style={{ "--range-fill": `${depth}%` }} />
            <div className="xray-depth-ends"><span>SEE THE PRODUCT</span><span>UNDERSTAND THE CHOICES <ArrowRight size={12} /></span></div>
          </div>

          <div className="xray-layer-selector" role="group" aria-label="Inspect an architecture layer">
            {notes.layers.map((item, index) => (
              <button type="button" key={item.label} aria-pressed={inspecting && layerIndex === index} aria-controls={`xray-decision-${project.id}`} className={inspecting && layerIndex === index ? "is-active" : ""} onClick={() => selectLayer(index)}>
                <span>0{index + 1}</span><strong>{item.label}</strong><ArrowRight size={14} aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>

        <aside className="xray-readout" id={`xray-decision-${project.id}`}>
          <div className="xray-readout-heading"><span>{inspecting ? "ARCHITECT’S NOTES" : "INSIDE THE BUILD"}</span><Stack size={18} aria-hidden="true" /></div>
          {!inspecting ? (
            <div className="xray-surface-notes">
              <h3>{project.headline}</h3>
              <p>{notes.surface}</p>
              <div className="xray-central-question"><span>THE ENGINEERING QUESTION</span><strong>{notes.boundary}</strong></div>
              <button className="xray-inspect-trigger" type="button" onClick={() => changeDepth(100)}>Open the engineering X-ray <ArrowRight size={20} /></button>
            </div>
          ) : (
            <div className="xray-decision-notes" key={layer.label}>
              <div className="xray-active-layer"><span>0{layerIndex + 1}</span><h3>{layer.component}</h3></div>
              <XRayCircuit projectId={project.id} layerIndex={layerIndex} active reducedMotion={reducedMotion} replayToken={circuitVersion} showGuards={sourceDepth} variant="readout" />
              <dl>
                <div><dt>What can fail</dt><dd>{layer.failure}</dd></div>
                <div className="xray-chosen-decision"><dt>The engineering choice</dt><dd>{layer.decision}</dd></div>
                <div><dt>The honest boundary</dt><dd>{layer.tradeoff}</dd></div>
              </dl>
              <a className="xray-source-link" href={`${project.repo}/blob/main/${layer.source}`} target="_blank" rel="noreferrer"><span><small>{sourceDepth ? "READ THE IMPLEMENTATION" : "FOLLOW THE EVIDENCE"}</small><strong>{layer.sourceLabel}</strong></span><ArrowSquareOut size={20} aria-hidden="true" /></a>
              {sourceDepth && <span className="xray-source-path">{layer.source}</span>}
            </div>
          )}
          <p className="xray-honesty-note">{notes.note}</p>
        </aside>
      </div>

      <FailureTrace project={project} notes={notes} reducedMotion={reducedMotion} onInspect={inspectTrace} controlVersion={traceControlVersion} />
      <div className="xray-footer">
        <div className="xray-tech">{project.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
        <div className="xray-project-links">
          {project.live && <a href={project.live} target="_blank" rel="noreferrer">{project.id === "revive" ? "Try live prototype" : project.id === "karixmc" ? "Open backup demo" : "Open live site"}<ArrowSquareOut size={18} /></a>}
          <a href={project.repo} target="_blank" rel="noreferrer">Inspect source<GithubLogo size={19} /></a>
        </div>
      </div>
    </div>
  );
}

export function ProjectXRay({ projects, cinematicEntry = false, onProofChange }) {
  const reducedMotion = useReducedMotion();
  const [selection, setSelection] = useState({ index: 0, previousIndex: null });
  const activeIndex = selection.index;
  const activeProject = projects[activeIndex];
  const previousProject = selection.previousIndex === null ? null : projects[selection.previousIndex];
  const tabRefs = useRef([]);
  const panelRef = useRef(null);
  const lastPresentedProject = useRef(activeProject.id);

  useEffect(() => {
    if (lastPresentedProject.current === activeProject.id) return;
    lastPresentedProject.current = activeProject.id;
    const stage = panelRef.current?.querySelector(".xray-lens");
    if (!stage) return;
    const position = readProjectStagePosition(stage);
    if (!position.ready) {
      // Bring an explicitly selected project below the real fixed header only
      // when most of its stage is offscreen. No pinning or wheel interception.
      window.scrollTo({ top: position.scrollTop, behavior: reducedMotion ? "auto" : "smooth" });
    }
  }, [activeProject.id, reducedMotion]);
  const selectProject = (next) => {
    setSelection(current => {
      const index = typeof next === "function" ? next(current.index) : next;
      return index === current.index ? current : { index, previousIndex: current.index };
    });
  };
  const selectByKeyboard = (event, index) => {
    let next;
    if (event.key === "ArrowRight") next = (index + 1) % projects.length;
    if (event.key === "ArrowLeft") next = (index - 1 + projects.length) % projects.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = projects.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    selectProject(next);
    tabRefs.current[next]?.focus({ preventScroll: true });
  };

  return (
    <section className="work-section section xray-work" id="work">
      <header className="work-ledger-heading">
        <h2><span>The work.</span><em>Inside out.</em></h2>
        <p>Six builds. Open the interface. Peel back the architecture. Challenge one assumption—and follow the guard to its source.</p>
      </header>
      <div className="xray-workbench" style={{ "--project-accent": activeProject.accent }}>
        <div className="xray-project-index" role="tablist" aria-label="Select a project to inspect">
          {projects.map((project, index) => (
            <button key={project.id} ref={(element) => { tabRefs.current[index] = element; }} type="button" role="tab" id={`xray-tab-${project.id}`} aria-label={`${project.index} ${project.name} ${project.status}`} aria-selected={activeIndex === index} aria-controls="xray-project-panel" tabIndex={activeIndex === index ? 0 : -1} className={activeIndex === index ? "is-active" : ""} onClick={() => selectProject(index)} onKeyDown={(event) => selectByKeyboard(event, index)} style={{ "--frame-accent": project.accent }}>
              <span className="xray-film-frame" aria-hidden="true"><img src={project.image} alt="" loading="lazy" decoding="async" /><i /><b>{project.index}</b></span>
              <span className="xray-film-copy"><strong>{project.name}</strong><small>{project.status}</small><ArrowDown size={17} aria-hidden="true" /></span>
            </button>
          ))}
        </div>
        <div id="xray-project-panel" role="tabpanel" aria-labelledby={`xray-tab-${activeProject.id}`} ref={panelRef}>
          <header className="xray-transmission-title" key={`title-${activeProject.id}`}>
            <span aria-hidden="true">{activeProject.index}</span>
            <div><h3>{activeProject.name}</h3><p>{activeProject.eyebrow}</p></div>
            <ArrowDown size={28} aria-hidden="true" />
          </header>
          <InspectionInstrument key={activeProject.id} project={activeProject} previousProject={previousProject} cinematicEntry={cinematicEntry} onProofChange={onProofChange} />
        </div>
        <div className="xray-browse">
          <span><strong>{String(activeIndex + 1).padStart(2, "0")}</strong> / {String(projects.length).padStart(2, "0")} BUILDS</span>
          <p>Real interfaces. Inspectable decisions. No simulated telemetry.</p>
          <div><button type="button" aria-label="Previous project" onClick={() => selectProject((index) => (index - 1 + projects.length) % projects.length)}><ArrowLeft size={20} /></button><button type="button" aria-label="Next project" onClick={() => selectProject((index) => (index + 1) % projects.length)}><ArrowRight size={20} /></button></div>
        </div>
      </div>
    </section>
  );
}
