import * as T from 'three';
import { COAST_EAST_M, type EnvironmentSample, type Rgb } from './environment';

const skyVertex = /* glsl */`
varying vec3 vDirection;
void main() {
  vDirection = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position.z = gl_Position.w * 0.99999;
}`;
const skyFragment = /* glsl */`
varying vec3 vDirection;
uniform vec3 uTop, uHorizon, uSunColor, uSun;
uniform float uNight, uTime, uDetail;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float clouds(vec2 p) {
  float v = noise(p)*0.62;
  if (uDetail > 1.0) v += noise(p*2.03+17.0)*0.25;
  if (uDetail > 2.0) v += noise(p*4.07-9.0)*0.13;
  return v;
}
void main() {
  vec3 d = normalize(vDirection);
  float altitude = max(d.y,0.0);
  float up = smoothstep(-0.025,0.52,altitude);
  vec3 color = mix(uHorizon,uTop,up);
  float facingSun = pow(max(dot(normalize(vec3(d.x,0.0,d.z)),normalize(vec3(uSun.x,0.0,uSun.z))),0.0),7.0);
  float lastLight = 1.0-smoothstep(0.0,0.9,uNight);
  color += uSunColor*facingSun*exp(-altitude*8.0)*0.36*lastLight;
  float sunDot = dot(d,uSun);
  float disk = smoothstep(cos(0.014),cos(0.011),sunDot);
  float halo = pow(max(sunDot,0.0),180.0)*0.34;
  color += uSunColor*(disk*2.8+halo)*lastLight;
  // Broad wisps on a fixed virtual cloud layer; movement uses simulation time only.
  vec2 cloudUv = d.xz/(max(d.y,0.04)+0.19)*3.5 + vec2(uTime*0.0007,0.0);
  float cloud = smoothstep(0.37,0.69,clouds(cloudUv));
  cloud *= smoothstep(0.015,0.14,altitude)*(1.0-smoothstep(0.72,0.99,altitude));
  vec3 cloudShade = mix(vec3(0.18,0.12,0.16),vec3(0.016,0.024,0.046),uNight);
  vec3 cloudRim = mix(vec3(1.0,0.38,0.20),vec3(0.06,0.09,0.15),uNight);
  vec3 cloudColor = mix(cloudShade,cloudRim,clamp(facingSun*0.67+(1.0-cloud)*0.25,0.0,1.0));
  color = mix(color,cloudColor,cloud*0.86);
  // Fixed angular star cells: no random values or textures during rendering.
  vec2 stellar = vec2(atan(d.z,d.x)*0.15915494,asin(clamp(d.y,-1.0,1.0))*0.31830989)*vec2(1500.0,1000.0);
  float star = (1.0-smoothstep(0.025,0.105,length(fract(stellar)-0.5)))*step(0.994,hash(floor(stellar)));
  color += vec3(0.63,0.75,1.0)*star*uNight*(1.0-cloud)*smoothstep(0.02,0.16,altitude)*1.9;
  vec3 moon = normalize(vec3(0.36,0.48,-0.8));
  float moonDisk = smoothstep(cos(0.014),cos(0.0115),dot(d,moon));
  float moonCut = smoothstep(cos(0.013),cos(0.012),dot(d,normalize(moon+vec3(0.009,0.004,0.0))));
  color += vec3(0.66,0.76,1.0)*max(0.0,moonDisk-moonCut*0.88)*uNight*(1.0-cloud*0.8);
  color += vec3(0.06,0.09,0.18)*pow(max(dot(d,moon),0.0),250.0)*uNight;
  gl_FragColor = vec4(max(color,vec3(0.0)),1.0);
  #include <colorspace_fragment>
}`;

const waterVertex = /* glsl */`
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix*vec4(position,1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
const waterFragment = /* glsl */`
varying vec3 vWorld;
uniform vec3 uCamera, uSun, uSunColor, uHorizon, uFog;
uniform float uNight, uTime;
void main() {
  vec2 p = vWorld.xz;
  float ripple = sin(p.x*0.058+p.y*0.027+uTime*0.75);
  float crossed = sin(p.y*0.095-p.x*0.018-uTime*0.52);
  vec3 normal = normalize(vec3(ripple*0.055+crossed*0.022,1.0,crossed*0.035));
  vec3 viewDirection = normalize(uCamera-vWorld);
  float fresnel = pow(1.0-max(dot(normal,viewDirection),0.0),4.0);
  vec3 deep = mix(vec3(0.018,0.073,0.105),vec3(0.0025,0.011,0.025),uNight);
  vec3 color = mix(deep,uHorizon*0.48,fresnel);
  vec3 halfVector = normalize(viewDirection+uSun);
  float sun = pow(max(dot(normal,halfVector),0.0),180.0);
  float broad = pow(max(dot(normal,halfVector),0.0),18.0)*0.10;
  color += uSunColor*(sun*3.0+broad)*(1.0-uNight)*smoothstep(-0.04,0.02,uSun.y);
  // Warm/cool reflected shoreline lights, deliberately stylised rather than a second render pass.
  float coastal = exp(-max(0.0,${COAST_EAST_M.toFixed(1)}-p.x)/1050.0);
  float streetReflection = pow(0.5+0.5*sin(p.y*0.037+sin(p.y*0.005)*3.0+ripple*0.35),20.0);
  color += mix(vec3(0.65,0.22,0.035),vec3(0.10,0.39,0.52),step(0.5,sin(p.y*0.003)))*streetReflection*coastal*uNight*0.42;
  color += vec3(0.03,0.065,0.08)*pow(0.5+0.5*crossed,12.0)*(1.0-uNight)*0.3;
  float distanceToCamera = length(uCamera-vWorld);
  color = mix(color,uFog,1.0-exp(-distanceToCamera*0.000055));
  gl_FragColor = vec4(color,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Original procedural sky and water. Two draw calls, no reflection passes or network assets. */
export class SkyWater {
  private readonly skyMaterial: T.ShaderMaterial;
  private readonly waterMaterial: T.ShaderMaterial;
  private readonly sky: T.Mesh<T.SphereGeometry,T.ShaderMaterial>;
  private readonly water: T.Mesh<T.PlaneGeometry,T.ShaderMaterial>;
  private readonly sun = new T.Vector3();
  constructor(private readonly scene: T.Scene) {
    this.skyMaterial = new T.ShaderMaterial({
      vertexShader:skyVertex,fragmentShader:skyFragment,side:T.BackSide,
      depthWrite:false,depthTest:false,toneMapped:false,
      uniforms:{uTop:{value:new T.Color()},uHorizon:{value:new T.Color()},uSunColor:{value:new T.Color()},
        uSun:{value:new T.Vector3()},uNight:{value:0},uTime:{value:0},uDetail:{value:2}},
    });
    this.sky = new T.Mesh(new T.SphereGeometry(26000,32,16),this.skyMaterial);
    this.sky.frustumCulled = false;this.sky.renderOrder=-1000;
    this.waterMaterial = new T.ShaderMaterial({
      vertexShader:waterVertex,fragmentShader:waterFragment,toneMapped:true,
      uniforms:{uCamera:{value:new T.Vector3()},uSun:{value:new T.Vector3()},uSunColor:{value:new T.Color()},
        uHorizon:{value:new T.Color()},uFog:{value:new T.Color()},uNight:{value:0},uTime:{value:0}},
    });
    this.water = new T.Mesh(new T.PlaneGeometry(40000,60000),this.waterMaterial);
    this.water.rotation.x=-Math.PI/2;this.water.position.set(COAST_EAST_M-20000,0.3,0);
    this.water.frustumCulled=false;
    scene.add(this.sky,this.water);
  }
  update(env:EnvironmentSample,simTimeS:number,cameraPosition:T.Vector3):void {
    this.sky.position.copy(cameraPosition);
    this.water.position.z=Math.round(cameraPosition.z/1000)*1000;
    this.sun.set(-0.6,env.sunElevation,-0.8).normalize();
    const color=(material:T.ShaderMaterial,name:string,rgb:Rgb)=>(material.uniforms[name]!.value as T.Color).setRGB(rgb[0],rgb[1],rgb[2]);
    for(const material of [this.skyMaterial,this.waterMaterial]) {
      material.uniforms.uSun!.value.copy(this.sun);material.uniforms.uNight!.value=env.night;
      material.uniforms.uTime!.value=simTimeS;
      color(material,'uHorizon',env.skyHorizon);color(material,'uSunColor',env.sunColor);
    }
    color(this.skyMaterial,'uTop',env.skyTop);color(this.waterMaterial,'uFog',env.fogColor);
    this.waterMaterial.uniforms.uCamera!.value.copy(cameraPosition);
  }
  setQuality(profile:'low'|'medium'|'high'):void {
    this.skyMaterial.uniforms.uDetail!.value=profile==='low'?1:profile==='high'?3:2;
  }
  dispose():void {
    this.scene.remove(this.sky,this.water);
    this.sky.geometry.dispose();this.water.geometry.dispose();
    this.skyMaterial.dispose();this.waterMaterial.dispose();
  }
}
