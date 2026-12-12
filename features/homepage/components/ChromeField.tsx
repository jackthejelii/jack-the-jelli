"use client";

import { useEffect, useRef, useState } from "react";
import styles from "@/features/homepage/homepage.module.css";

/**
 * Liquid iridescent chrome, drawn by a small WebGL2 fragment shader.
 *
 * Domain-warped noise gives a height field; banding it produces the ribbons,
 * its screen-space gradient gives a normal, and a thin-film cosine palette on
 * that normal gives the oil-slick colour. Everything is procedural, so there
 * is no texture or video to download.
 *
 * Kept cheap on purpose: rendered at a reduced internal resolution, capped
 * device pixel ratio, and paused whenever it is off screen or the tab is
 * hidden. Without WebGL2 it falls back to a CSS gradient.
 */

const VERT = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 r;
uniform float t;
uniform vec2 m;
uniform float seed;
out vec4 o;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = rot * p * 2.02; a *= 0.5; }
  return v;
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * r) / r.y;
  p += m * 0.06;
  p *= 1.15;
  float tt = t * 0.6 + seed * 10.0;

  vec2 q = vec2(fbm(p * 1.3 + tt * 0.05), fbm(p * 1.3 + vec2(5.2, 1.3) - tt * 0.04));
  vec2 w = vec2(fbm(p * 1.5 + 2.2 * q + vec2(1.7, 9.2) + tt * 0.07),
                fbm(p * 1.5 + 2.2 * q + vec2(8.3, 2.8) - tt * 0.05));
  float h = fbm(p * 1.1 + 2.4 * w);

  // Ribbons: a banded copy of the height field.
  float b = sin(h * 16.0 + tt * 0.35);

  vec2 g = vec2(dFdx(b), dFdy(b)) * r.y * 0.03;
  vec3 n = normalize(vec3(-g, 1.0));
  float fres = 1.0 - n.z;

  // Thin-film interference palette.
  float film = h * 2.4 + fres * 2.2 + tt * 0.03;
  vec3 irid = 0.5 + 0.5 * cos(6.28318 * (film + vec3(0.0, 0.33, 0.67)));

  // Chrome: dark core, bright rims, white specular.
  float rim = smoothstep(0.05, 0.9, fres);
  vec3 col = pow(irid, vec3(1.6)) * (0.25 + 2.2 * rim);
  vec3 L = normalize(vec3(0.35, 0.55, 1.0));
  float spec = pow(max(dot(n, L), 0.0), 18.0) * (1.0 - rim * 0.6);
  col += vec3(0.95) * spec * smoothstep(0.2, 1.0, b);
  col = mix(col, vec3(0.95) + irid * 0.15, smoothstep(0.55, 0.98, b) * (1.0 - rim) * 0.85);

  // Black gaps between the ribbons, and a mask so the chrome pools centrally.
  float ribbon = smoothstep(-0.75, 0.1, b);
  float pool = smoothstep(0.26, 0.52, h);
  col *= ribbon * pool;

  // Vignette.
  vec2 uv = gl_FragCoord.xy / r;
  col *= smoothstep(1.25, 0.35, length(uv - 0.5) * 1.4);

  o = vec4(col, 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn(gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export default function ChromeField({
  seed = 0,
  className,
}: {
  seed?: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl2", {
      antialias: false,
      alpha: false,
      powerPreference: "low-power",
    });
    if (!gl) {
      setFallback(true);
      return;
    }

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    const program = gl.createProgram();
    if (!vs || !fs || !program) {
      setFallback(true);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setFallback(true);
      return;
    }
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const loc = gl.getAttribLocation(program, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uR = gl.getUniformLocation(program, "r");
    const uT = gl.getUniformLocation(program, "t");
    const uM = gl.getUniformLocation(program, "m");
    const uSeed = gl.getUniformLocation(program, "seed");
    gl.uniform1f(uSeed, seed);

    // Internal resolution: a fraction of the CSS size. The field is soft by
    // nature, so the upscale is invisible and the GPU cost drops ~2-3x.
    const SCALE = 0.85;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr * SCALE));
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr * SCALE));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.uniform2f(uR, w, h);
    };
    // Reduced motion: one still frame of the field, redrawn only on resize.
    // Still reads as liquid chrome, just not liquid (see app/globals.css).
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const drawStill = () => {
      gl.uniform1f(uT, 4);
      gl.uniform2f(uM, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const ro = new ResizeObserver(() => {
      resize();
      if (still) drawStill();
    });
    ro.observe(canvas);
    resize();
    if (still) {
      drawStill();
      return () => {
        ro.disconnect();
        gl.deleteProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        gl.deleteBuffer(buffer);
      };
    }

    // Pointer parallax, eased so the field drifts rather than snaps.
    const target = { x: 0, y: 0 };
    const mouse = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      target.x = (e.clientX / window.innerWidth - 0.5) * 2;
      target.y = -(e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    let visible = true;
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
    });
    io.observe(canvas);

    let raf = 0;
    const start = performance.now();
    const frame = (now: number) => {
      raf = 0;
      if (!visible || document.hidden) return;
      mouse.x += (target.x - mouse.x) * 0.04;
      mouse.y += (target.y - mouse.y) * 0.04;
      gl.uniform1f(uT, (now - start) / 1000);
      gl.uniform2f(uM, mouse.x, mouse.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      schedule();
    };
    function schedule() {
      if (!raf) raf = requestAnimationFrame(frame);
    }
    const onVisibility = () => {
      if (!document.hidden) schedule();
    };
    document.addEventListener("visibilitychange", onVisibility);
    schedule();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVisibility);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buffer);
    };
  }, [seed]);

  return (
    <div aria-hidden="true" className={className}>
      {fallback ? (
        <div className={styles.chromeFallback} />
      ) : (
        <canvas ref={canvasRef} className="block h-full w-full" />
      )}
    </div>
  );
}
