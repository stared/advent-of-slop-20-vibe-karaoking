import * as T from 'three'

// Render the room once. The front pane refracts that image, using its mip
// levels for varying diffusion in the steam. Wiping only redraws the pane.
const fragmentShader = `
varying vec2 uv0;
uniform sampler2D room;
uniform sampler2D clearMask;
uniform vec2 size;
uniform vec2 mirror;
uniform float centerY;
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 id=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(id),hash(id+vec2(1,0)),f.x),mix(hash(id+vec2(0,1)),hash(id+1.),f.x),f.y);
}
vec3 bead(vec2 pos,float grid){
 vec2 p=pos*grid;
 vec2 id=floor(p);
 float seed=hash(id);
 vec2 center=vec2(hash(id+41.),hash(id+79.))*.62+.19;
 vec2 d=(fract(p)-center)/(.045+.125*pow(seed,4.));
 d.y*=1.-.33*seed;
 float r=length(d);
 return vec3(d,1.-smoothstep(.76,1.,r));
}
void main(){
 vec2 uv=uv0;
 vec2 asp=vec2(size.x/size.y,1.);
 vec2 p=uv*asp;
 float n=noise(p*8.)*.52+noise(p*24.)*.25+noise(p*56.)*.13+noise(p*170.)*.1;
 vec2 q=abs(uv-vec2(.5,centerY))-mirror;
 float rim=length(max(q,0.))+min(max(q.x,q.y),0.);
 float safeZone=smoothstep(-.12,-.025,rim);
 float variation=noise(p*3.4);
 float outside=safeZone*smoothstep(-.09,.12,rim+(n-.5)*.105+(variation-.45)*.26);

 float vapor=outside*clamp(.17+.62*n+.35*sin(p.x*8.+1.8+1.6*p.y),.08,1.);
 float wipe=texture2D(clearMask,uv).r;
 vapor*=1.-wipe;
 float grain=hash(floor(uv*size))-.5;
 vec3 a=bead(p,20.);
 vec3 b=bead(p+4.,60.);
 vec3 c=bead(p+6.,121.);
 vec3 drop=a.z>.01?a:b.z>.01?b:c;
 float wet=drop.z*outside*(1.-wipe)*smoothstep(.32,.68,n);
 vec2 shift=drop.xy*wet*.015/asp;
 vec2 coord=uv+shift+vapor*grain*.003;
 vec3 color=texture2D(room,coord,log2(max(1.,size.y*.006*vapor))*(1.-wet)).rgb;
 vec3 warm=vec3(.7,.74,.72);
 color=mix(color,warm,(.12+.14*n)*vapor*(1.-wet));
 color*=1.-wet*(.21+.53*drop.y);
 color+=warm*wet*3.*exp(-22.*dot(drop.xy-vec2(-.21,.51),drop.xy-vec2(-.21,.51)));
 color+=grain*vapor*.024;
 gl_FragColor=vec4(max(color,vec3(0.)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`

export function showerGlass(renderer: T.WebGLRenderer, main: HTMLElement) {
  const target = new T.WebGLRenderTarget(1, 1, {
    generateMipmaps: true,
    minFilter: T.LinearMipMapLinearFilter,
    samples: 2,
  })
  const mask = document.createElement('canvas')
  mask.width = mask.height = 768
  const brush = mask.getContext('2d')!
  const texture = new T.CanvasTexture(mask)
  const uniforms = {
    room: { value: target.texture },
    clearMask: { value: texture },
    size: { value: new T.Vector2() },
    mirror: { value: new T.Vector2() },
    centerY: { value: 0.556 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    fragmentShader,
    vertexShader: `
    varying vec2 uv0;
    void main(){ uv0=uv;gl_Position=vec4(position.xy,0.,1.); }`,
  })
  const pane = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  const flat = new T.OrthographicCamera()
  let fittings: T.Scene, view: T.Camera
  function draw() {
    renderer.setRenderTarget(null)
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.render(pane, flat)
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(fittings, view)
    renderer.autoClear = true
  }
  const canvas = renderer.domElement
  let previous: T.Vector2 | undefined
  let pending = 0
  function wipe(e: PointerEvent) {
    const bounds = main.getBoundingClientRect()
    const point = new T.Vector2(
      (e.clientX - bounds.left) / bounds.width,
      (e.clientY - bounds.top) / bounds.height,
    )
    const start = previous ?? point
    const steps = Math.ceil(start.distanceTo(point) * 90) + 1
    brush.setTransform((768 * bounds.height) / bounds.width, 0, 0, 768, 0, 0)
    for (let i = 1; i <= steps; i++) {
      const v = start.clone().lerp(point, i / steps)
      const x = (v.x * bounds.width) / bounds.height
      const ink = brush.createRadialGradient(x, v.y, 0.025, x, v.y, 0.067)
      ink.addColorStop(0, 'white')
      ink.addColorStop(1, 'transparent')
      brush.fillStyle = ink
      brush.fillRect(x - 0.07, v.y - 0.07, 0.14, 0.14)
    }
    previous = point
    if (!pending)
      pending = requestAnimationFrame(() => {
        pending = 0
        texture.needsUpdate = true
        draw()
      })
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    wipe(e)
  }
  canvas.onpointermove = (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) wipe(e)
  }
  canvas.onlostpointercapture = () => (previous = undefined)
  return {
    capture(scene: T.Scene, front: T.Scene, camera: T.Camera, portrait: boolean, short: boolean) {
      fittings = front
      view = camera
      renderer.getDrawingBufferSize(uniforms.size.value)
      target.setSize(uniforms.size.value.x, uniforms.size.value.y)
      uniforms.mirror.value.set(
        portrait ? 0.43 : short ? 0.38 : 0.345,
        portrait ? 0.365 : short ? 0.395 : 0.29,
      )
      uniforms.centerY.value = portrait ? 0.534 : short ? 0.49 : 0.556
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      draw()
    },
  }
}
