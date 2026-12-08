import * as THREE from "three";

/** Night driving: lamps that glow towards you, and the light they throw on the road. Drawn once per kind of vehicle, moving with it. */
interface Lamp { x: number; y: number; z: number; tail?: boolean }
const HEAD: Lamp[][] = [
  [{ x: 0.6, y: 0.87, z: 0 }, { x: -0.74, y: 0.66, z: 0, tail: true }],
  [0.58, -0.58].flatMap((z) => [{ x: 2.08, y: 0.66, z }, { x: -2.1, y: 0.73, z, tail: true }]),
  [{ x: 1.18, y: 0.69, z: 0 }, { x: -1.34, y: 0.7, z: 0.45, tail: true }, { x: -1.34, y: 0.7, z: -0.45, tail: true }],
  [0.9, -0.9].flatMap((z) => [{ x: 5.56, y: 0.72, z }, { x: -5.56, y: 0.8, z, tail: true }]),
];
const REACH = [[9, 2.6, 0.5], [15, 4.6, 0.75], [9, 3.2, 0.55], [17, 5.6, 0.8]]; // length and width of the pool in metres, and its strength

const VERT = `attribute vec2 aCorner; attribute float aSort; attribute float aMove; varying vec2 vC; varying float vSort; varying float vFade; varying float vMove; varying vec3 vTint; uniform float uPx;
void main(){ vC=aCorner; vSort=aSort; vFade=1.; vMove=aMove; vTint=vec3(1.); vec3 p=position;
#ifdef USE_INSTANCING_COLOR
vTint=instanceColor; vMove=1.;
#endif
mat4 m=modelMatrix*instanceMatrix;
if(aSort<.5) p.x-=aCorner.x*REACH*.7*(1.-aMove);
vec4 w=m*vec4(p,1.);
if(aSort<1.5) gl_Position=projectionMatrix*viewMatrix*w;
else { vec4 v=viewMatrix*w; v.xyz-=normalize(v.xyz)*.4; gl_Position=projectionMatrix*v;
  if(aSort<3.5) vFade=smoothstep(-.12,.45,dot(normalize(mat3(m)*vec3(aSort<2.5?1.:-1.,0.,0.)),normalize(cameraPosition-w.xyz)));
  float s=(aSort<2.5?.62:aSort<3.5?.42:1.5)*length(m[0].xyz); vec2 r=max(s*vec2(projectionMatrix[0][0],projectionMatrix[1][1]),vec2(uPx/(projectionMatrix[1][1]/projectionMatrix[0][0]),uPx)*2.2*gl_Position.w); gl_Position.xy+=aCorner*r; } }`;
const FRAG = `varying vec2 vC; varying float vSort; varying float vFade; varying float vMove; varying vec3 vTint; uniform float uNight; uniform float uPower;
void main(){ vec3 c; float i;
if(vSort<.5){ float w=.28+.72*vC.x; i=smoothstep(0.,.1,vC.x)*pow(1.-vC.x,1.5)*exp(-pow(vC.y/w,2.)*3.5)*uPower*mix(.55,1.,vMove); c=vec3(1.,.88,.64); }
else { float d=dot(vC,vC); if(d>1.) discard;
  if(vSort<1.5){ i=pow(1.-d,2.)*.19*mix(1.3,.6,vMove); c=vec3(1.,.09,.04); }
  else { i=(exp(-d*9.)+.28*pow(1.-d,2.))*vFade; c=vSort<2.5?vec3(1.,.95,.82):vSort<3.5?vec3(1.,.1,.05)*mix(1.25,.75,vMove):vTint*.8; } }
gl_FragColor=vec4(c*i*uNight,1.); }`;

const FLAT = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
export class Glow {
  readonly mesh: THREE.InstancedMesh; readonly move: THREE.InstancedBufferAttribute | null = null;
  /** Shares its positions with `on`, so it costs nothing to keep in step. `kind` is a vehicle, or null for a signal. */
  constructor(on: THREE.InstancedMesh, kind: number | null, night: { value: number }) {
    const pos: number[] = [], cor: number[] = [], sort: number[] = [], [len, wide, power] = REACH[kind ?? 0], n = on.instanceMatrix.count;
    const flare = (x: number, y: number, z: number, k: number) => { for (const [a, b] of FLAT) { pos.push(x, y, z); cor.push(a * 2 - 1, b * 2 - 1); sort.push(k); } };
    if (kind === null) flare(0, 0, 0, 4);
    else { const front = Math.max(...HEAD[kind].map((l) => l.x)), back = Math.min(...HEAD[kind].map((l) => l.x)); for (const [a, b] of FLAT) { pos.push(front + a * len, 0.07, -(b - 0.5) * wide); cor.push(a, b * 2 - 1); sort.push(0); } for (const [a, b] of FLAT) { pos.push(back - 0.5 + (a - 0.5) * 2.6, 0.06, -(b - 0.5) * Math.max(1.6, wide * 0.55)); cor.push(a * 2 - 1, b * 2 - 1); sort.push(1); } for (const l of HEAD[kind]) flare(l.x, l.y, l.z, l.tail ? 3 : 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aCorner", new THREE.Float32BufferAttribute(cor, 2)); g.setAttribute("aSort", new THREE.Float32BufferAttribute(sort, 1));
    if (kind !== null) { this.move = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); this.move.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aMove", this.move); }
    const px = { value: 0.002 }, size = new THREE.Vector2(), m = new THREE.ShaderMaterial({ vertexShader: VERT.replace("REACH", len.toFixed(1)), fragmentShader: FRAG, uniforms: { uNight: night, uPower: { value: power }, uPx: px }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -12 }); // screen blending: many lamps together never burn out to white
    this.mesh = new THREE.InstancedMesh(g, m, 1); this.mesh.instanceMatrix = on.instanceMatrix; if (kind === null) this.mesh.instanceColor = on.instanceColor; this.mesh.count = on.count; this.mesh.frustumCulled = false; this.mesh.renderOrder = 11; this.mesh.onBeforeRender = (r) => { px.value = 1 / Math.max(1, r.getDrawingBufferSize(size).y); };
  }
}
