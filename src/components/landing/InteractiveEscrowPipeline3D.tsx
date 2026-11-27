import React, { useEffect, useRef, useState } from 'react';

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface ProjectedPoint {
  x: number;
  y: number;
  z: number;
  scale: number;
}

interface PipelineNode {
  id: number;
  numLabel: string;
  line1: string;
  line2: string;
  x: number;
  statusTag: string;
  detailLine: string;
  icon: 'github' | 'ai' | 'shield' | 'rupee';
}

const PIPELINE_NODES: PipelineNode[] = [
  {
    id: 0,
    numLabel: '1. GitHub PR',
    line1: '1. GitHub PR',
    line2: '& SHA',
    x: -2.85,
    statusTag: 'INGESTING COMMIT SHA...',
    detailLine: 'PR #14 · commit e84b2c1f',
    icon: 'github',
  },
  {
    id: 1,
    numLabel: '2. Evidence & Risk AI',
    line1: '2. Evidence &',
    line2: 'Risk AI',
    x: -0.95,
    statusTag: 'SCANNING COMMIT...',
    detailLine: 'AST · 64/64 CI · 0 CVEs',
    icon: 'ai',
  },
  {
    id: 2,
    numLabel: '3. Fiduciary Gate',
    line1: '3. Fiduciary',
    line2: 'Gate',
    x: 0.95,
    statusTag: 'HUMAN SIGN-OFF READY',
    detailLine: 'Client approval required',
    icon: 'shield',
  },
  {
    id: 3,
    numLabel: '4. Escrow Release',
    line1: '4. Escrow',
    line2: 'Release',
    x: 2.85,
    statusTag: 'CAPTURED · ₹ SETTLED',
    detailLine: 'Source unlocked · 45d support',
    icon: 'rupee',
  },
];

// Default isometric architectural camera angles matching the reference diagonal composition
const DEFAULT_YAW = -0.66;
const DEFAULT_PITCH = 0.52;

function rotate3D(p: Vec3, yaw: number, pitch: number): Vec3 {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = p.x * cy - p.z * sy;
  const z1 = p.x * sy + p.z * cy;

  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y2 = p.y * cp - z1 * sp;
  const z2 = p.y * sp + z1 * cp;

  return { x: x1, y: y2, z: z2 };
}

function projectPoint(
  p: Vec3,
  yaw: number,
  pitch: number,
  cx: number,
  cy: number,
  fov: number,
  cameraDist: number
): ProjectedPoint {
  const r = rotate3D(p, yaw, pitch);
  const depth = cameraDist - r.z;
  const scale = fov / Math.max(1.5, depth);
  return {
    x: cx + r.x * scale,
    y: cy - r.y * scale,
    z: r.z,
    scale,
  };
}

/**
 * Interactive, genuinely 3D-rotatable architectural Escrow Verification Pipeline.
 * Supports smooth 360° pointer drag (mouse + touch) with damped momentum inertia,
 * real depth-sorted glass cubes, diagonal wireframe lattice bridge, vertical emerald
 * scanning beam, floating status callout, and clickable stage inspection.
 */
export function InteractiveEscrowPipeline3D() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const labelRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const calloutRef = useRef<HTMLDivElement | null>(null);

  const [activeNodeIdx, setActiveNodeIdx] = useState<number>(1);
  const activeNodeRef = useRef<number>(1);
  const userPinnedStageRef = useRef<boolean>(false);

  const [isDragging, setIsDragging] = useState<boolean>(false);
  const hasRotatedRef = useRef<boolean>(false);

  // Physics & rotation state stored in refs for zero-React-overhead 60fps loop
  const cameraRef = useRef({
    yaw: DEFAULT_YAW,
    pitch: DEFAULT_PITCH,
    targetYaw: DEFAULT_YAW,
    targetPitch: DEFAULT_PITCH,
    velYaw: 0,
    velPitch: 0,
    dragging: false,
    pointerId: -1,
    lastX: 0,
    lastY: 0,
    downX: 0,
    downY: 0,
    lastInteractionAt: 0,
  });

  // Hitboxes of projected cubes for direct canvas click-to-inspect
  const nodeHitRef = useRef<Array<{ id: number; x: number; y: number; r: number }>>([]);

  useEffect(() => {
    activeNodeRef.current = activeNodeIdx;
  }, [activeNodeIdx]);

  // Calm auto-cycle through pipeline stages unless user explicitly selects a stage
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (userPinnedStageRef.current || cameraRef.current.dragging) return;
      setActiveNodeIdx((prev) => (prev + 1) % PIPELINE_NODES.length);
    }, 4600);
    return () => window.clearInterval(timer);
  }, []);

  const handleSelectStage = (idx: number) => {
    userPinnedStageRef.current = true;
    setActiveNodeIdx(idx);
    // Gentle camera nudge toward the selected stage while staying interactive
    const cam = cameraRef.current;
    cam.lastInteractionAt = performance.now();
    const subtleYawOffset = (idx - 1.5) * 0.08;
    if (!hasRotatedRef.current) {
      cam.targetYaw = DEFAULT_YAW - subtleYawOffset;
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = container.clientWidth || 560;
    let height = container.clientHeight || 460;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = container.clientWidth || 560;
      height = container.clientHeight || 460;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    // Build reusable cube geometry template (centered at origin, half-size = s)
    const CUBE_VERTS: Vec3[] = [
      { x: -1, y: -1, z: -1 },
      { x: 1, y: -1, z: -1 },
      { x: 1, y: 1, z: -1 },
      { x: -1, y: 1, z: -1 },
      { x: -1, y: -1, z: 1 },
      { x: 1, y: -1, z: 1 },
      { x: 1, y: 1, z: 1 },
      { x: -1, y: 1, z: 1 },
    ];
    const CUBE_FACES: number[][] = [
      [0, 1, 2, 3], // back (-z)
      [4, 5, 6, 7], // front (+z)
      [0, 4, 7, 3], // left (-x)
      [1, 5, 6, 2], // right (+x)
      [3, 2, 6, 7], // top (+y)
      [0, 1, 5, 4], // bottom (-y)
    ];
    const CUBE_EDGES: Array<[number, number]> = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];

    const drawNodeIcon = (
      icon: PipelineNode['icon'],
      px: number,
      py: number,
      size: number,
      isActive: boolean
    ) => {
      ctx.save();
      ctx.translate(px, py);
      const stroke = isActive ? '#ECFDF5' : '#1E293B';
      const fill = isActive ? '#ECFDF5' : '#1E293B';
      ctx.strokeStyle = stroke;
      ctx.fillStyle = fill;
      ctx.lineWidth = Math.max(1.4, size * 0.085);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (icon === 'github') {
        // Clean geometric GitHub / repository node mark
        const r = size * 0.56;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = isActive ? 'rgba(236,253,245,0.22)' : 'rgba(15, 23, 42, 0.09)';
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.stroke();

        // Stylized cat ears + branch dot silhouette
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(0, -r * 0.04, r * 0.44, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-r * 0.36, -r * 0.25);
        ctx.lineTo(-r * 0.42, -r * 0.62);
        ctx.lineTo(-r * 0.12, -r * 0.4);
        ctx.moveTo(r * 0.36, -r * 0.25);
        ctx.lineTo(r * 0.42, -r * 0.62);
        ctx.lineTo(r * 0.12, -r * 0.4);
        ctx.fill();
        // Eyes
        ctx.fillStyle = isActive ? '#059669' : '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-r * 0.16, -r * 0.06, r * 0.08, 0, Math.PI * 2);
        ctx.arc(r * 0.16, -r * 0.06, r * 0.08, 0, Math.PI * 2);
        ctx.fill();
      } else if (icon === 'ai') {
        // Core verification prism / circuit reticle
        const s = size * 0.42;
        ctx.strokeRect(-s, -s, s * 2, s * 2);
        ctx.beginPath();
        ctx.moveTo(-s * 0.45, 0);
        ctx.lineTo(-s * 0.1, s * 0.36);
        ctx.lineTo(s * 0.5, -s * 0.32);
        ctx.stroke();
      } else if (icon === 'shield') {
        // Architectural fiduciary shield
        const s = size * 0.56;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.78, -s * 0.62);
        ctx.lineTo(s * 0.72, s * 0.12);
        ctx.quadraticCurveTo(s * 0.52, s * 0.72, 0, s);
        ctx.quadraticCurveTo(-s * 0.52, s * 0.72, -s * 0.72, s * 0.12);
        ctx.lineTo(-s * 0.78, -s * 0.62);
        ctx.closePath();
        ctx.fillStyle = isActive ? 'rgba(236,253,245,0.22)' : 'rgba(16, 185, 129, 0.14)';
        ctx.fill();
        ctx.stroke();
        // Checkmark inside shield
        ctx.beginPath();
        ctx.moveTo(-s * 0.28, s * 0.02);
        ctx.lineTo(-s * 0.04, s * 0.28);
        ctx.lineTo(s * 0.34, -s * 0.22);
        ctx.stroke();
      } else {
        // Crisp INR ₹ settlement mark
        ctx.font = `600 ${Math.round(size * 1.05)}px "JetBrains Mono", "Inter", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isActive ? '#ECFDF5' : '#059669';
        ctx.fillText('₹', 0, 1);
      }

      ctx.restore();
    };

    let rafId = 0;
    let lastTime = performance.now();

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now * 0.001;

      const cam = cameraRef.current;

      // Apply momentum inertia when not dragging
      if (!cam.dragging) {
        cam.targetYaw += cam.velYaw * dt * 60;
        cam.targetPitch += cam.velPitch * dt * 60;
        cam.velYaw *= Math.pow(0.88, dt * 60);
        cam.velPitch *= Math.pow(0.88, dt * 60);
        if (Math.abs(cam.velYaw) < 0.00005) cam.velYaw = 0;
        if (Math.abs(cam.velPitch) < 0.00005) cam.velPitch = 0;

        // Clamp pitch so the diagram stays intuitive and never flips upside-down
        cam.targetPitch = Math.max(-0.32, Math.min(1.18, cam.targetPitch));
      }

      // Smooth damped interpolation toward target rotation
      const damp = 1 - Math.exp(-10 * dt);
      cam.yaw += (cam.targetYaw - cam.yaw) * damp;
      cam.pitch += (cam.targetPitch - cam.pitch) * damp;

      // Subtle living micro-float when user isn't actively dragging
      const idleFloatYaw = cam.dragging ? 0 : Math.sin(t * 0.55) * 0.028;
      const yaw = cam.yaw + idleFloatYaw;
      const pitch = cam.pitch;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const minDim = Math.min(width, height);
      const isCompact = width < 440;
      const cx = width * 0.5;
      const cy = height * (isCompact ? 0.56 : 0.57);
      const fov = minDim * (isCompact ? 1.56 : 1.62);
      const cameraDist = 11.2;

      const proj = (v: Vec3) => projectPoint(v, yaw, pitch, cx, cy, fov, cameraDist);

      // 1. GROUND ORBITAL REFERENCE RINGS (Projected cleanly in 3D on y = -0.68)
      const groundY = -0.68;
      const drawRing = (radius: number, strokeStyle: string, lineWidth: number, dashed = false) => {
        const segs = 72;
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          const pt = proj({ x: Math.cos(a) * radius, y: groundY, z: Math.sin(a) * radius });
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = lineWidth;
        if (dashed) ctx.setLineDash([4, 6]);
        ctx.stroke();
        ctx.restore();
      };

      drawRing(3.55, 'rgba(15, 23, 42, 0.075)', 1);
      drawRing(2.35, 'rgba(16, 185, 129, 0.14)', 1, true);

      // Subtle axis tick marks along the outer ring
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const p1 = proj({ x: Math.cos(a) * 3.45, y: groundY, z: Math.sin(a) * 3.45 });
        const p2 = proj({ x: Math.cos(a) * 3.68, y: groundY, z: Math.sin(a) * 3.68 });
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
      ctx.restore();

      // 2. SOFT CONTACT SHADOWS UNDER EACH NODE ON GROUND PLANE
      for (let i = 0; i < PIPELINE_NODES.length; i++) {
        const node = PIPELINE_NODES[i];
        const isActive = i === activeNodeRef.current;
        const sp = proj({ x: node.x, y: groundY, z: 0 });
        const shadowRx = 0.56 * sp.scale;
        const shadowRy = shadowRx * Math.max(0.28, Math.abs(Math.sin(pitch)) * 0.85);
        const grad = ctx.createRadialGradient(sp.x, sp.y, 1, sp.x, sp.y, shadowRx);
        if (isActive) {
          grad.addColorStop(0, 'rgba(16, 185, 129, 0.34)');
          grad.addColorStop(0.6, 'rgba(16, 185, 129, 0.12)');
          grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
        } else {
          grad.addColorStop(0, 'rgba(15, 23, 42, 0.14)');
          grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
        }
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.scale(1, shadowRy / Math.max(1, shadowRx));
        ctx.beginPath();
        ctx.arc(0, 0, shadowRx, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
      }

      // 3. BUILD DEPTH-SORTED DRAWABLE PRIMITIVES (Truss bridges + 4 Architectural Cubes + Scan Beam)
      interface DrawItem {
        depth: number;
        draw: () => void;
      }
      const drawQueue: DrawItem[] = [];
      const cubeHalf = 0.44;
      const trussHalf = 0.22;

      // 3A. 3D Wireframe Lattice Truss Conduits between adjacent cubes
      for (let seg = 0; seg < PIPELINE_NODES.length - 1; seg++) {
        const xStart = PIPELINE_NODES[seg].x + cubeHalf;
        const xEnd = PIPELINE_NODES[seg + 1].x - cubeHalf;
        const bays = 3;
        const isCompletedSeg = seg < activeNodeRef.current;

        for (let b = 0; b < bays; b++) {
          const xa = xStart + ((xEnd - xStart) * b) / bays;
          const xb = xStart + ((xEnd - xStart) * (b + 1)) / bays;
          const midDepth = rotate3D({ x: (xa + xb) / 2, y: 0, z: 0 }, yaw, pitch).z;

          drawQueue.push({
            depth: midDepth - 0.05,
            draw: () => {
              const cornersA = [
                proj({ x: xa, y: -trussHalf, z: -trussHalf }),
                proj({ x: xa, y: trussHalf, z: -trussHalf }),
                proj({ x: xa, y: trussHalf, z: trussHalf }),
                proj({ x: xa, y: -trussHalf, z: trussHalf }),
              ];
              const cornersB = [
                proj({ x: xb, y: -trussHalf, z: -trussHalf }),
                proj({ x: xb, y: trussHalf, z: -trussHalf }),
                proj({ x: xb, y: trussHalf, z: trussHalf }),
                proj({ x: xb, y: -trussHalf, z: trussHalf }),
              ];

              // Faint translucent glass tube tint
              ctx.save();
              ctx.strokeStyle = isCompletedSeg
                ? 'rgba(5, 150, 105, 0.42)'
                : 'rgba(15, 23, 42, 0.28)';
              ctx.lineWidth = 1;

              // 4 longitudinal rails + bay ring
              for (let c = 0; c < 4; c++) {
                const next = (c + 1) % 4;
                ctx.beginPath();
                ctx.moveTo(cornersA[c].x, cornersA[c].y);
                ctx.lineTo(cornersB[c].x, cornersB[c].y);
                ctx.stroke();

                // Vertical/horizontal bay frame
                ctx.beginPath();
                ctx.moveTo(cornersB[c].x, cornersB[c].y);
                ctx.lineTo(cornersB[next].x, cornersB[next].y);
                ctx.stroke();
              }

              // Diagonal X-bracing struts on all 4 truss walls
              ctx.strokeStyle = isCompletedSeg
                ? 'rgba(16, 185, 129, 0.34)'
                : 'rgba(15, 23, 42, 0.18)';
              ctx.lineWidth = 0.85;
              for (let c = 0; c < 4; c++) {
                const next = (c + 1) % 4;
                ctx.beginPath();
                ctx.moveTo(cornersA[c].x, cornersA[c].y);
                ctx.lineTo(cornersB[next].x, cornersB[next].y);
                ctx.moveTo(cornersA[next].x, cornersA[next].y);
                ctx.lineTo(cornersB[c].x, cornersB[c].y);
                ctx.stroke();
              }
              ctx.restore();
            },
          });
        }
      }

      // 3B. Animated Data Packets flowing through the 3D conduit
      for (let pIdx = 0; pIdx < 4; pIdx++) {
        const progress = (t * 0.28 + pIdx * 0.25) % 1;
        const px3d =
          PIPELINE_NODES[0].x +
          (PIPELINE_NODES[PIPELINE_NODES.length - 1].x - PIPELINE_NODES[0].x) * progress;
        const pt = proj({ x: px3d, y: 0, z: 0 });
        drawQueue.push({
          depth: pt.z,
          draw: () => {
            const glowR = Math.max(4, pt.scale * 0.13);
            const g = ctx.createRadialGradient(pt.x, pt.y, 0.5, pt.x, pt.y, glowR);
            g.addColorStop(0, 'rgba(16, 185, 129, 0.95)');
            g.addColorStop(0.45, 'rgba(52, 211, 153, 0.45)');
            g.addColorStop(1, 'rgba(52, 211, 153, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, glowR, 0, Math.PI * 2);
            ctx.fill();
          },
        });
      }

      // 3C. 4 Architectural Glass / Glowing Crystal Cubes
      const hits: Array<{ id: number; x: number; y: number; r: number }> = [];

      PIPELINE_NODES.forEach((node, idx) => {
        const isActive = idx === activeNodeRef.current;
        const isCompleted = idx < activeNodeRef.current;
        const bobY = isActive ? Math.sin(t * 2.2) * 0.055 : 0;
        const center3D: Vec3 = { x: node.x, y: bobY, z: 0 };
        const centerProj = proj(center3D);

        hits.push({
          id: node.id,
          x: centerProj.x,
          y: centerProj.y,
          r: Math.max(28, cubeHalf * centerProj.scale * 1.25),
        });

        drawQueue.push({
          depth: centerProj.z,
          draw: () => {
            const worldVerts = CUBE_VERTS.map((v) => ({
              x: center3D.x + v.x * cubeHalf,
              y: center3D.y + v.y * cubeHalf,
              z: center3D.z + v.z * cubeHalf,
            }));
            const pVerts = worldVerts.map(proj);

            // Sort the 6 faces back-to-front by average rotated Z
            const sortedFaces = CUBE_FACES.map((faceIdx, fNum) => {
              const avgZ =
                (pVerts[faceIdx[0]].z +
                  pVerts[faceIdx[1]].z +
                  pVerts[faceIdx[2]].z +
                  pVerts[faceIdx[3]].z) /
                4;
              return { faceIdx, fNum, avgZ };
            }).sort((a, b) => a.avgZ - b.avgZ);

            // Soft inner radiant core for glowing cubes
            if (isActive || idx === 3) {
              const glowRad = cubeHalf * centerProj.scale * (isActive ? 1.85 : 1.15);
              const coreGrad = ctx.createRadialGradient(
                centerProj.x,
                centerProj.y,
                2,
                centerProj.x,
                centerProj.y,
                glowRad
              );
              if (isActive) {
                coreGrad.addColorStop(0, 'rgba(16, 185, 129, 0.45)');
                coreGrad.addColorStop(0.55, 'rgba(52, 211, 153, 0.16)');
                coreGrad.addColorStop(1, 'rgba(52, 211, 153, 0)');
              } else {
                coreGrad.addColorStop(0, 'rgba(52, 211, 153, 0.24)');
                coreGrad.addColorStop(1, 'rgba(52, 211, 153, 0)');
              }
              ctx.fillStyle = coreGrad;
              ctx.beginPath();
              ctx.arc(centerProj.x, centerProj.y, glowRad, 0, Math.PI * 2);
              ctx.fill();
            }

            // Draw faces back-to-front
            for (const { faceIdx, fNum } of sortedFaces) {
              ctx.beginPath();
              ctx.moveTo(pVerts[faceIdx[0]].x, pVerts[faceIdx[0]].y);
              for (let k = 1; k < 4; k++) {
                ctx.lineTo(pVerts[faceIdx[k]].x, pVerts[faceIdx[k]].y);
              }
              ctx.closePath();

              const isTop = fNum === 4;
              const isSideLight = fNum === 1 || fNum === 3;

              if (isActive) {
                // Rich glowing translucent emerald crystal cube (matches Cube 2 in reference!)
                ctx.fillStyle = isTop
                  ? 'rgba(52, 211, 153, 0.72)'
                  : isSideLight
                  ? 'rgba(16, 185, 129, 0.68)'
                  : 'rgba(6, 95, 70, 0.62)';
              } else if (isCompleted) {
                ctx.fillStyle = isTop
                  ? 'rgba(236, 253, 245, 0.78)'
                  : 'rgba(209, 250, 229, 0.52)';
              } else if (idx === 3) {
                ctx.fillStyle = isTop
                  ? 'rgba(209, 250, 229, 0.72)'
                  : 'rgba(167, 243, 208, 0.42)';
              } else {
                // Crisp frosted architectural white-glass cube
                ctx.fillStyle = isTop
                  ? 'rgba(255, 255, 255, 0.82)'
                  : isSideLight
                  ? 'rgba(241, 245, 249, 0.65)'
                  : 'rgba(226, 232, 240, 0.5)';
              }
              ctx.fill();
            }

            // Inner wireframe chamfered core on active cube for architectural precision
            if (isActive) {
              const innerHalf = cubeHalf * 0.58;
              const innerVerts = CUBE_VERTS.map((v) =>
                proj({
                  x: center3D.x + v.x * innerHalf,
                  y: center3D.y + v.y * innerHalf,
                  z: center3D.z + v.z * innerHalf,
                })
              );
              ctx.strokeStyle = 'rgba(236, 253, 245, 0.48)';
              ctx.lineWidth = 0.85;
              for (const [a, b] of CUBE_EDGES) {
                ctx.beginPath();
                ctx.moveTo(innerVerts[a].x, innerVerts[a].y);
                ctx.lineTo(innerVerts[b].x, innerVerts[b].y);
                ctx.stroke();
              }
            }

            // Crisp architectural ink edges
            ctx.strokeStyle = isActive ? '#064E3B' : '#1E293B';
            ctx.lineWidth = isActive ? 1.55 : 1.15;
            ctx.lineJoin = 'round';
            for (const [a, b] of CUBE_EDGES) {
              ctx.beginPath();
              ctx.moveTo(pVerts[a].x, pVerts[a].y);
              ctx.lineTo(pVerts[b].x, pVerts[b].y);
              ctx.stroke();
            }

            // Crisp icon floating inside the cube center
            drawNodeIcon(node.icon, centerProj.x, centerProj.y, cubeHalf * centerProj.scale * 0.9, isActive);
          },
        });

        // 3D. Vertical Emerald Laser Scan Beam rising from active cube
        if (isActive) {
          drawQueue.push({
            depth: centerProj.z + 0.08,
            draw: () => {
              const beamBase = proj({ x: node.x, y: bobY + cubeHalf * 0.65, z: 0 });
              const beamTop = proj({ x: node.x, y: bobY + 4.35, z: 0 });
              const beamHalfW = Math.max(14, cubeHalf * centerProj.scale * 0.72);

              const dx = beamTop.x - beamBase.x;
              const dy = beamTop.y - beamBase.y;
              const len = Math.hypot(dx, dy) || 1;
              const nx = -dy / len;
              const ny = dx / len;

              // Outer volumetric soft emerald glow beam
              const beamGrad = ctx.createLinearGradient(
                beamBase.x,
                beamBase.y,
                beamTop.x,
                beamTop.y
              );
              const pulse = 0.88 + Math.sin(t * 3.1) * 0.12;
              beamGrad.addColorStop(0, `rgba(16, 185, 129, ${0.58 * pulse})`);
              beamGrad.addColorStop(0.32, `rgba(52, 211, 153, ${0.34 * pulse})`);
              beamGrad.addColorStop(0.75, `rgba(110, 231, 183, ${0.12 * pulse})`);
              beamGrad.addColorStop(1, 'rgba(110, 231, 183, 0)');

              ctx.save();
              ctx.beginPath();
              ctx.moveTo(beamBase.x - nx * beamHalfW, beamBase.y - ny * beamHalfW);
              ctx.lineTo(beamBase.x + nx * beamHalfW, beamBase.y + ny * beamHalfW);
              ctx.lineTo(beamTop.x + nx * beamHalfW * 0.78, beamTop.y + ny * beamHalfW * 0.78);
              ctx.lineTo(beamTop.x - nx * beamHalfW * 0.78, beamTop.y - ny * beamHalfW * 0.78);
              ctx.closePath();
              ctx.fillStyle = beamGrad;
              ctx.fill();

              // Bright inner core column
              const coreHalfW = beamHalfW * 0.36;
              const coreGrad = ctx.createLinearGradient(
                beamBase.x,
                beamBase.y,
                beamTop.x,
                beamTop.y
              );
              coreGrad.addColorStop(0, `rgba(167, 243, 208, ${0.75 * pulse})`);
              coreGrad.addColorStop(0.45, `rgba(52, 211, 153, ${0.28 * pulse})`);
              coreGrad.addColorStop(1, 'rgba(167, 243, 208, 0)');

              ctx.beginPath();
              ctx.moveTo(beamBase.x - nx * coreHalfW, beamBase.y - ny * coreHalfW);
              ctx.lineTo(beamBase.x + nx * coreHalfW, beamBase.y + ny * coreHalfW);
              ctx.lineTo(beamTop.x + nx * coreHalfW * 0.65, beamTop.y + ny * coreHalfW * 0.65);
              ctx.lineTo(beamTop.x - nx * coreHalfW * 0.65, beamTop.y - ny * coreHalfW * 0.65);
              ctx.closePath();
              ctx.fillStyle = coreGrad;
              ctx.fill();

              // Rising subtle scan particles inside beam
              for (let k = 0; k < 5; k++) {
                const frac = (t * 0.55 + k * 0.2) % 1;
                const px = beamBase.x + dx * frac + nx * Math.sin(t * 2 + k * 1.7) * coreHalfW * 0.9;
                const py = beamBase.y + dy * frac + ny * Math.sin(t * 2 + k * 1.7) * coreHalfW * 0.9;
                ctx.fillStyle = `rgba(236, 253, 245, ${(1 - frac) * 0.7})`;
                ctx.beginPath();
                ctx.arc(px, py, 1.8, 0, Math.PI * 2);
                ctx.fill();
              }
              ctx.restore();
            },
          });
        }
      });

      nodeHitRef.current = hits;

      // Paint everything back-to-front (strict painter's algorithm)
      drawQueue.sort((a, b) => a.depth - b.depth);
      for (const item of drawQueue) {
        item.draw();
      }

      // 4. UPDATE 3D-PROJECTED DOM LABELS & FLOATING CALLOUT (Zero React re-renders!)
      PIPELINE_NODES.forEach((node, idx) => {
        const el = labelRefs.current[idx];
        if (!el) return;
        const anchor = proj({ x: node.x, y: -0.92, z: 0.25 });
        const padX = isCompact ? 38 : 54;
        const clampedX = Math.max(padX, Math.min(width - padX, anchor.x));
        const clampedY = Math.max(36, Math.min(height - 32, anchor.y + 8));
        el.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0) translate(-50%, 0)`;
      });

      // Active node floating callout card + crisp diagonal leader line on canvas
      const activeNode = PIPELINE_NODES[activeNodeRef.current];
      const calloutEl = calloutRef.current;
      if (activeNode && calloutEl) {
        const nodeTop = proj({ x: activeNode.x + 0.25, y: 0.45, z: 0.1 });
        // Place callout slightly up-right (or up-left if near right edge)
        const preferRight = nodeTop.x < width * 0.6;
        const targetX = Math.max(
          92,
          Math.min(width - 96, nodeTop.x + (preferRight ? (isCompact ? 68 : 112) : isCompact ? -68 : -112))
        );
        const targetY = Math.max(58, Math.min(height - 96, nodeTop.y - (isCompact ? 50 : 66)));

        // Draw diagonal architectural leader line from active cube to callout card
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(nodeTop.x, nodeTop.y);
        ctx.lineTo(targetX, targetY + 14);
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(nodeTop.x, nodeTop.y, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = '#059669';
        ctx.fill();
        ctx.restore();

        calloutEl.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%)`;
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  // Pointer handlers for genuinely responsive mouse + touch 3D orbit drag
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Allow interactive buttons (Reset, stage labels) to handle their own clicks cleanly
    if ((e.target as HTMLElement).closest('button')) return;

    const cam = cameraRef.current;
    cam.dragging = true;
    cam.pointerId = e.pointerId;
    cam.lastX = e.clientX;
    cam.lastY = e.clientY;
    cam.downX = e.clientX;
    cam.downY = e.clientY;
    cam.velYaw = 0;
    cam.velPitch = 0;
    cam.lastInteractionAt = performance.now();
    setIsDragging(true);

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const cam = cameraRef.current;
    if (!cam.dragging || cam.pointerId !== e.pointerId) return;

    const dx = e.clientX - cam.lastX;
    const dy = e.clientY - cam.lastY;
    cam.lastX = e.clientX;
    cam.lastY = e.clientY;

    const sensitivity = 0.0085;
    cam.targetYaw += dx * sensitivity;
    cam.targetPitch = Math.max(-0.32, Math.min(1.18, cam.targetPitch + dy * sensitivity));
    cam.velYaw = dx * sensitivity * 0.45;
    cam.velPitch = dy * sensitivity * 0.35;

    if (!hasRotatedRef.current && Math.hypot(e.clientX - cam.downX, e.clientY - cam.downY) > 6) {
      hasRotatedRef.current = true;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const cam = cameraRef.current;
    if (!cam.dragging || cam.pointerId !== e.pointerId) return;

    const movedDist = Math.hypot(e.clientX - cam.downX, e.clientY - cam.downY);
    cam.dragging = false;
    cam.pointerId = -1;
    setIsDragging(false);

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    // If user tapped/clicked a 3D cube directly without dragging, focus that stage
    if (movedDist < 7 && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      for (const hit of nodeHitRef.current) {
        if (Math.hypot(px - hit.x, py - hit.y) <= hit.r) {
          handleSelectStage(hit.id);
          break;
        }
      }
    }
  };

  const activeNode = PIPELINE_NODES[activeNodeIdx];

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      role="region"
      aria-label="Interactive 3D software escrow verification pipeline — drag to rotate"
      style={{ touchAction: 'none' }}
      className={`relative w-full h-[360px] sm:h-[440px] lg:h-[500px] rounded-[24px] bg-white/65 border border-[#102A24]/[0.08] shadow-[0_12px_36px_-12px_rgba(16,42,36,0.10)] overflow-hidden select-none transition-shadow ${
        isDragging ? 'cursor-grabbing shadow-[0_18px_44px_-12px_rgba(21,128,61,0.16)]' : 'cursor-grab'
      }`}
    >
      {/* Subtle architectural corner grid backdrop inside the 3D stage */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 42%, rgba(16, 185, 129, 0.08) 0%, rgba(248, 249, 250, 0) 64%)',
        }}
      />

      {/* Top-Right DRAG TO ROTATE pill (Matches Reference!) */}
      <div className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 z-20 flex items-center gap-2">
        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-mono font-medium tracking-wide shadow-xs transition-colors ${
            isDragging
              ? 'bg-[#059669] text-white border-[#059669]'
              : 'bg-white/95 text-[#1E293B] border-[#102A24]/15'
          }`}
        >
          {/* 4-Way Orbit / Move Icon */}
          <svg
            viewBox="0 0 16 16"
            className="w-3.5 h-3.5 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M8 2v12M2 8h12M6 4l2-2 2 2M6 12l2 2 2-2M4 6L2 8l2 2M12 6l2 2-2 2" />
          </svg>
          <span>{isDragging ? 'ROTATING 3D...' : 'DRAG TO ROTATE'}</span>
        </div>
      </div>

      {/* Real-Time 3D Projected HTML5 Canvas */}
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* 3D-Projected Floating Active Telemetry Callout Card (Matches "SCANNING COMMIT..." in reference) */}
      <div
        ref={calloutRef}
        className="pointer-events-none absolute top-0 left-0 z-10 will-change-transform"
      >
        <div className="px-3 py-1.5 rounded-[10px] bg-white/95 border border-[#102A24]/12 shadow-[0_6px_20px_rgba(16,42,36,0.10)] text-left whitespace-nowrap">
          <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono font-semibold text-[#0F172A]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#059669] shrink-0" />
            <span>{activeNode.statusTag}</span>
          </div>
          <div className="text-[10px] font-mono text-[#64748B] pl-3">
            {activeNode.detailLine}
          </div>
        </div>
      </div>

      {/* 3D-Projected Clickable Node Labels beneath each cube */}
      {PIPELINE_NODES.map((node, idx) => {
        const isActive = idx === activeNodeIdx;
        return (
          <button
            key={node.id}
            ref={(el) => {
              labelRefs.current[idx] = el;
            }}
            type="button"
            onClick={() => handleSelectStage(idx)}
            className={`absolute top-0 left-0 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg text-center leading-tight transition-colors cursor-pointer will-change-transform ${
              isActive
                ? 'z-20 text-[#065F46] font-semibold bg-emerald-50/95 border border-emerald-300/70 shadow-2xs'
                : 'z-10 text-[#0F172A] font-medium hover:text-[#059669] bg-white/75 border border-transparent'
            }`}
          >
            <span className="block text-[9.5px] sm:text-xs whitespace-nowrap">{node.line1}</span>
            <span className="block text-[9.5px] sm:text-xs whitespace-nowrap">{node.line2}</span>
          </button>
        );
      })}
    </div>
  );
}
