import * as THREE from 'three';

/** 熔料流动条纹贴图（程序生成，无需外部资源） */
export function mergeTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, 32);
  for (let i = 0; i < 4; i++) {
    const x = (i * size) / 4;
    const grad = ctx.createLinearGradient(x, 0, x + size / 8, 0);
    grad.addColorStop(0, 'rgba(255,190,90,0)');
    grad.addColorStop(0.5, 'rgba(255,214,140,0.9)');
    grad.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, size / 8, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(6, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 地面网格贴图（车间地坪分缝） */
export function floorGridTexture(THREE_) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#151a1f';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#202832';
  ctx.lineWidth = 2;
  for (let i = 0; i <= size; i += size / 4) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = 4;
  return tex;
}