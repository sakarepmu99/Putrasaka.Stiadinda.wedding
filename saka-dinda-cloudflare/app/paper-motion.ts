// Positions are measured in sheet widths, with positive z toward the guest.
const vertexSource = `#version 300 es
layout(location=0) in vec2 position;
uniform float aspect, angle, bend, layer, stampWidth;
uniform vec2 hinge, inward;
uniform bool stamp, shadow, turning;
out vec2 uv;
out float tilt, height, edge, across;
void main() {
  if (turning) {
    uv = position;
    gl_Position = vec4(position * vec2(2.,-2.) + vec2(-1.,1.), 0., 1.);
    return;
  }
  vec2 size = vec2(1., aspect);
  vec2 center = vec2(.5, .453) * size;
  vec2 origin = hinge * size;
  vec2 point = stamp ? center : position * size;
  float reach = dot(center - origin, inward);
  float distanceIn = dot(point - origin, inward);
  float arc = bend * distanceIn / reach;
  tilt = angle + arc;

  // Integrate the tangent along the sheet to keep its length as it curls.
  float halfArc = arc * .5;
  float chord = distanceIn * (abs(halfArc) < .0001 ? 1. : sin(halfArc) / halfArc);
  vec2 paper = point + inward * (chord * cos(angle + halfArc) - distanceIn);
  float z = chord * sin(angle + halfArc);
  if (stamp) {
    vec2 local = (position - .5) * stampWidth;
    paper += vec2(local.x, local.y * cos(tilt) - layer * sin(tilt));
    z += local.y * sin(tilt) + layer * cos(tilt);
  }
  height = max(z, 0.);
  if (shadow && !stamp) {
    paper += vec2(.18, .32) * height;
    z = 0.;
  }
  float lens = 1. - z / (2.55 * max(aspect, 1.));
  vec2 clip = (paper / size - .5) * vec2(2., -2.);
  gl_Position = vec4(clip, 0., lens);
  uv = position;
  edge = 1. - distanceIn / reach;
  across = float(gl_VertexID % 2);

}`;

const fragmentSource = `#version 300 es
precision highp float;
uniform sampler2D surface;
uniform vec2 inward;
uniform bool stamp, shadow, turning;
uniform float layer, progress, aspect, cut;
in vec2 uv;
in float tilt, height, edge, across;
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
    // Contact is sharp at the crease, with a wider penumbra toward the lifted tip.
    float margin = min(across, 1. - across) * max(edge, .001);
    float density = .63 * exp(-height * 2.3) * smoothstep(0., .012 + height * .32, margin);
    density *= 1. - smoothstep(1.2, 1.82, tilt);
    if (stamp) density = texture(surface, uv).a * .48;
    color = vec4(.075,.009,.024,density);
    return;
  }
  vec4 texel = texture(surface, uv);
  vec3 normal = vec3(-inward * sin(tilt), cos(tilt));
  vec3 key = normalize(vec3(-.45,-.58,.82));
  float light = max(0.,dot(normal,key));
  float gloss = pow(max(0.,dot(normal,normalize(key + vec3(0.,0.,1.)))),22.);
  vec3 material = texel.rgb * (.54 + .66 * light);
  if (stamp) {
    if (layer < .015) material *= vec3(.56,.39,.32);
    else material += vec3(.19,.14,.09) * gloss * smoothstep(0., .4, tilt);
  } else {
    float path = uv.x * .55 + uv.y * .8 - progress * 1.8 + .25;
    float sheen = exp(-path * path * 145.) * smoothstep(.24,.78,texel.r);
    material += vec3(1.,.82,.58) * (.055 * gloss + .24 * sheen);
    float warmth = exp(-length((uv - vec2(.5,.453)) * vec2(6.,9.)));
    material += vec3(.52,.26,.09) * warmth * sin(clamp(progress,0.,1.) * 3.14159);
    if (cos(tilt) < 0.) material = mix(material,vec3(.35,.085,.13),.65);
  }
  color = vec4(material, texel.a);
}`;

const panels = [
  { hinge: [0,0], inward: [1,0], start: 1.67, duration: 1.58 },
  { hinge: [1,0], inward: [-1,0], start: 1.84, duration: 1.58 },
  { hinge: [0,1], inward: [0,-1], start: 1.16, duration: 1.95 },
  { hinge: [0,0], inward: [0,1], start: 0, duration: 2.22 },
];

// Trace the cut edges of the original photographed paper in UV coordinates.
function paperMesh() {
  const points: number[] = [];
  const strips: { first: number; count: number }[] = [];
  const upper = (x: number) => x < .06 ? x * 1.5 :
    x < .15 ? x + .03 : .18 + (x - .15) * .273 / .35;
  const lower = (x: number) => .89 - .874 * x;
  for (let panel = 0; panel < 4; panel++) {
    const first = points.length / 2;
    // Each pair spans a cross-section parallel to the hinge.
    if (panel === 2) points.push(0,1,1,1);
    for (let step = 0; step <= 100; step++) {
      const x = step / 200;
      if (panel < 2) {
        const side = panel === 0 ? x : 1 - x;
        points.push(side, upper(x), side, lower(x));
      } else {
        const y = panel === 2 ? lower(x) - .001 : upper(x) + .001;
        points.push(x, y, 1 - x, y);
      }
    }
    strips.push({ first, count: points.length / 2 - first });
  }
  strips.push({ first: points.length / 2, count: 4 });
  points.push(0,0,1,0,0,1,1,1);
  return { points: new Float32Array(points), strips };
}

export function preparePaper(canvas: HTMLCanvasElement, paper: HTMLImageElement, wax: HTMLImageElement) {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true, depth: false, premultipliedAlpha: true });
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
    hinge: location("hinge"), inward: location("inward"), stamp: location("stamp"),
    layer: location("layer"), shadow: location("shadow"), width: location("stampWidth"),
    progress: location("progress"), turning: location("turning"), cut: location("cut"),
  };
  const mesh = paperMesh();
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.points, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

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
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  function draw(seconds: number, width: number, height: number, cut?: number) {
    const ratio = Math.min(window.devicePixelRatio || 1, 2, 1500 / height);
    const w = Math.round(width * ratio);
    const h = Math.round(height * ratio);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0,0,w,h);
    }
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uniforms.aspect, height / width);
    gl.uniform1f(uniforms.width, Math.min(155, Math.max(90, width * .31)) / width);
    gl.uniform1i(uniforms.turning, cut === undefined ? 0 : 1);
    if (cut !== undefined) {
      gl.uniform1f(uniforms.cut, cut);
      gl.bindTexture(gl.TEXTURE_2D, surface);
      const quad = mesh.strips[4];
      gl.drawArrays(gl.TRIANGLE_STRIP, quad.first, quad.count);
      return;
    }
    gl.uniform1f(uniforms.progress, seconds / 2.7);
    gl.uniform1i(uniforms.stamp, 0);
    gl.bindTexture(gl.TEXTURE_2D, surface);
    panels.forEach(({ hinge, inward, start, duration }, index) => {
      const t = Math.max(0, Math.min(1, (seconds - start) / duration));
      if (t >= 1) return;
      const eased = t * t * (3 - 2 * t);
      const curve = Math.sin(eased * Math.PI);
      gl.uniform2fv(uniforms.hinge, hinge);
      gl.uniform2fv(uniforms.inward, inward);
      gl.uniform1f(uniforms.angle, eased * 1.84);
      gl.uniform1f(uniforms.bend, curve * (index === 3 ? .44 : .32));
      const strip = mesh.strips[index];
      if (t > 0) {
        gl.uniform1i(uniforms.shadow, 1);
        gl.drawArrays(gl.TRIANGLE_STRIP, strip.first, strip.count);
      }
      gl.uniform1i(uniforms.shadow, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, strip.first, strip.count);
      if (index === 3) {
        gl.bindTexture(gl.TEXTURE_2D, seal);
        gl.uniform1i(uniforms.stamp, 1);
        const stamp = mesh.strips[4];
        for (let step = 0; step <= 6; step++) {
          gl.uniform1i(uniforms.shadow, step === 0 ? 1 : 0);
          gl.uniform1f(uniforms.layer, step * .0026);
          gl.drawArrays(gl.TRIANGLE_STRIP, stamp.first, stamp.count);
        }
      }
    });
  }
  return {
    draw,
    dispose() {
      gl.deleteTexture(surface);
      gl.deleteTexture(seal);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
