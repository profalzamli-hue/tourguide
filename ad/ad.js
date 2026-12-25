// The clouds of the photograph drift behind the two men. Without WebGL, with reduced motion or a data saver, the photograph stays still and nothing is lost.
const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches, img = document.getElementById('photo'), canvas = document.querySelector('canvas');
if (location.hash === '#poster' || location.hash === '#share') root.classList.add(location.hash.slice(1));

document.querySelector('.go').addEventListener('click', (e) => {
  if (still || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault(); root.classList.add('leave'); setTimeout(() => { location.href = e.target.href; }, 720);
});
addEventListener('pageshow', () => root.classList.remove('leave'));

const vertex = 'attribute vec2 p; varying vec2 v; void main() { v = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }';
const fragment = `precision highp float; varying vec2 v; uniform sampler2D photo, clouds, front; uniform float t; uniform vec2 part;
vec2 whole(vec2 u) { return vec2(part.x + u.x * part.y, u.y); }
// What is behind the men and the rock is filled in, so that drifting clouds never drag them along.
vec3 sky(vec2 u) { vec2 w = whole(u); return mix(texture2D(photo, u).rgb, texture2D(clouds, w).rgb, smoothstep(.02, .3, texture2D(front, w).r)); }
void main() {
  float near = smoothstep(.43, .86, v.y);
  vec2 w = whole(v), wave = vec2(sin(w.y * 21. + w.x * 5.), sin(w.x * 17. + w.y * 6.));
  vec2 flow = vec2(.012 + .036 * near + .006 * wave.x, .005 * wave.y - .004 * near) * smoothstep(.42, .5, v.y); flow.x /= part.y;
  float a = fract(t), b = fract(t + .5);
  vec3 c = mix(sky(v + flow * (a - .5)), sky(v + flow * (b - .5)), abs(1. - 2. * a));
  float show = (1. - smoothstep(.12, .75, texture2D(front, w).r)) * smoothstep(.42, .47, v.y);
  gl_FragColor = vec4(c * show, show);
}`;
const picture = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
async function drift() {
  if (still || navigator.connection?.saveData || root.className) return;
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false }); if (!gl) return;
  await img.decode(); const more = await Promise.all([picture('clouds.webp'), picture('front.webp')]);
  const program = gl.createProgram();
  for (const [kind, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) { const s = gl.createShader(kind); gl.shaderSource(s, code); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return; gl.attachShader(program, s); }
  gl.linkProgram(program); gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
  const at = (n) => gl.getUniformLocation(program, n);
  const load = (n, source) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source); };
  let shown = ''; const fresh = () => { if (img.currentSrc === shown) return; shown = img.currentSrc; load(0, img); const tall = /tall/.test(shown); gl.uniform2f(at('part'), tall ? .29053 : 0, tall ? .40674 : 1); };
  fresh(); load(1, more[0]); load(2, more[1]); ['photo', 'clouds', 'front'].forEach((n, i) => gl.uniform1i(at(n), i)); const time = at('t'); img.addEventListener('load', () => { size(); fresh(); });
  const size = () => { const r = Math.min(devicePixelRatio, 1.5), w = Math.min(1800, Math.round(canvas.clientWidth * r)); canvas.width = w; canvas.height = Math.round(w * canvas.clientHeight / canvas.clientWidth); gl.viewport(0, 0, canvas.width, canvas.height); };
  size(); addEventListener('resize', size); let last = 0;
  const draw = (now) => { requestAnimationFrame(draw); if (now - last < 30) return; last = now; gl.uniform1f(time, now / 15000); gl.drawArrays(gl.TRIANGLES, 0, 3); canvas.classList.add('on'); };
  requestAnimationFrame(draw);
}
drift().catch(() => {});
