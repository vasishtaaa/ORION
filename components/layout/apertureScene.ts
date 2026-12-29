import {
  Scene,
  PerspectiveCamera,
  Group,
  Vector2,
  LatheGeometry,
  Mesh,
  ShaderMaterial,
  WebGLRenderer,
  DoubleSide,
} from "three";

// A rounded lens cross-section, turned around its optical axis.
function lens(radius: number, width: number, depth: number, shape: number) {
  const points = [];
  const curve = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), shape);
  for (let i = 0; i <= 72; i++) {
    const phi = (i / 72) * 2 * Math.PI;
    points.push(
      new Vector2(
        radius + width * curve(Math.cos(phi)),
        depth * curve(Math.sin(phi)),
      ),
    );
  }
  return new LatheGeometry(points, 256);
}
const vertexShader = `
varying vec3 vN, vP;
varying vec2 vUv;
void main(){
 vec4 p=modelViewMatrix*vec4(position,1.);
 vP=p.xyz; vN=normalMatrix*normal; vUv=uv;
 gl_Position=projectionMatrix*p;
}`;
const fragmentShader = `
varying vec3 vN, vP;
varying vec2 vUv;
uniform float warmth,lines,phase;
float strip(float d,float w){return exp(-abs(d)/w);}
void main(){
 vec3 n=normalize(vN),eye=normalize(-vP);
 vec3 r=reflect(-eye,n);
 float edge=pow(1.-abs(dot(eye,n)),3.);
 float u=vUv.x*6.2831853;
 float h=dot(r,normalize(vec3(.56,.9,.23)));
 float side=dot(r,normalize(vec3(-.8,.35,.36)));
 float f=h+.09*cos(3.*u+phase);
 float glow=.75*strip(f-.59,.24)+.15*strip(f+.23,.25);
 float light=1.6*strip(f-.55,.043)+1.1*strip(f-.36,.012)+.92*strip(f+.87,.035);
 float rim=strip(side-.76,.026)+.55*strip(side+.65,.061);
 float bounce=.5+.5*sin(4.*u-phase+vUv.y*4.);
 vec3 amber=vec3(1.,.52,.245),steel=vec3(.86,.92,1.);
 vec3 pigment=mix(steel,amber,warmth);
 vec3 color=vec3(.034,.037,.048)+pigment*(.034+glow*.45+light*.69+rim*.44);
 color+=amber*(.85*strip(h+.40,.08)*bounce+.45*edge);
 color+=vec3(1.,.86,.70)*pow(max(0.,light-.38),2.)*.58;
 color*=.68+.32*bounce;
 float Fresnel=pow(1.-abs(dot(eye,n)),5.);
 color+=mix(vec3(.6,.7,.9),vec3(1.,.70,.45),bounce)*Fresnel*.59;
 float v=vUv.y;
 float ribs=cos(6.2831853*v*lines);
 float angle=atan(sin(u+.12),cos(u+.12));
 if(lines>0.){
 color*=.67+.33*ribs;
 color+=pow(max(0.,ribs),14.)*.22*pigment*(.22+glow+edge);
 }
 float flute=pow(max(0.,cos(320.*angle)),16.);
 color+=.055*float(abs(v-.5)>.36)*flute;
 color+=pigment*.64*(strip(v-.28,.003)+strip(v-.72,.003));
 gl_FragColor=vec4(color,1.);
}`;

export function mount(host: HTMLElement) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  if (!gl) return () => {};
  const renderer = new WebGLRenderer({
    canvas,
    context: gl,
    antialias: true,
    alpha: true,
  });
  const camera = new PerspectiveCamera(34, 1, 0.1, 24);
  camera.position.z = 7.8;
  const scene = new Scene(),
    frame = new Group();
  scene.add(frame);
  const parts = [
    [1.89, 0.105, 0.24, 0.54, 0.9, 0, 0.93, 0.26],
    [1.65, 0.095, 0.24, 0.46, 0.2, 33, 0.74, -0.2],
    [1.4, 0.115, 0.26, 0.46, 0.82, 0, 0.47, -0.52],
    [1.15, 0.107, 0.26, 0.58, 0.31, 24, 0.28, -0.68],
    [0.943, 0.041, 0.16, 0.52, 1, 0, 0.16, -0.78],
  ];
  const rings = parts.map(([radius, width, depth, shape, warmth, lines]) => {
    const mat = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      side: DoubleSide,
      uniforms: {
        warmth: { value: warmth },
        lines: { value: lines },
        phase: { value: 0 },
      },
    });
    const ring = new Mesh(lens(radius, width, depth, shape), mat);
    frame.add(ring);
    return ring;
  });
  function resize() {
    const size = Math.min(
      1500,
      Math.ceil(host.clientWidth * Math.min(devicePixelRatio, 2)),
    );
    renderer.setSize(size, size, false);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();
  let playing = true,
    active = true,
    raf = 0,
    last = 0,
    t = 0,
    x = 0,
    y = 0,
    dx = 0,
    dy = 0;
  const move = (e: PointerEvent) => {
    dx = e.clientX / innerWidth - 0.5;
    dy = e.clientY / innerHeight - 0.5;
  };
  function draw(now: number) {
    raf = 0;
    if (!playing || !active || document.hidden) return;
    raf = requestAnimationFrame(draw);
    if (now - last < 32) return;
    t += Math.min(0.07, (now - last) / 1000);
    last = now;
    x += (dx - x) * 0.06;
    y += (dy - y) * 0.06;
    const scroll = Math.min(1, scrollY / innerHeight);
    frame.rotation.set(
      0.05 + y * 0.22 + scroll * 0.45,
      -0.14 + x * 0.36,
      0.51 + scroll * 0.65,
    );
    frame.position.y = scroll * 0.53;
    rings.forEach((ring, i) => {
      const motion = Math.sin(t * 0.28 + i * 0.53);
      ring.rotation.set(
        parts[i][6] + motion * 0.075,
        parts[i][7] + Math.cos(t * 0.31 + i) * 0.07,
        0.035 * Math.sin(t * 0.4 + i),
      );
      ring.material.uniforms.phase.value = t * 0.31 + i * 0.35;
    });
    renderer.render(scene, camera);
  }
  const resume = () => {
    if (!raf) draw(performance.now());
  };
  const toggle = (event: Event) => {
    playing = (event as CustomEvent<boolean>).detail;
    if (playing) resume();
  };
  host.addEventListener("art-motion", toggle);
  const io = new IntersectionObserver(([entry]) => {
    active = entry.isIntersecting;
    resume();
  });
  io.observe(host);
  document.addEventListener("visibilitychange", resume);
  window.addEventListener("pointermove", move, { passive: true });
  host.append(canvas);
  resume();
  return () => {
    active = false;
    host.removeEventListener("art-motion", toggle);
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    document.removeEventListener("visibilitychange", resume);
    window.removeEventListener("pointermove", move);
    rings.forEach((ring) => {
      ring.geometry.dispose();
      ring.material.dispose();
    });
    renderer.dispose();
    canvas.remove();
  };
}
