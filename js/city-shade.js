// Мека сянка в ъглите между стените и при земята. Използва дълбочината на вече
// нарисувания от MapLibre кадастър, преди да се добавят моделите на забележителностите.
const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  uv = 0.5 * p + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

// Две срещуположни проби на равна стена дават противоположни наклони и се компенсират.
// Във вдлъбнатина сборът е положителен. Големите скокове в дълбочината са от далечни
// сгради и не бива да дават сянка. Завъртаме пробите на всеки пиксел срещу ивици.
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform highp sampler2D depth;
uniform float focus;
uniform float clip;
uniform float radius;
out float occlusion;

float slope(vec2 p, float z, float distancePx) {
  float d = texture(depth, p).r;
  float dz = (z - d) * focus / max(gl_DepthRange.far * clip - d, 0.00001);
  return dz * inversesqrt(distancePx * distancePx + dz * dz)
    * (1.0 - smoothstep(radius * 1.8, radius * 6.0, abs(dz)));
}

void main() {
  vec2 pixel = 1.0 / vec2(textureSize(depth, 0));
  vec2 center = (floor(uv / pixel) + 0.5) * pixel;
  float z = texture(depth, center).r;
  if (z >= 1.0) { occlusion = 0.25; return; }
  float noise = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.005838))));
  float shade = 0.0;
  for (int i = 0; i < 12; ++i) {
    float a = float(i) * 2.4 + noise * 3.14159;
    float r = (float(i) + noise) / 12.0;
    vec2 offset = round(vec2(cos(a), sin(a)) * (1.0 + r * r * radius));
    float l = length(offset);
    vec2 stepPx = offset * pixel;
    float bend = slope(center + stepPx, z, l) + slope(center - stepPx, z, l);
    shade += clamp(bend - 0.04, -0.30, 1.0);
  }
  occlusion = 0.25 + clamp(shade * 0.062, -0.12, 0.42);
}`;

// Усредняваме само засенчването. Така текстът и ръбовете на картата остават резки.
// Нулата в едноканалната маска е 64/255, за да има място и за изсветляване.
const soften = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D shade;
out vec4 color;
void main() {
  vec2 pixel = 1.0 / vec2(textureSize(shade, 0));
  vec2 stepPx = pixel * 0.69;
  float average = texture(shade, uv + stepPx).r + texture(shade, uv - stepPx).r
    + texture(shade, uv + vec2(stepPx.x, -stepPx.y)).r
    + texture(shade, uv + vec2(-stepPx.x, stepPx.y)).r;
  float alpha = average * 0.25 - 64.0 / 255.0;
  vec3 tint = alpha > 0.0 ? vec3(0.14, 0.19, 0.26) : vec3(1.0);
  color = vec4(tint * abs(alpha), abs(alpha));
}`;

function compile(gl, sourceCode) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, sourceCode]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

// Дълбочината е в същия формат като на картата. Маската иска само по един байт на пиксел.
function target(gl, depth) {
  const buffer = gl.createFramebuffer();
  const texture = gl.createTexture();
  const filter = depth ? gl.NEAREST : gl.LINEAR;
  const attachment = depth ? gl.DEPTH_STENCIL_ATTACHMENT : gl.COLOR_ATTACHMENT0;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindTexture(gl.TEXTURE_2D, null);
  let width, height, ready;
  return {
    buffer, texture,
    resize(w, h) {
      if (width === w && height === h) return ready;
      width = w;
      height = h;
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, buffer);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (depth) gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH24_STENCIL8, w, h, 0, gl.DEPTH_STENCIL, gl.UNSIGNED_INT_24_8, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, null);
      gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, attachment, gl.TEXTURE_2D, texture, 0);
      ready = gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, null);
      return ready;
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteFramebuffer(buffer);
    },
  };
}

function prepare(gl) {
  const program = compile(gl, fragment);
  if (!program) return null;
  const blend = compile(gl, soften);
  if (!blend) {
    gl.deleteProgram(program);
    return null;
  }
  const depth = target(gl, true), mask = target(gl, false);
  const uniform = (name) => gl.getUniformLocation(program, name);
  const focus = uniform('focus'), clip = uniform('clip'), radius = uniform('radius');

  return {
    render({ nearZ, farZ, fov }, ratio, zoom) {
      gl.activeTexture(gl.TEXTURE0);
      const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
      if (!width || !height) return;
      // На телефон изчисляваме сянката веднъж на CSS пиксел. На голям монитор
      // ограничаваме маската до около 2 млн. пиксела. Картата запазва резолюцията си.
      const scale = Math.max(1, ratio, Math.sqrt(width * height / (1920 * 1080)));
      const mw = Math.max(1, Math.round(width / scale)), mh = Math.max(1, Math.round(height / scale));
      if (!depth.resize(width, height) || !mask.resize(mw, mh)) return;
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, depth.buffer);
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, mask.buffer);
      gl.bindTexture(gl.TEXTURE_2D, depth.texture);
      gl.viewport(0, 0, mw, mh);
      gl.useProgram(program);
      gl.uniform1f(focus, height / (2 * Math.tan(fov / 2)));
      gl.uniform1f(clip, farZ / (farZ - nearZ));
      gl.uniform1f(radius, ratio * Math.min(24, 10 * 2 ** (zoom - 16.5)));
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disable(gl.BLEND);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.bindTexture(gl.TEXTURE_2D, mask.texture);
      gl.useProgram(blend);
      gl.enable(gl.BLEND);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindTexture(gl.TEXTURE_2D, null);
    },
    dispose() {
      depth.dispose();
      mask.dispose();
      gl.deleteProgram(program);
      gl.deleteProgram(blend);
    },
  };
}

export function cityShade(map, minzoom) {
  let pass;
  return {
    id: 'context-shade', type: 'custom', renderingMode: '3d', minzoom,
    onAdd(_, gl) {
      if (gl.blitFramebuffer && gl.getParameter(gl.DEPTH_BITS) === 24 && gl.getParameter(gl.STENCIL_BITS) === 8) pass = prepare(gl);
    },
    render(gl, args) {
      if (!pass || map.getZoom() < minzoom || !map.getLayer('context') || map.getLayoutProperty('context', 'visibility') === 'none') return;
      pass.render(args, map.getPixelRatio(), map.getZoom());
    },
    onRemove() { pass?.dispose(); pass = null; },
  };
}
