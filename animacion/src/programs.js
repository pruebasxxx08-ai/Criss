// Programas de render: 'test' (pruebas del rig) y 'film' (la animación completa).
import * as THREE from 'three';
import { Character, loadImage, imageToCanvas } from './rig.js';
import { DEG } from './util.js';
import { createFilm } from './film.js';
import { createLab } from './lab.js';

async function testProgram({ renderer, post, W, H, opts }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87b8e8);
  const cam = new THREE.PerspectiveCamera(35, W / H, 1, 2000);
  const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x6b5a45, 1.4);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2dd, 2.6);
  sun.position.set(40, 80, 60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 300;
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
  scene.add(sun);
  const ground = new THREE.Mesh(new THREE.BoxGeometry(96, 16, 96), new THREE.MeshStandardMaterial({ color: 0x5a9b3c, roughness: 0.9 }));
  ground.position.y = -8; ground.receiveShadow = true; scene.add(ground);

  const img = await loadImage('assets/skin.png');
  const ch = new Character({ skinCanvas: imageToCanvas(img), slim: true, name: 'hero' });
  scene.add(ch.group);

  const mode = opts.mode || 'turn';
  return {
    render(t) {
      ch.setTime(t);
      if (mode === 'turn') {
        const a = t * 60 * DEG;
        cam.position.set(Math.sin(a) * 70, 22, Math.cos(a) * 70);
        cam.lookAt(0, 16, 0);
        ch.setPose({ root: {}, armR: [-20 + 10 * Math.sin(t * 3), 0, -8], armL: [15, 0, 8], elbowR: 30, elbowL: 10, legR: [10], legL: [-10], kneeR: 5, kneeL: 15, head: [5 * Math.sin(t * 2), 15 * Math.sin(t), 0] });
        ch.setBuff(opts.buff || 0);
      } else if (mode === 'face') {
        const a = (opts.angle || 0) * DEG;
        cam.position.set(Math.sin(a) * 26, 29, Math.cos(a) * 26);
        cam.lookAt(0, 28, 0);
        ch.setPose({ root: {} });
      }
      post.setScene(scene, cam);
      cam.aspect = W / H; cam.updateProjectionMatrix();
      post.render();
    },
  };
}

export const programs = {
  test: { create: testProgram },
  film: { create: createFilm },
  lab: { create: createLab },
};
