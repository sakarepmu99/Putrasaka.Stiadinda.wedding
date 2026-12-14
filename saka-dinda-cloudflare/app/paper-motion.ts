// Time in seconds. Animation is sampled at display refresh, never advanced per frame.
export const lidDuration = 1.86;
const vertexSource = `#version 300 es
layout(location=0) in vec3 vertex;
uniform float aspect, angle, bend, twist, layer, stampWidth, stampHeight;
uniform bool stamp, shadow, turning;
out vec2 uv;
out float tilt, height, edge, light, gloss;
void main() {
  vec2 position = vertex.xy;
  uv = position;
  if (turning) {
    gl_Position = vec4(position * vec2(2.,-2.) + vec2(-1.,1.), 0., 1.);
    return;
  }
  // The curled paper is a family of circular arcs. Their length is constant
  // and the left edge releases slightly before the right.
  vec2 size = vec2(1., aspect);
  vec2 q = stamp ? vec2(.5,.453) : position;
  float reach = q.y / .453;
  float arc = reach * (bend + twist * (.5-q.x));
  float halfArc = arc * .5;
  float chord = q.y * aspect * (abs(halfArc) < .0001 ? 1. : sin(halfArc) / halfArc);
  tilt = angle + arc;
  vec2 paper = vec2(q.x, chord * cos(angle + halfArc));
  float z = chord * sin(angle + halfArc);
  if (stamp) {
    // The seal is rigid and tangent to the tip, with a raised wax edge.
    vec2 local = (position - .5) * vec2(stampWidth,stampHeight);
    if (shadow) local += vec2(.006,.016);
    paper += vec2(local.x, local.y * cos(tilt) - layer * sin(tilt));
    z += local.y * sin(tilt) + layer * cos(tilt);
  }
  height = max(z, 0.);
  if (shadow && !stamp) {
    paper += vec2(.12, .29) * height;
    z = 0.;
  }
  float lens = 1. - z / (3.25 * max(aspect, 1.));
  vec2 clip = (paper / size - .5) * vec2(2., -2.);
  gl_Position = vec4(clip, 0., lens);
  edge = vertex.z;
  light = max(0., .49*sin(tilt) + .793*cos(tilt));
  gloss = pow(max(0., .259*sin(tilt)+.947*cos(tilt)),28.);
}`;

const fragmentSource = `#version 300 es
precision highp float;
uniform sampler2D surface;
uniform bool stamp, shadow, turning;
uniform float layer, progress, aspect, cut;
in vec2 uv;
in float tilt, height, edge, light, gloss;
out vec4 color;

// Invert the cylindrical bend at the diagonal crease. The flat portion stays
// in the DOM so the couple's names retain their exact type and spacing.
vec4 turnPage() {
  vec2 size = vec2(1., aspect);
  vec2 axis = vec2(1., .29 / aspect);
  float slope = length(axis);
  vec2 normal = axis / slope;
  float distanceToEdge = (uv.x + .29 * uv.y - cut) / slope;
  float radius = .083;
  float along = distanceToEdge + radius;
  if (distanceToEdge > 0.) {
    float shadowStrength = .53 * exp(-distanceToEdge * 17.) * smoothstep(-.19, .05, cut);
    return vec4(.09, .016, .027, shadowStrength);
  }

  float angle = asin(clamp(along / radius, 0., 1.));
  float arcLength = radius * (3.141593 - angle) - min(along, 0.);
  vec2 back = uv + normal * (arcLength - along) / size;
  float margin = min((1. - back.x), (1. - back.y) * aspect);
  if (margin < 0.) {
    // The free corner has not reached this point on the front of the card.
    float shade = .34 * exp(26. * margin) * smoothstep(.0,.14,1.29-cut);
    return vec4(.14,.02,.03,shade);
  }

  vec3 sampleColor = texture(surface, back).rgb;
  float fiber = sampleColor.r - sampleColor.g;
  vec3 ivory = vec3(.92, .806, .65) + .27 * (fiber - .25);
  float petals = smoothstep(.19,.8,sampleColor.g);
  vec3 lining = mix(ivory, sampleColor * vec3(1.,.92,.84), .48 * petals);
  float foil = 1. - smoothstep(.0006,.0025,abs(margin - .016));
  lining = mix(lining, vec3(.74,.51,.25), foil * .9);
  float light = .82 + .25 * sin(angle * 2.55) - .23 * pow(sin(angle), 5.);
  return vec4(lining * light,1.);
}
void main() {
  if (turning) {
    color = turnPage();
    return;
  }
  if (shadow) {
    // Contact shadow spreads and fades as the flap leaves the pocket.
    float margin = edge;
    float density = .63 * exp(-height * 2.7) * smoothstep(0.,.009 + height * .26, margin);
    density *= 1. - smoothstep(.88, 1.58, tilt);
    if (stamp) density = texture(surface, uv).a * .46;
    color = vec4(.075,.009,.024,density);
    return;
  }
  vec4 texel = texture(surface, uv);
  vec3 material = texel.rgb * (.44 + .71 * light);
  if (stamp) {
    if (layer < .013) material *= vec3(.61,.42,.34);
    else material += vec3(.21,.14,.085) * gloss * smoothstep(0., .27, tilt);
  } else {
    float path = uv.x * .55 + uv.y * .8 - progress * 1.7 + .24;
    float sheen = exp(-path * path * 92.) * smoothstep(.22,.65,texel.r);
    material += vec3(1.,.82,.58) * (.048 * gloss + .21 * sheen);
    material *= 1. - .35 * smoothstep(.96,1.62,tilt);
  }
  // Feather just the silhouette instead of multisampling the whole screen.
  float coverage = smoothstep(0., max(.0007,fwidth(edge)), edge);
  color = vec4(material, stamp ? texel.a : coverage);
}`;

// Photographed gold seam sampled from the original 900 x 1350 texture.
// A continuous grid lets the tip roll before the hinge gathers speed.
function paperMesh() {
  const points: number[] = [];
  const heights = [0,.047,.089,.127,.1585,.1875,.2156,.243,.2696,.2963,.3222,.3504,.377,.4022,.4304,.4541];
  const rows = 36;
  for (let row=0; row<rows; row++) {
    if (row) points.push(1,0,0,0,0,0);
    for (let i=0; i<=30; i++) {
      const x = i/30;
      const y = heights[Math.min(i,30-i)];
      points.push(x, y*row/rows, y*(rows-row)/rows, x, y*(row+1)/rows, y*(rows-row-1)/rows);
    }
  }
  const quad = points.length / 3;
  points.push(0,0,0,1,0,0,0,1,0,1,1,0);
  return { points: new Float32Array(points), quad };
}

export function preparePaper(canvas: HTMLCanvasElement, paper: HTMLImageElement, wax: HTMLImageElement) {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false, premultipliedAlpha: true });
  if (!context) return null;
  const gl = context;
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]] as const) {
    const shader = gl.createShader(type);
    if (!shader) { gl.deleteProgram(program); return null; }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const location = (name: string) => gl.getUniformLocation(program, name);
  const uniforms = {
    angle: location("angle"), bend: location("bend"), aspect: location("aspect"),
    twist: location("twist"), stampHeight: location("stampHeight"), stamp: location("stamp"),
    layer: location("layer"), shadow: location("shadow"), width: location("stampWidth"),
    progress: location("progress"), turning: location("turning"), cut: location("cut"),
  };
  const mesh = paperMesh();
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.points, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  function texture(image: HTMLImageElement) {
    const map = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    return map;
  }
  const surface = texture(paper);
  const seal = texture(wax);
  const sealAspect = wax.naturalHeight / wax.naturalWidth;
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  function draw(seconds: number, width: number, height: number, cut?: number) {
    const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(900000 / (width * height)));
    const w = Math.round(width * ratio);
    const h = Math.round(height * ratio);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0,0,w,h);
    }
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (cut === undefined && seconds >= lidDuration) return;
    gl.uniform1f(uniforms.aspect, height / width);
    const stampSize = height <= 540 ? Math.min(.28 * width, .27 * height) : Math.min(155, Math.max(90, width * .31));
    gl.uniform1f(uniforms.width, stampSize / width);
    gl.uniform1f(uniforms.stampHeight, stampSize * sealAspect / width);
    gl.uniform1i(uniforms.turning, cut === undefined ? 0 : 1);
    if (cut !== undefined) {
      gl.uniform1f(uniforms.cut, cut);
      gl.bindTexture(gl.TEXTURE_2D, surface);
      gl.drawArrays(gl.TRIANGLE_STRIP, mesh.quad, 4);
      return;
    }

    const t = Math.min(1, Math.max(0, seconds / lidDuration));
    const eased = t * t * (3 - 2 * t);
    const flex = Math.sin(Math.PI * eased);
    const release = Math.sin(Math.PI * Math.min(1, t / .58)) ** 2;
    gl.uniform1f(uniforms.progress, t);
    gl.uniform1f(uniforms.angle, 1.92 * eased - .17 * flex);
    gl.uniform1f(uniforms.bend, .34 * release + .18 * flex);
    gl.uniform1f(uniforms.twist, .55 * release + .16 * flex);
    gl.uniform1i(uniforms.stamp, 0);
    gl.bindTexture(gl.TEXTURE_2D, surface);
    gl.uniform1i(uniforms.shadow, 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, mesh.quad);
    gl.uniform1i(uniforms.shadow, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, mesh.quad);
    gl.bindTexture(gl.TEXTURE_2D, seal);
    gl.uniform1i(uniforms.stamp, 1);
    for (let step = 0; step <= 4; step++) {
      gl.uniform1i(uniforms.shadow, step === 0 ? 1 : 0);
      gl.uniform1f(uniforms.layer, step * .00385);
      gl.drawArrays(gl.TRIANGLE_STRIP, mesh.quad, 4);
    }
    if (seconds === 0) gl.flush();
  }
  return {
    ready: () => !gl.isContextLost(),
    draw,
    dispose() {
      gl.deleteTexture(surface);
      gl.deleteTexture(seal);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
