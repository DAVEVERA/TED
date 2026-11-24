import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { BottleProfile } from '../types/interview';
import { buildWhiskeyShowcaseAssembly, BuiltBottleAssembly } from '../three/buildWhiskeyBottle.ts';

interface Bottle3DStudioProps {
  bottles: BottleProfile[];
}

interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'hero',
    label: 'Overzicht',
    position: [0.45, 2.35, 5.75],
    target: [0.15, 1.35, 0],
  },
  {
    id: 'label',
    label: 'Etiket Detail',
    position: [-0.25, 1.35, 2.55],
    target: [-0.25, 1.2, 0],
  },
  {
    id: 'glass',
    label: 'Proefglas',
    position: [2.15, 1.45, 2.35],
    target: [0.85, 0.85, 0.3],
  },
  {
    id: 'top',
    label: 'Sluiting & Kurk',
    position: [-0.85, 3.75, 2.45],
    target: [-0.25, 2.55, 0],
  },
];

const LIQUID_PALETTES = [
  { id: 'amber', label: 'Goud Amber', hex: '#B45309' },
  { id: 'mahogany', label: 'Diep Mahonie', hex: '#6B2D0C' },
  { id: 'copper', label: 'Warm Koper', hex: '#9A3412' },
];

export function Bottle3DStudio({ bottles }: Bottle3DStudioProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selectedBottleId, setSelectedBottleId] = useState(bottles[0]?.id ?? 'bottle-colkina');
  const [activePreset, setActivePreset] = useState<string>('hero');
  const [liquidHex, setLiquidHex] = useState<string>('#B45309');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const selectedBottle =
    bottles.find((b) => b.id === selectedBottleId) ?? bottles[0];

  const sceneStateRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    renderer: THREE.WebGLRenderer;
    assembly: BuiltBottleAssembly | null;
    isSoftwareGl: boolean;
    maxAnisotropy: number;
    requestRender: () => void;
    transitionTargetPos: THREE.Vector3 | null;
    transitionLookTarget: THREE.Vector3 | null;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let frameId = 0;
    let disposed = false;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('3D WebGL-rendering is niet beschikbaar in deze browser.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 960, container.clientHeight || 560);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgHex = 0x161412;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.055);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      (container.clientWidth || 960) / (container.clientHeight || 560),
      0.1,
      50
    );
    camera.position.set(0.45, 2.35, 5.75);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0.15, 1.35, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.8;
    controls.maxDistance = 8.5;
    controls.maxPolarAngle = Math.PI * 0.49;

    // Warm/cool studio 3-point lighting rig
    const keyLight = new THREE.DirectionalLight(0xffe6c2, 2.2);
    keyLight.position.set(3.8, 5.5, 4.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -3.5;
    keyLight.shadow.camera.right = 3.5;
    keyLight.shadow.camera.top = 3.5;
    keyLight.shadow.camera.bottom = -3.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiFill = new THREE.HemisphereLight(0xb8cbe0, 0x3b2a1c, 0.75);
    scene.add(hemiFill);

    const rimLight = new THREE.DirectionalLight(0xffb870, 1.1);
    rimLight.position.set(-4.0, 3.2, -3.5);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xfff1dc, 3.2, 2.4, 4.2);
      softbox.position.set(-3.2, 2.2, 2.5);
      softbox.lookAt(0, 1.4, 0);
      scene.add(softbox);
    }

    // Subtle matte studio stage floor
    const floorGeo = new THREE.CircleGeometry(14, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x1a1715,
      roughness: 0.9,
      metalness: 0.05,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.01;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    let renderBusy = false;
    let renderDirty = false;
    let lastClockTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;

        const now = performance.now();
        const dt = Math.min(0.05, (now - lastClockTime) / 1000);
        lastClockTime = now;

        const ctxState = sceneStateRef.current;
        if (ctxState?.transitionTargetPos && ctxState?.transitionLookTarget) {
          const factor = 1 - Math.exp(-8 * dt);
          camera.position.lerp(ctxState.transitionTargetPos, factor);
          controls.target.lerp(ctxState.transitionLookTarget, factor);

          if (
            camera.position.distanceTo(ctxState.transitionTargetPos) < 0.02 &&
            controls.target.distanceTo(ctxState.transitionLookTarget) < 0.02
          ) {
            camera.position.copy(ctxState.transitionTargetPos);
            controls.target.copy(ctxState.transitionLookTarget);
            ctxState.transitionTargetPos = null;
            ctxState.transitionLookTarget = null;
          } else {
            renderDirty = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    controls.addEventListener('change', requestRender);
    controls.addEventListener('start', () => {
      if (sceneStateRef.current) {
        sceneStateRef.current.transitionTargetPos = null;
        sceneStateRef.current.transitionLookTarget = null;
      }
    });

    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    sceneStateRef.current = {
      scene,
      camera,
      controls,
      renderer,
      assembly: null,
      isSoftwareGl,
      maxAnisotropy,
      requestRender,
      transitionTargetPos: null,
      transitionLookTarget: null,
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    return () => {
      disposed = true;
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.dispose();
      if (sceneStateRef.current?.assembly) {
        scene.remove(sceneStateRef.current.assembly.root);
        for (const d of sceneStateRef.current.assembly.disposables) {
          d.dispose();
        }
      }
      floorGeo.dispose();
      floorMat.dispose();
      envTexture.dispose();
      renderer.dispose();
      sceneStateRef.current = null;
    };
  }, []);

  // Rebuild composite bottle assembly whenever bottle or liquid hue changes
  useEffect(() => {
    const ctxState = sceneStateRef.current;
    if (!ctxState || !selectedBottle) return;

    if (ctxState.assembly) {
      ctxState.scene.remove(ctxState.assembly.root);
      for (const d of ctxState.assembly.disposables) {
        d.dispose();
      }
      ctxState.assembly = null;
    }

    const variant =
      selectedBottle.name.toLowerCase().includes('elipso') ||
      selectedBottle.alias?.toLowerCase() === 'epilos'
        ? 'elipso'
        : 'colkina';

    const assembly = buildWhiskeyShowcaseAssembly({
      variant,
      bottleName: selectedBottle.name,
      subtitle: selectedBottle.subtitle,
      liquidHex,
      isSoftwareGl: ctxState.isSoftwareGl,
      maxAnisotropy: ctxState.maxAnisotropy,
    });
    ctxState.scene.add(assembly.root);
    ctxState.assembly = assembly;
    ctxState.requestRender();
  }, [selectedBottle, liquidHex]);

  const selectCameraPreset = (preset: CameraPreset) => {
    setActivePreset(preset.id);
    const ctxState = sceneStateRef.current;
    if (!ctxState) return;
    ctxState.transitionTargetPos = new THREE.Vector3(...preset.position);
    ctxState.transitionLookTarget = new THREE.Vector3(...preset.target);
    ctxState.requestRender();
  };

  return (
    <section
      aria-label="Interactieve 3D Fles- en Etiketviewer"
      className="relative w-full h-[580px] rounded-xl overflow-hidden border border-stone-200 bg-[#161412]"
    >
      {/* Top-Left Minimal Spec Header */}
      <div className="pointer-events-none absolute top-4 left-4 z-10 rounded-lg bg-[#181615]/85 border border-stone-700/80 px-4 py-2.5 text-stone-100">
        <div className="font-mono text-[11px] text-amber-400">
          3D Fles & Etiket Preview
        </div>
        <div className="font-editorial text-lg font-semibold text-white">
          {selectedBottle?.name}
          {selectedBottle?.alias ? ` (${selectedBottle.alias})` : ''}
        </div>
        <div className="text-xs text-stone-300">
          Sleep om te draaien · Scroll om in te zoomen
        </div>
      </div>

      {/* Isolated WebGL Mount Container */}
      <div
        ref={mountRef}
        data-testid="threejs-bottle-canvas"
        className="w-full h-full"
      />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-stone-900 p-6 text-center text-sm text-stone-200">
          {webglError}
        </div>
      )}

      {/* Collapsible Bottom Control Dock (solid/rgba surface, zero backdrop-blur over WebGL) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(900px,94%)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          aria-expanded={!dockCollapsed}
          className="mb-1.5 inline-flex items-center gap-1.5 rounded-t-lg border border-stone-700 bg-[#1c1917] px-3 py-1 text-[11px] font-medium text-stone-200 hover:text-white cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              Toon 3D bediening
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              Verberg bediening
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="w-full rounded-xl border border-stone-700 bg-[#1c1917]/95 px-4 py-3 text-stone-100 flex flex-wrap items-center justify-between gap-3">
            {/* Bottle Selector */}
            <div className="flex items-center gap-1 rounded-lg bg-stone-900 p-1">
              {bottles.map((b) => {
                const active = b.id === selectedBottle?.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBottleId(b.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-amber-700 text-white'
                        : 'text-stone-300 hover:text-white'
                    }`}
                  >
                    {b.name}
                  </button>
                );
              })}
            </div>

            {/* Camera Angle Presets */}
            <div className="flex flex-wrap items-center gap-1">
              {CAMERA_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => selectCameraPreset(preset)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    activePreset === preset.id
                      ? 'bg-stone-100 text-stone-950'
                      : 'bg-stone-800 text-stone-300 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Liquid Color Swatches + Reset */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-stone-400">Tint:</span>
              {LIQUID_PALETTES.map((liq) => (
                <button
                  key={liq.id}
                  type="button"
                  aria-label={`Whiskey tint ${liq.label}`}
                  onClick={() => setLiquidHex(liq.hex)}
                  className={`h-5 w-5 rounded-full border-2 transition-transform cursor-pointer ${
                    liquidHex === liq.hex ? 'border-white scale-110' : 'border-stone-600'
                  }`}
                  style={{ backgroundColor: liq.hex }}
                />
              ))}
              <button
                type="button"
                aria-label="Reset camera naar overzicht"
                onClick={() => selectCameraPreset(CAMERA_PRESETS[0])}
                className="ml-1 rounded-md border border-stone-700 bg-stone-800 p-1.5 text-stone-300 hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
