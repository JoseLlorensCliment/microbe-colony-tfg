import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface Monster3DCanvasProps {
  seed: string;
  diseaseType?: 'VIRAL' | 'BACTERIAL' | 'FUNGAL' | string;
  rarity?: 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY' | string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  interactive?: boolean;
  className?: string;
  actionState?: 'idle' | 'attack' | 'hit' | 'victory';
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

function pseudoRNG(seedStr: string) {
  let seed = hashString(seedStr);
  return (offset = 0) => {
    const x = Math.sin(seed + offset * 1337.7) * 43758.5453;
    return x - Math.floor(x);
  };
}

// Textura procedural suave y viva con degradado y motitas simpáticas
function createCuteTexture(baseColorHex: string, highlightHex: string, detailType = 0): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColorHex;
  ctx.fillRect(0, 0, 128, 128);

  // Degradado suave y redondeado (kawaii plush feel)
  const grad = ctx.createRadialGradient(64, 40, 10, 64, 64, 70);
  grad.addColorStop(0, highlightHex);
  grad.addColorStop(1, 'transparent');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Lunares / motas tiernas en el lomo
  if (detailType === 1) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    const spots = [[32, 28, 8], [88, 34, 10], [60, 85, 7], [105, 75, 6]];
    spots.forEach(([x, y, r]) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

export const Monster3DCanvas: React.FC<Monster3DCanvasProps> = ({
  seed,
  diseaseType = 'VIRAL',
  rarity = 'COMMON',
  size = 'md',
  interactive = true,
  className = '',
  actionState = 'idle'
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const animFrameRef = useRef<number | null>(null);

  const dimensions = {
    sm: { w: 72, h: 72 },
    md: { w: 130, h: 130 },
    lg: { w: 190, h: 190 },
    xl: { w: 270, h: 270 }
  }[size];

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = dimensions.w;
    const height = dimensions.h;

    // 1. Escena y Cámara con perspectiva amable
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(0, 0.1, 5.8);

    // 2. Renderer con buena resolución y alpha
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 3. Luces cálidas y suaves (estilo figurita coleccionable / Nintendo / Tamagotchi)
    const ambientLight = new THREE.AmbientLight(0xfff7ed, 1.6);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffedd5, 1.7);
    keyLight.position.set(4, 7, 5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.9);
    fillLight.position.set(-4, -2, 4);
    scene.add(fillLight);

    const rng = pseudoRNG(seed || 'monster-cute-seed');

    // 4. Paleta de Colores Adorable, Vibrante y Pastel
    let bodyColorHex = '#38bdf8'; // Celeste pastel
    let highlightHex = '#bae6fd';
    let shadeColorHex = '#0284c7';
    let cheekColorHex = '#fb7185'; // Rubor rosado

    if (diseaseType === 'VIRAL') {
      // Tonos Frutilla / Fresa / Melocotón cute
      if (rng(10) > 0.5) {
        bodyColorHex = '#f43f5e'; // Rosa frambuesa vivo
        highlightHex = '#fda4af';
        shadeColorHex = '#be123c';
        cheekColorHex = '#f43f5e';
      } else {
        bodyColorHex = '#fb923c'; // Naranjita pastel / Mandarina
        highlightHex = '#fed7aa';
        shadeColorHex = '#c2410c';
        cheekColorHex = '#f43f5e';
      }
    } else if (diseaseType === 'BACTERIAL') {
      // Tonos Azul Cielo / Menta / Eléctrico cute
      if (rng(11) > 0.4) {
        bodyColorHex = '#06b6d4'; // Turquesa chicle
        highlightHex = '#a5f3fc';
        shadeColorHex = '#0e7490';
      } else {
        bodyColorHex = '#3b82f6'; // Azulito brillante
        highlightHex = '#93c5fd';
        shadeColorHex = '#1d4ed8';
      }
    } else {
      // FUNGAL: Lila / Morita / Uva pastel
      bodyColorHex = '#a855f7'; // Lavanda / Morado vivo
      highlightHex = '#e9d5ff';
      shadeColorHex = '#7e22ce';
    }

    const monsterRoot = new THREE.Group();
    scene.add(monsterRoot);

    const texture = createCuteTexture(bodyColorHex, highlightHex, Math.floor(rng(1) * 2));
    const monsterMat = new THREE.MeshToonMaterial({
      map: texture,
      color: new THREE.Color(bodyColorHex)
    });
    const limbsMat = new THREE.MeshToonMaterial({
      color: new THREE.Color(shadeColorHex)
    });
    const blushMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(cheekColorHex),
      transparent: true,
      opacity: 0.75
    });

    // 5. CABEZOTA REDONDEADA Y GORDITA (Chibi / Kawaii Style)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.42, 0);
    monsterRoot.add(headGroup);

    const headShape = Math.floor(rng(2) * 3);

    if (headShape === 0) {
      // Cabezota con mofletes rechonchos (tipo gomita / blob adorable)
      const geom = new THREE.SphereGeometry(1.2, 24, 24);
      geom.scale(1.15, 0.98, 1.05);
      const headMesh = new THREE.Mesh(geom, monsterMat);
      headGroup.add(headMesh);

      // Orejitas redondeadas tipo osito / gatito o pompitas
      [-0.65, 0.65].forEach((ox, i) => {
        const earGeom = new THREE.SphereGeometry(0.32, 16, 16);
        earGeom.scale(0.9, 1.1, 0.7);
        const ear = new THREE.Mesh(earGeom, monsterMat);
        ear.position.set(ox, 0.88, 0);
        ear.rotation.z = (i === 0 ? 0.35 : -0.35);

        // Centro rosa interior de la orejita
        const earInnerGeom = new THREE.SphereGeometry(0.18, 12, 12);
        const earInner = new THREE.Mesh(earInnerGeom, blushMat);
        earInner.position.set(ox * 0.96, 0.88, 0.12);
        headGroup.add(ear, earInner);
      });

    } else if (headShape === 1) {
      // Cabezota tipo gota suave con antenita con pompón brillante
      const geom = new THREE.SphereGeometry(1.2, 24, 24);
      geom.scale(1.08, 1.12, 1.0);
      const headMesh = new THREE.Mesh(geom, monsterMat);
      headGroup.add(headMesh);

      // Antenita simpática con bola luminosa arriba
      const stalkGeom = new THREE.CylinderGeometry(0.04, 0.05, 0.55, 8);
      stalkGeom.translate(0, 0.27, 0);
      const stalk = new THREE.Mesh(stalkGeom, limbsMat);
      stalk.position.set(0, 1.05, 0);
      stalk.rotation.z = 0.12;

      const bulbGeom = new THREE.SphereGeometry(0.2, 16, 16);
      const bulbMat = new THREE.MeshToonMaterial({ color: 0xfef08a });
      const bulb = new THREE.Mesh(bulbGeom, bulbMat);
      bulb.position.set(0.06, 1.6, 0);
      headGroup.add(stalk, bulb);

      // Aletitas o alitas enanas en las mejillas
      [-0.95, 0.95].forEach((fx, i) => {
        const finGeom = new THREE.SphereGeometry(0.24, 12, 12);
        finGeom.scale(1.4, 0.4, 0.8);
        const fin = new THREE.Mesh(finGeom, monsterMat);
        fin.position.set(fx, 0, 0);
        fin.rotation.z = (i === 0 ? 0.3 : -0.3);
        headGroup.add(fin);
      });

    } else {
      // Cabezota en forma de cápsula regordeta con cuernitos tiernos
      const geom = new THREE.CapsuleGeometry(0.85, 0.6, 16, 16);
      geom.scale(1.15, 1.0, 1.0);
      const headMesh = new THREE.Mesh(geom, monsterMat);
      headGroup.add(headMesh);

      // Cuernitos pequeños y romos (chibi horns)
      [-0.45, 0.45].forEach((hx, i) => {
        const hornGeom = new THREE.ConeGeometry(0.14, 0.4, 12);
        hornGeom.translate(0, 0.2, 0);
        const hornMat = new THREE.MeshToonMaterial({ color: 0xfef08a });
        const horn = new THREE.Mesh(hornGeom, hornMat);
        horn.position.set(hx, 0.88, 0.05);
        horn.rotation.z = (i === 0 ? 0.35 : -0.35);
        horn.rotation.x = -0.15;
        headGroup.add(horn);
      });
    }

    // 6. CARAS SUPER TIERNAS (Ojazos brillantes gigantes, mofletes sonrojados, boquita kawaii)
    const faceGroup = new THREE.Group();
    faceGroup.position.set(0, 0, 0.92);
    headGroup.add(faceGroup);

    // Mofletes sonrojados (Blush / Chibi cheeks) - ¡Imprescindible para el toque cute!
    [-0.55, 0.55].forEach((cx) => {
      const cheekGeom = new THREE.SphereGeometry(0.18, 12, 12);
      cheekGeom.scale(1.4, 0.65, 0.3);
      const cheek = new THREE.Mesh(cheekGeom, blushMat);
      cheek.position.set(cx, -0.05, 0.12);
      faceGroup.add(cheek);
    });

    const eyeStyle = Math.floor(rng(3) * 3); // 0: Dos ojazos gigantes anime con brillitos, 1: Cíclope tiernito redondito, 2: Ojitos felices cerrados en arco ^^

    if (eyeStyle === 0) {
      // Dos ojazos negros gigantes con múltiples brillos blancos (estilo kawaii)
      const eyeWhiteGeom = new THREE.SphereGeometry(0.26, 16, 16);
      eyeWhiteGeom.scale(1, 1.15, 0.45);
      const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

      const pupilGeom = new THREE.SphereGeometry(0.2, 16, 16);
      pupilGeom.scale(1, 1.15, 0.45);
      const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111827 });

      const shineBigGeom = new THREE.SphereGeometry(0.08, 12, 12);
      const shineSmallGeom = new THREE.SphereGeometry(0.04, 8, 8);
      const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

      [-0.32, 0.32].forEach((ex) => {
        const white = new THREE.Mesh(eyeWhiteGeom, eyeWhiteMat);
        white.position.set(ex, 0.18, 0.16);

        const pupil = new THREE.Mesh(pupilGeom, pupilMat);
        pupil.position.set(ex, 0.18, 0.22);

        // Brillo principal superior
        const shine1 = new THREE.Mesh(shineBigGeom, shineMat);
        shine1.position.set(ex + 0.06, 0.25, 0.28);

        // Brillo secundario inferior coqueto
        const shine2 = new THREE.Mesh(shineSmallGeom, shineMat);
        shine2.position.set(ex - 0.05, 0.12, 0.28);

        faceGroup.add(white, pupil, shine1, shine2);
      });

    } else if (eyeStyle === 1) {
      // Cíclope ultra adorable (Ojo gigante central con mirada brillante y pestañitas)
      const eyeWhiteGeom = new THREE.SphereGeometry(0.42, 20, 20);
      eyeWhiteGeom.scale(1.05, 1.1, 0.45);
      const eyeWhite = new THREE.Mesh(eyeWhiteGeom, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      eyeWhite.position.set(0, 0.2, 0.16);

      const pupilGeom = new THREE.SphereGeometry(0.3, 16, 16);
      pupilGeom.scale(1, 1.1, 0.45);
      const irisMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
      const pupil = new THREE.Mesh(pupilGeom, irisMat);
      pupil.position.set(0, 0.2, 0.23);

      // Gran reflejo de luz estrellado
      const shineBig = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      shineBig.position.set(0.09, 0.3, 0.32);

      const shineSmall = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      shineSmall.position.set(-0.08, 0.14, 0.32);

      faceGroup.add(eyeWhite, pupil, shineBig, shineSmall);

    } else {
      // Ojitos felices cerrados en arco sonriente (expresión "^ ^" hiper cute)
      const curveMat = new THREE.MeshBasicMaterial({ color: 0x1e1b4b });

      [-0.32, 0.32].forEach((ex) => {
        const eyeTorus = new THREE.TorusGeometry(0.16, 0.038, 8, 16, Math.PI);
        const happyEye = new THREE.Mesh(eyeTorus, curveMat);
        happyEye.position.set(ex, 0.2, 0.2);
        happyEye.rotation.z = Math.PI; // Arco hacia arriba ^^
        faceGroup.add(happyEye);
      });
    }

    // 7. BOQUITA KAWAII (Sonrisita dulce con colmillito asomando o boquita de gato :3)
    const mouthStyle = Math.floor(rng(4) * 3);
    const mouthGroup = new THREE.Group();
    mouthGroup.position.set(0, -0.15, 0.2);
    faceGroup.add(mouthGroup);

    if (mouthStyle === 0) {
      // Boquita abierta feliz en "D" con lengua rosita y un dientecito asomando
      const mouthShape = new THREE.SphereGeometry(0.18, 16, 16);
      mouthShape.scale(1.2, 0.9, 0.4);
      const mouthMat = new THREE.MeshBasicMaterial({ color: 0x4c0519 });
      const mouth = new THREE.Mesh(mouthShape, mouthMat);
      mouthGroup.add(mouth);

      // Lengua rosa chicle
      const tongueGeom = new THREE.SphereGeometry(0.11, 12, 12);
      tongueGeom.scale(1.1, 0.6, 0.3);
      const tongue = new THREE.Mesh(tongueGeom, new THREE.MeshBasicMaterial({ color: 0xf472b6 }));
      tongue.position.set(0, -0.06, 0.05);
      mouthGroup.add(tongue);

      // Colmillito blanco único chiquitín (cute fang / yaeba)
      const toothGeom = new THREE.ConeGeometry(0.035, 0.08, 4);
      toothGeom.rotateZ(Math.PI);
      const tooth = new THREE.Mesh(toothGeom, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      tooth.position.set(0.08, 0.06, 0.06);
      mouthGroup.add(tooth);

    } else if (mouthStyle === 1) {
      // Boquita en "w" / boquita de gatito o ardilla (:3)
      const lineMat = new THREE.MeshBasicMaterial({ color: 0x312e81 });
      [-0.06, 0.06].forEach((mx) => {
        const arc = new THREE.TorusGeometry(0.065, 0.025, 6, 12, Math.PI);
        const arcMesh = new THREE.Mesh(arc, lineMat);
        arcMesh.position.set(mx, 0, 0);
        arcMesh.rotation.z = Math.PI;
        mouthGroup.add(arcMesh);
      });

    } else {
      // Sonrisita discreta y dulce curvada
      const smileTorus = new THREE.TorusGeometry(0.14, 0.028, 6, 16, Math.PI * 0.7);
      const smile = new THREE.Mesh(smileTorus, new THREE.MeshBasicMaterial({ color: 0x1f2937 }));
      smile.rotation.z = Math.PI * 1.15;
      mouthGroup.add(smile);
    }

    // Naricita diminuta en botón
    const tinyNose = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x1f2937 })
    );
    tinyNose.position.set(0, 0.02, 0.22);
    faceGroup.add(tinyNose);

    // 8. CUERPECITO GORDINFLÓN, BRAZOS Y PIERNAS RECHONCHAS (Chibi Plush Body)
    const bodyGroup = new THREE.Group();
    bodyGroup.position.set(0, -0.7, 0);
    monsterRoot.add(bodyGroup);

    // Pancita redonda y regordeta con barriguita color crema/pastel
    const torsoGeom = new THREE.SphereGeometry(0.62, 20, 20);
    torsoGeom.scale(1.05, 0.95, 0.98);
    const torso = new THREE.Mesh(torsoGeom, monsterMat);
    bodyGroup.add(torso);

    // Parche de barriguita tierna (tummy patch en color pastel claro)
    const tummyGeom = new THREE.SphereGeometry(0.42, 16, 16);
    tummyGeom.scale(0.95, 1.05, 0.35);
    const tummyMat = new THREE.MeshToonMaterial({ color: new THREE.Color(highlightHex) });
    const tummy = new THREE.Mesh(tummyGeom, tummyMat);
    tummy.position.set(0, -0.05, 0.52);
    bodyGroup.add(tummy);

    // PIERNAS CORTITAS Y RECHONCHAS (Chibi Stubby Legs)
    const legLeftGroup = new THREE.Group();
    const legRightGroup = new THREE.Group();
    legLeftGroup.position.set(-0.28, -0.42, 0.05);
    legRightGroup.position.set(0.28, -0.42, 0.05);
    bodyGroup.add(legLeftGroup, legRightGroup);

    const buildCuteLeg = (legHolder: THREE.Group) => {
      // Piernita cónica y gordita
      const legGeom = new THREE.CapsuleGeometry(0.15, 0.26, 8, 12);
      const leg = new THREE.Mesh(legGeom, limbsMat);
      leg.position.set(0, -0.12, 0);
      legHolder.add(leg);

      // Pie rechonchito con huella redondeada
      const footGeom = new THREE.SphereGeometry(0.18, 12, 12);
      footGeom.scale(0.9, 0.65, 1.35);
      const foot = new THREE.Mesh(footGeom, limbsMat);
      foot.position.set(0, -0.32, 0.08);
      legHolder.add(foot);

      // Almohadilla rosa / paw pad en la suela si se levanta
      const padGeom = new THREE.SphereGeometry(0.08, 8, 8);
      padGeom.scale(1, 0.3, 1.2);
      const pad = new THREE.Mesh(padGeom, blushMat);
      pad.position.set(0, -0.36, 0.1);
      legHolder.add(pad);
    };

    buildCuteLeg(legLeftGroup);
    buildCuteLeg(legRightGroup);

    // BRAZOS CORTOS Y RECHONCHOS (Chibi Arms / Nubs)
    const armLeftGroup = new THREE.Group();
    const armRightGroup = new THREE.Group();
    armLeftGroup.position.set(-0.54, 0.08, 0.08);
    armRightGroup.position.set(0.54, 0.08, 0.08);
    bodyGroup.add(armLeftGroup, armRightGroup);

    const buildCuteArm = (armHolder: THREE.Group, isLeft: boolean) => {
      const dir = isLeft ? -1 : 1;

      // Bracito redondeado suave apuntando hacia adelante y abajo
      const armGeom = new THREE.CapsuleGeometry(0.13, 0.35, 8, 12);
      const arm = new THREE.Mesh(armGeom, limbsMat);
      arm.position.set(dir * 0.12, -0.16, 0.12);
      arm.rotation.z = dir * 0.45;
      arm.rotation.x = -0.35;
      armHolder.add(arm);

      // Manita con guantelete redondeado
      const handGeom = new THREE.SphereGeometry(0.14, 12, 12);
      const hand = new THREE.Mesh(handGeom, limbsMat);
      hand.position.set(dir * 0.22, -0.32, 0.22);
      armHolder.add(hand);
    };

    buildCuteArm(armLeftGroup, true);
    buildCuteArm(armRightGroup, false);

    // Colita rechoncha / pompón en la parte trasera
    const tailGeom = new THREE.SphereGeometry(0.18, 12, 12);
    const tail = new THREE.Mesh(tailGeom, monsterMat);
    tail.position.set(0, -0.22, -0.6);
    bodyGroup.add(tail);

    // Partículas / destellos mágicos y tiernos (estrellitas o burbujitas)
    let sparkles: THREE.Points | null = null;
    const pCount = 18;
    const pGeom = new THREE.BufferGeometry();
    const pPos = new Float32Array(pCount * 3);
    for (let p = 0; p < pCount; p++) {
      pPos[p * 3] = (rng(p + 100) - 0.5) * 3.0;
      pPos[p * 3 + 1] = 0.4 + (rng(p + 200) - 0.5) * 2.0;
      pPos[p * 3 + 2] = (rng(p + 300) - 0.5) * 1.5;
    }
    pGeom.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    sparkles = new THREE.Points(
      pGeom,
      new THREE.PointsMaterial({
        color: new THREE.Color(0xfef08a),
        size: 0.1,
        transparent: true,
        opacity: 0.8
      })
    );
    scene.add(sparkles);

    // 9. Interacción con el Ratón
    let mouseX = 0;
    let mouseY = 0;

    const handleMouseMove = (e: MouseEvent) => {
      if (!interactive) return;
      const rect = container.getBoundingClientRect();
      mouseX = ((e.clientX - rect.left) / width) * 2 - 1;
      mouseY = -(((e.clientY - rect.top) / height) * 2 - 1);
    };

    if (interactive) {
      container.addEventListener('mousemove', handleMouseMove);
    }

    // 10. Loop de Animación Amable (Bote simpático, parpadeo/balanceo y saludo con bracitos)
    let clock = new THREE.Clock();

    const animate = () => {
      animFrameRef.current = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Bote tierno y suave de peluche (bouncy idle)
      const bounce = Math.sin(t * 3.2);
      monsterRoot.position.y = bounce * 0.04;

      // Inclinación suave y tierna de cabeza (como una mascota curiosa)
      headGroup.rotation.z = Math.sin(t * 1.8) * 0.08;
      headGroup.rotation.x = Math.cos(t * 2.5) * 0.04;

      // Respiración de pancita
      torso.scale.x = 1.05 + Math.sin(t * 2.5) * 0.03;
      torso.scale.y = 0.95 + Math.cos(t * 2.5) * 0.025;

      // Saludo / balanceo coqueto de bracitos
      armLeftGroup.rotation.z = Math.sin(t * 3.2) * 0.15;
      armRightGroup.rotation.z = -Math.sin(t * 3.2) * 0.15;
      armLeftGroup.rotation.x = Math.cos(t * 3.2) * 0.12;
      armRightGroup.rotation.x = -Math.cos(t * 3.2) * 0.12;

      // Patitas dan saltitos leves coordinados
      legLeftGroup.position.y = -0.42 + (bounce > 0 ? bounce * 0.03 : 0);
      legRightGroup.position.y = -0.42 + (bounce < 0 ? -bounce * 0.03 : 0);

      // Meneo de colita
      tail.rotation.y = Math.sin(t * 6) * 0.25;

      if (interactive) {
        monsterRoot.rotation.y = THREE.MathUtils.lerp(monsterRoot.rotation.y, mouseX * 0.75, 0.08);
        monsterRoot.rotation.x = THREE.MathUtils.lerp(monsterRoot.rotation.x, -mouseY * 0.35, 0.08);
      } else {
        monsterRoot.rotation.y = Math.sin(t * 1.5) * 0.3;
      }

      // Animación de estrellitas/partículas
      if (sparkles) {
        sparkles.rotation.y = t * 0.12;
      }

      // Reacción de combate tierna
      if (actionState === 'attack') {
        monsterRoot.position.x = Math.sin(t * 22) * 0.25;
        headGroup.rotation.x = -0.25;
        armLeftGroup.rotation.x = -0.7;
        armRightGroup.rotation.x = -0.7;
      } else if (actionState === 'hit') {
        monsterRoot.position.x = (Math.random() - 0.5) * 0.2;
        headGroup.rotation.x = 0.3;
        armLeftGroup.rotation.z = -0.5;
        armRightGroup.rotation.z = 0.5;
      } else {
        headGroup.rotation.x = 0;
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (interactive) container.removeEventListener('mousemove', handleMouseMove);
      renderer.dispose();
      monsterMat.dispose();
      limbsMat.dispose();
      blushMat.dispose();
      texture.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [seed, diseaseType, rarity, dimensions.w, dimensions.h, interactive, actionState]);

  return (
    <div
      ref={containerRef}
      className={`relative inline-flex items-center justify-center overflow-hidden rounded-2xl cursor-grab active:cursor-grabbing select-none ${className}`}
      style={{ width: dimensions.w, height: dimensions.h }}
    />
  );
};
