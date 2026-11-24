import * as THREE from 'three';

export interface BottleLabelDesign {
  name: string;
  subtitle: string;
  variant: 'colkina' | 'elipso';
  accentColor: string;
  abvText: string;
  maxAnisotropy: number;
}

export function createBottleLabelTexture(design: BottleLabelDesign): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  const isDarkLabel = design.variant === 'elipso';

  // Base artisanal paper background
  ctx.fillStyle = isDarkLabel ? '#171513' : '#F4EFE6';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle paper fibers
  for (let i = 0; i < 2400; i++) {
    const x = (i * 197) % canvas.width;
    const y = (i * 313) % canvas.height;
    ctx.fillStyle = isDarkLabel
      ? i % 2 === 0
        ? 'rgba(255,255,255,0.03)'
        : 'rgba(0,0,0,0.2)'
      : i % 2 === 0
        ? 'rgba(120,90,60,0.04)'
        : 'rgba(255,255,255,0.25)';
    ctx.fillRect(x, y, 2, 1);
  }

  // Outer foil border
  ctx.strokeStyle = isDarkLabel ? '#C89B54' : '#9A5B25';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

  ctx.strokeStyle = isDarkLabel ? 'rgba(200,155,84,0.35)' : 'rgba(154,91,37,0.3)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(48, 48, canvas.width - 96, canvas.height - 96);

  const cx = canvas.width / 2;

  if (design.variant === 'colkina') {
    // Minimalist geometric bear emblem
    ctx.save();
    ctx.translate(cx, 200);
    ctx.strokeStyle = '#9A5B25';
    ctx.fillStyle = 'rgba(154, 91, 37, 0.14)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-110, 45);
    ctx.lineTo(-95, -25);
    ctx.lineTo(-40, -55);
    ctx.lineTo(35, -52);
    ctx.lineTo(75, -35);
    ctx.lineTo(105, -22);
    ctx.lineTo(118, 0);
    ctx.lineTo(95, 18);
    ctx.lineTo(70, 12);
    ctx.lineTo(55, 55);
    ctx.lineTo(30, 55);
    ctx.lineTo(25, 18);
    ctx.lineTo(-28, 18);
    ctx.lineTo(-35, 55);
    ctx.lineTo(-65, 55);
    ctx.lineTo(-75, 25);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Geometric facet lines
    ctx.beginPath();
    ctx.moveTo(-40, -55);
    ctx.lineTo(-10, 18);
    ctx.lineTo(35, -52);
    ctx.moveTo(-95, -25);
    ctx.lineTo(-10, 18);
    ctx.moveTo(75, -35);
    ctx.lineTo(55, 12);
    ctx.stroke();
    ctx.restore();
  } else {
    // Elipso nocturnal horizon & crescent moon emblem
    ctx.save();
    ctx.translate(cx, 195);
    ctx.strokeStyle = '#D4A860';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      const yBase = 10 + i * 11;
      ctx.moveTo(-140, yBase);
      ctx.bezierCurveTo(-50, yBase - 24, 40, yBase + 22, 140, yBase - 6);
      ctx.stroke();
    }
    // Crescent moon
    ctx.fillStyle = '#D4A860';
    ctx.beginPath();
    ctx.arc(65, -45, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#171513';
    ctx.beginPath();
    ctx.arc(74, -49, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Brand micro-kicker
  ctx.fillStyle = isDarkLabel ? '#C89B54' : '#7C4A1E';
  ctx.font = '600 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('A BEARS BATCH · NEDERLAND', cx, 108);

  // Main bottle name
  ctx.fillStyle = isDarkLabel ? '#F7F1E5' : '#1E1916';
  ctx.font = '700 84px Georgia, serif';
  ctx.fillText(design.name.toUpperCase(), cx, 368);

  // Subtitle
  ctx.fillStyle = isDarkLabel ? '#D6CFC2' : '#4A4139';
  ctx.font = 'italic 30px Georgia, serif';
  const sub = design.subtitle.trim() || 'Small Batch Craft Whiskey';
  ctx.fillText(sub.slice(0, 44), cx, 430);

  // Hairline rule
  ctx.strokeStyle = isDarkLabel ? 'rgba(200,155,84,0.45)' : 'rgba(154,91,37,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 190, 480);
  ctx.lineTo(cx + 190, 480);
  ctx.stroke();

  // Technical footer
  ctx.fillStyle = isDarkLabel ? '#B8AE9E' : '#6A5E52';
  ctx.font = '500 22px monospace';
  ctx.fillText(`${design.abvText} · 700 ML · GENUMMERDE BATCH`, cx, 550);

  ctx.font = '500 18px sans-serif';
  ctx.fillText('AMBACHTELIJK GEDISTILLEERD & GERIJPT OP EIKEN', cx, 610);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = design.maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createStoneBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 4000; i++) {
    const x = (i * 73) % 256;
    const y = (i * 151) % 256;
    const v = 100 + ((i * 37) % 60);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
  grad.addColorStop(0, 'rgba(15, 12, 10, 0.72)');
  grad.addColorStop(0.5, 'rgba(15, 12, 10, 0.32)');
  grad.addColorStop(1, 'rgba(15, 12, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}
