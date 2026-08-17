/**
 * BitWeaver — CRT Post-Processing Renderer
 * 
 * Takes the kernel's framebuffer and renders it through a WebGL shader
 * pipeline that simulates a CRT display:
 *   - Barrel distortion (screen curvature)
 *   - Scanlines (horizontal dark bands)
 *   - Aperture grille (RGB subpixel mask)
 *   - Phosphor glow (bloom on bright pixels)
 *   - Chromatic aberration (color fringing at edges)
 *   - Vignette (darkening at corners)
 *   - Slight flicker & noise (authentic CRT feel)
 * 
 * The effect is inspired by Quantel Paintbox displays and broadcast
 * CRT monitors of the 1980s-90s — warm, slightly uncanny, alive.
 */

import { SCREEN_W, SCREEN_H } from "../kernel/types.js";

/** Vertex shader — full-screen quad. */
const VERTEX_SHADER = `
attribute vec2 a_position;
attribute vec2 a_texCoord;
varying vec2 v_texCoord;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_texCoord = a_texCoord;
}
`;

/**
 * Fragment shader — the CRT magic. Applies barrel distortion,
 * scanlines, aperture grille, chromatic aberration, vignette,
 * phosphor glow, and noise.
 */
const FRAGMENT_SHADER = `
precision highp float;

varying vec2 v_texCoord;

uniform sampler2D u_texture;
uniform vec2 u_resolution;
uniform float u_time;
uniform float u_curvature;
uniform float u_scanlineIntensity;
uniform float u_apertureIntensity;
uniform float u_chromaticAberration;
uniform float u_vignetteIntensity;
uniform float u_glowIntensity;
uniform float u_noiseAmount;

// Barrel distortion: push coordinates outward from center to simulate
// a curved CRT screen.
vec2 barrelDistortion(vec2 coord, float amt) {
  vec2 cc = coord - 0.5;
  float dist = dot(cc, cc) * amt;
  return coord + cc * dist;
}

// Generate scanline pattern.
float scanline(vec2 uv, float time) {
  float scan = sin(uv.y * u_resolution.y * 1.5 + time * 2.0) * 0.5 + 0.5;
  return 1.0 - (scan * u_scanlineIntensity);
}

// Aperture grille pattern (RGB vertical stripes).
vec3 apertureGrille(vec2 uv) {
  float x = uv.x * u_resolution.x * 3.0;
  float r = smoothstep(0.0, 0.5, fract(x));
  float g = smoothstep(0.0, 0.5, fract(x + 0.333));
  float b = smoothstep(0.0, 0.5, fract(x + 0.666));
  return vec3(r, g, b) * u_apertureIntensity + vec3(1.0 - u_apertureIntensity);
}

// Pseudo-random for noise.
float rand(vec2 co) {
  return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec2 uv = v_texCoord;

  // Apply barrel distortion.
  uv = barrelDistortion(uv, u_curvature);

  // Discard pixels outside the screen after distortion.
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    gl_FragColor = vec4(0.02, 0.02, 0.03, 1.0);
    return;
  }

  // Chromatic aberration: sample R, G, B at slightly offset positions.
  vec2 offset = (uv - 0.5) * u_chromaticAberration;
  float r = texture2D(u_texture, uv + offset).r;
  float g = texture2D(u_texture, uv).g;
  float b = texture2D(u_texture, uv - offset).b;
  vec3 color = vec3(r, g, b);

  // Scanlines.
  float scan = scanline(uv, u_time);
  color *= scan;

  // Aperture grille.
  color *= apertureGrille(uv);

  // Phosphor glow: bright areas bleed slightly.
  vec3 glow = color * u_glowIntensity;
  float brightness = dot(color, vec3(0.299, 0.587, 0.114));
  color += glow * smoothstep(0.4, 1.0, brightness);

  // Vignette.
  vec2 vuv = uv * 2.0 - 1.0;
  float vignette = 1.0 - dot(vuv, vuv) * u_vignetteIntensity;
  color *= max(vignette, 0.0);

  // Noise.
  float noise = rand(uv + fract(u_time)) * u_noiseAmount;
  color += noise - u_noiseAmount * 0.5;

  // Subtle flicker.
  float flicker = 1.0 + sin(u_time * 60.0) * 0.005;
  color *= flicker;

  // Slight warm tint (CRT phosphors were slightly warm).
  color *= vec3(1.02, 1.0, 0.97);

  // Gamma correction for CRT-like response.
  color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));

  gl_FragColor = vec4(color, 1.0);
}
`;

/** CRT effect parameters. */
export interface CRTParams {
  curvature: number;
  scanlineIntensity: number;
  apertureIntensity: number;
  chromaticAberration: number;
  vignetteIntensity: number;
  glowIntensity: number;
  noiseAmount: number;
}

/** Default CRT parameters — balanced for a warm retro look. */
export const DEFAULT_CRT_PARAMS: CRTParams = {
  curvature: 0.06,
  scanlineIntensity: 0.12,
  apertureIntensity: 0.15,
  chromaticAberration: 0.002,
  vignetteIntensity: 0.25,
  glowIntensity: 0.3,
  noiseAmount: 0.04,
};

/**
 * CRT Renderer. Manages a WebGL context and applies the CRT shader
 * when rendering the kernel's framebuffer.
 */
export class CRTRenderer {
  private gl: WebGLRenderingContext;
  private program: WebGLProgram;
  private texture: WebGLTexture;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private params: CRTParams;
  private startTime: number;

  constructor(canvas: HTMLCanvasElement, params: Partial<CRTParams> = {}) {
    this.params = { ...DEFAULT_CRT_PARAMS, ...params };
    this.startTime = performance.now();

    const gl = canvas.getContext("webgl", {
      antialias: false,
      alpha: false,
      preserveDrawingBuffer: false,
    });
    if (!gl) throw new Error("WebGL not available");
    this.gl = gl;

    // Compile shaders and link program.
    const vs = this.compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = this.compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    this.program = this.linkProgram(vs, fs);

    // Cache uniform locations.
    const uniformNames = [
      "u_texture", "u_resolution", "u_time",
      "u_curvature", "u_scanlineIntensity", "u_apertureIntensity",
      "u_chromaticAberration", "u_vignetteIntensity",
      "u_glowIntensity", "u_noiseAmount",
    ];
    for (const name of uniformNames) {
      this.uniforms[name] = gl.getUniformLocation(this.program, name);
    }

    // Set up geometry — a full-screen quad.
    this.setupQuad();

    // Create the texture for the framebuffer.
    this.texture = this.createTexture();
  }

  /**
   * Render the indexed-color framebuffer through the CRT shader.
   * @param framebuffer  The kernel's framebuffer (palette indices)
   * @param palette     The palette colors (Uint32Array of 0xRRGGBB)
   */
  render(framebuffer: Uint8Array, palette: Uint32Array): void {
    const gl = this.gl;

    // Convert indexed framebuffer to RGBA for the texture.
    const rgba = new Uint8Array(SCREEN_W * SCREEN_H * 4);
    for (let i = 0; i < framebuffer.length; i++) {
      const color = palette[framebuffer[i]];
      const off = i * 4;
      rgba[off] = (color >> 16) & 0xff;
      rgba[off + 1] = (color >> 8) & 0xff;
      rgba[off + 2] = color & 0xff;
      rgba[off + 3] = 255;
    }

    // Upload to texture.
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(
      gl.TEXTURE_2D, 0, gl.RGBA,
      SCREEN_W, SCREEN_H, 0,
      gl.RGBA, gl.UNSIGNED_BYTE, rgba,
    );

    // Set uniforms.
    const time = (performance.now() - this.startTime) / 1000;
    gl.uniform1f(this.uniforms.u_time, time);
    gl.uniform2f(this.uniforms.u_resolution, gl.canvas.width, gl.canvas.height);
    gl.uniform1f(this.uniforms.u_curvature, this.params.curvature);
    gl.uniform1f(this.uniforms.u_scanlineIntensity, this.params.scanlineIntensity);
    gl.uniform1f(this.uniforms.u_apertureIntensity, this.params.apertureIntensity);
    gl.uniform1f(this.uniforms.u_chromaticAberration, this.params.chromaticAberration);
    gl.uniform1f(this.uniforms.u_vignetteIntensity, this.params.vignetteIntensity);
    gl.uniform1f(this.uniforms.u_glowIntensity, this.params.glowIntensity);
    gl.uniform1f(this.uniforms.u_noiseAmount, this.params.noiseAmount);

    // Draw.
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** Update a CRT parameter at runtime. */
  setParam<K extends keyof CRTParams>(key: K, value: CRTParams[K]): void {
    this.params[key] = value;
  }

  /** Resize the GL viewport. */
  resize(width: number, height: number): void {
    this.gl.viewport(0, 0, width, height);
  }

  // ── WebGL Helpers ───────────────────────────────────────────────

  private compileShader(type: number, source: string): WebGLShader {
    const gl = this.gl;
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`Shader compile error: ${info}`);
    }
    return shader;
  }

  private linkProgram(vs: WebGLShader, fs: WebGLShader): WebGLProgram {
    const gl = this.gl;
    const program = gl.createProgram()!;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error(`Program link error: ${info}`);
    }
    gl.useProgram(program);
    return program;
  }

  private setupQuad(): void {
    const gl = this.gl;

    // Positions (clip space) and texture coordinates.
    const vertices = new Float32Array([
      // x,    y,    u,   v
      -1,  1,   0, 0,
      -1, -1,   0, 1,
       1,  1,   1, 0,
       1, -1,   1, 1,
    ]);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(this.program, "a_position");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0);

    const texLoc = gl.getAttribLocation(this.program, "a_texCoord");
    gl.enableVertexAttribArray(texLoc);
    gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 16, 8);
  }

  private createTexture(): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return tex;
  }
}
