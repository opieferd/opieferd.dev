// The three layers share one mesh. Rotate around the chip's vertical axis,
// then project with the same orthographic camera as the still render.
const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float tag;
uniform float progress;
out vec3 viewNormal;
out vec3 viewPosition;
out vec3 local;
flat out int material;
flat out float layer;
out float spread;

void main() {
  layer = floor(tag / 8.) - 1.;
  material = int(mod(tag, 8.));
  local = position / 10000.;
  float turn = smoothstep(0., 1., progress);
  float open = smoothstep(0., .48, progress);
  float close = smoothstep(.52, 1., progress);
  spread = open - close;
  float azimuth = -.6435011 + turn * 3.141593 + layer * spread * .155;
  float elevation = .604 - spread * .36 + close * .09;
  float ca = cos(azimuth), sa = sin(azimuth);
  float ce = cos(elevation), se = sin(elevation);
  mat3 orbit = mat3(ca, sa, 0., -sa, ca, 0., 0., 0., 1.);
  mat3 tilt = mat3(1., 0., 0., 0., se, -ce, 0., ce, se);
  mat3 camera = tilt * orbit;
  vec3 pos = local;
  pos.z += layer * (spread * .925 - close * .353);
  viewNormal = camera * normal;
  viewPosition = camera * pos;
  viewPosition.y += .083 * spread;
  float width = 6.8 + spread * .12 - close * .24;
  gl_Position = vec4(viewPosition.xy * 2. / vec2(width, width * .85), -viewPosition.z / 8., 1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec3 viewNormal;
in vec3 viewPosition;
in vec3 local;
flat in int material;
flat in float layer;
in float spread;
out vec4 color;

const vec3 finishes[7] = vec3[7](
  vec3(.49,.51,.55), vec3(.175,.184,.20), vec3(.112,.12,.135),
  vec3(.077,.083,.094), vec3(.84,.52,.14), vec3(.93,.665,.385), vec3(.30,.315,.34)
);

void main() {
  vec3 n = normalize(viewNormal);
  vec3 r = reflect(vec3(0., 0., -1.), n);
  vec3 base = finishes[material];
  // Broad softboxes across the top, with narrow highlights on beveled edges.
  vec3 light = normalize(vec3(-.7, .85, .5) - .12 * viewPosition);
  float diffuse = .68 + .47 * max(0., dot(n, light));
  float band = dot(r, normalize(vec3(-.42, .88, -.26) - .16 * viewPosition));
  float highlight = .66 * pow(max(band, 0.), 9.);
  highlight += .69 * smoothstep(.86, .995, abs(r.x + .05 * viewPosition.x));
  highlight += .48 * smoothstep(.88, 1., -r.y);
  float fresnel = pow(1. - max(0., n.z), 3.);
  float edge = smoothstep(1.18, 1.83, max(abs(local.x), abs(local.y)));
  float shade = layer > .5 ? 1. : mix(.34 + .38 * edge, .82, spread);
  if (layer < -.5 && local.z > -.6) shade *= .63;
  vec3 rgb = base * diffuse + (base + .11) * highlight + .13 * fresnel;
  if (material == 5) rgb = base * (.89 + .14 * diffuse) + vec3(.04,.07,.12) * highlight;
  color = vec4(rgb * shade, 1.);
}`;

function renderer(gl, data) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  // Interleaved Blender export: xyz (3 signed shorts), normal (3 signed
  // bytes), then layer * 8 + finish index (1 unsigned byte).
  gl.vertexAttribPointer(0, 3, gl.SHORT, false, 10, 0);
  gl.vertexAttribPointer(1, 3, gl.BYTE, true, 10, 6);
  gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, false, 10, 9);
  for (let i = 0; i < 3; i++) gl.enableVertexAttribArray(i);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  const progress = gl.getUniformLocation(program, 'progress');
  return value => {
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(progress, value);
    gl.drawArrays(gl.TRIANGLES, 0, data.byteLength / 10);
  };
}

const stage = document.querySelector('.scroll-stage');
const main = stage.querySelector('main');
const canvas = stage.querySelector('canvas');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
let draw;
let frame = 0;
let distance = 0;
let pinLength = 0;
let current = 0;
let last = 0;

function update(now) {
  frame = 0;
  const goal = Math.min(1, Math.max(0, scrollY / distance));
  const delta = now - last;
  last = now;
  current += (goal - current) * (1 - Math.exp(-Math.min(delta, 54) / 45));
  if (Math.abs(goal - current) < .0005) current = goal;
  else requestFrame();
  draw(current);
  canvas.parentElement.style.setProperty('--render', Math.min(1, current * 10));
}

function requestFrame() {
  if (!frame) frame = requestAnimationFrame(update);
}

function alignAnchors() {
  // Include the remaining sticky travel in the browser's fragment navigation.
  const remaining = Math.min(pinLength, Math.max(0, distance - scrollY));
  stage.style.setProperty('--anchor-shift', -remaining + 'px');
}

function onScroll() {
  if ((scrollY >= distance && current === 1) || (scrollY <= 0 && current === 0)) return;
  alignAnchors();
  requestFrame();
}

function resize() {
  const width = Math.min(1080, Math.round(canvas.clientWidth * Math.max(1.5, devicePixelRatio)));
  canvas.width = width;
  canvas.height = Math.round(width * .85);
  pinLength = stage.offsetHeight - main.offsetHeight;
  distance = stage.offsetTop + pinLength;
  alignAnchors();
  current = Math.min(1, Math.max(0, scrollY / distance));
  requestFrame();
}

function configure() {
  const enabled = Boolean(motion.matches && draw);
  if (stage.classList.contains('animated') === enabled) return;
  // Preserve the reader's position if the model finishes loading at a deep
  // link or if the motion preference changes partway through the page.
  const top = main.getBoundingClientRect().top;
  stage.classList.toggle('animated', enabled);
  if (top <= 0) {
    const end = stage.offsetTop + stage.offsetHeight - main.offsetHeight;
    window.scrollTo({ top: end - top, behavior: 'instant' });
  }
  if (enabled) {
    resize();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', resize);
  } else {
    removeEventListener('scroll', onScroll);
    removeEventListener('resize', resize);
    cancelAnimationFrame(frame);
    frame = 0;
  }
}

async function init() {
  if (!motion.matches || !window.DecompressionStream) return;
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) return;
  const response = await fetch('assets/processor.bin');
  if (!response.ok) return;
  const bytes = response.body.pipeThrough(new DecompressionStream('gzip'));
  const data = await new Response(bytes).arrayBuffer();
  if (gl.isContextLost()) return;
  draw = renderer(gl, data);
  configure();
}

canvas.addEventListener('webglcontextlost', () => {
  draw = null;
  configure();
});
motion.addEventListener('change', () => draw ? configure() : init().catch(configure));
init().catch(configure);
