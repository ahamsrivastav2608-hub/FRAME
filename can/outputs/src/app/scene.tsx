"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

export default function Scene() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      return; // no WebGL: page still works
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
    camera.position.set(0, 2, 12);

    const size = 90;
    const positions = new Float32Array(size * size * 3);
    for (let i = 0; i < size * size; i++) {
      positions[i * 3] = ((i % size) - size / 2) * 0.4;
      positions[i * 3 + 2] = (Math.floor(i / size) - size / 2) * 0.4;
    }
    const waveGeo = new THREE.BufferGeometry();
    waveGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const waveMat = new THREE.PointsMaterial({ color: 0xff5a1f, size: 0.05 });
    const wave = new THREE.Points(waveGeo, waveMat);
    wave.position.y = -3;

    const knotGeo = new THREE.TorusKnotGeometry(2.2, 0.55, 140, 18);
    const knotMat = new THREE.MeshBasicMaterial({ color: 0x8b5cff, wireframe: true, transparent: true, opacity: 0.22 });
    const knot = new THREE.Mesh(knotGeo, knotMat);
    knot.position.set(4, 1, 0);
    scene.add(wave, knot);

    const mouse = { x: 0, y: 0 };
    const move = (e: PointerEvent) => {
      mouse.x = e.clientX / window.innerWidth - 0.5;
      mouse.y = e.clientY / window.innerHeight - 0.5;
    };
    const resize = () => {
      renderer.setSize(window.innerWidth, window.innerHeight);
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
    };
    const draw = (time: number) => {
      const t = time / 1000;
      const p = waveGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        p.setY(i, Math.sin(p.getX(i) * 0.6 + t) * 0.5 + Math.cos(p.getZ(i) * 0.5 + t * 0.8) * 0.5);
      }
      p.needsUpdate = true;
      const scroll = window.scrollY / 600;
      knot.rotation.set(t * 0.15 + scroll, t * 0.2 + scroll, 0);
      wave.rotation.y = scroll * 0.3;
      camera.position.x += (mouse.x * 3 - camera.position.x) * 0.04;
      camera.position.y += (2 - mouse.y * 2 - camera.position.y) * 0.04;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) draw(0);
    else renderer.setAnimationLoop(draw);

    return () => {
      renderer.setAnimationLoop(null);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
      waveGeo.dispose();
      waveMat.dispose();
      knotGeo.dispose();
      knotMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={host} className="scene" aria-hidden="true" />;
}
