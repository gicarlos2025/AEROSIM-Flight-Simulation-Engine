import * as T from 'three';
import { terrainHeight } from '../core/contracts';
import type { EnvironmentSample } from './environment';
import { generateCityLayout, type CityQuality } from './city-layout';

/** Original regional coastal city: instances, procedural facades and emissive streets. */
export class CityScenery {
  private readonly group = new T.Group();
  private quality: CityQuality = 'medium';
  private readonly facades = new T.MeshStandardMaterial({color:0xb6b4a6,roughness:0.84,metalness:0.05});
  private readonly asphalt = new T.MeshStandardMaterial({color:0x26333b,roughness:1});
  private readonly lights = { value:0 };
  private readonly roadMaterial = new T.PointsMaterial({size:5.5,color:0xffc26c,vertexColors:true,sizeAttenuation:true,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  private readonly roofMaterial = new T.MeshBasicMaterial({color:0x73d7ed,toneMapped:false,transparent:true,opacity:0,depthWrite:false});
  private geometry?: T.BoxGeometry;
  private roadsGeometry?: T.BoxGeometry;
  private roofGeometry?: T.BoxGeometry;
  private pointGeometry?: T.BufferGeometry;
  private points?: T.Points;
  private roofBands?: T.InstancedMesh;
  private disposed = false;

  constructor(private readonly scene:T.Scene) {
    this.group.name = 'Coastal city'; this.scene.add(this.group);
    // Distant subpixel lamps must fade instead of accumulating into a white horizon.
    this.roadMaterial.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLampFade;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvLampFade = 1.0 - smoothstep(1800.0, 12000.0, -mvPosition.z);');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLampFade;')
        .replace('#include <alphatest_fragment>', 'diffuseColor.a *= vLampFade;\n#include <alphatest_fragment>');
    };
    this.roadMaterial.customProgramCacheKey = () => 'coastal-lamps-fade-v1';
    this.facades.onBeforeCompile = shader => {
      shader.uniforms.uCityLights=this.lights;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vCityLocal; varying vec3 vCityDimensions; varying vec3 vCityFace; varying float vCitySeed;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
vCityLocal=position; vCityFace=normal;
vCityDimensions=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
vCitySeed=fract(instanceMatrix[3].x*.00193+instanceMatrix[3].z*.00073);`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
uniform float uCityLights; varying vec3 vCityLocal; varying vec3 vCityDimensions; varying vec3 vCityFace; varying float vCitySeed;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
vec2 facadeMeters=abs(vCityFace.z)>.5?vec2((vCityLocal.x+.5)*vCityDimensions.x,(vCityLocal.y+.5)*vCityDimensions.y):vec2((vCityLocal.z+.5)*vCityDimensions.z,(vCityLocal.y+.5)*vCityDimensions.y);
vec2 grid=facadeMeters/vec2(3.7,4.1); vec2 cell=floor(grid); vec2 within=fract(grid);
float pane=step(.18,within.x)*step(within.x,.70)*step(.22,within.y)*step(within.y,.66);
float occupied=step(.26,fract(sin(dot(cell,vec2(12.9898,78.233))+vCitySeed*71.3)*43758.5453));
float visibility=1.-smoothstep(.8,2.,max(fwidth(grid.x),fwidth(grid.y)));
vec3 windowColor=mix(vec3(1.,.51,.16),vec3(.18,.74,1.),step(.82,vCitySeed));
totalEmissiveRadiance+=windowColor*pane*occupied*(1.-abs(vCityFace.y))*uCityLights*2.1*visibility;`);
    };
    this.facades.customProgramCacheKey=()=> 'coastal-facades-v1';
    this.rebuild();
  }
  setQuality(profile:CityQuality):void { if (profile!==this.quality && !this.disposed) {this.quality=profile;this.rebuild();} }
  private clearGeometry():void {
    this.group.traverse(object=>{if(object instanceof T.InstancedMesh)object.dispose();});
    this.group.clear();this.geometry?.dispose();this.roadsGeometry?.dispose();this.roofGeometry?.dispose();this.pointGeometry?.dispose();
  }
  private rebuild():void {
    this.clearGeometry();
    const layout=generateCityLayout(this.quality), dummy=new T.Object3D(), color=new T.Color();
    this.geometry=new T.BoxGeometry(1,1,1);
    const buildings=new T.InstancedMesh(this.geometry,this.facades,layout.buildings.length); buildings.name='City buildings';
    const towers=layout.buildings.filter(b=>b.tower);
    this.roofGeometry=new T.BoxGeometry(1,1,1);
    this.roofBands=new T.InstancedMesh(this.roofGeometry,this.roofMaterial,towers.length);
    let ti=0;
    for (let i=0;i<layout.buildings.length;i++) {
      const b=layout.buildings[i];dummy.position.set(b.east,b.baseM+b.height/2,-b.north);dummy.rotation.set(0,0,0);dummy.scale.set(b.width,b.height,b.depth);dummy.updateMatrix();buildings.setMatrixAt(i,dummy.matrix);
      color.setHSL(.12+b.tint01*.04,.08+b.tint01*.08,.35+b.tint01*.24);buildings.setColorAt(i,color);
      if(b.tower){dummy.position.y=b.baseM+b.height-1.5;dummy.scale.set(b.width+1.2,1.4,b.depth+1.2);dummy.updateMatrix();this.roofBands.setMatrixAt(ti++,dummy.matrix);}
    }
    buildings.computeBoundingSphere();this.roofBands.computeBoundingSphere();this.group.add(buildings,this.roofBands);
    this.roadsGeometry=new T.BoxGeometry(1,1,1);
    const roads=new T.InstancedMesh(this.roadsGeometry,this.asphalt,layout.roads.length);roads.name='Coastal avenues';
    const positions:number[]=[], colors:number[]=[];
    layout.roads.forEach((r,i)=>{
      const northRoad=r.orientation==='north';
      const h1=terrainHeight(r.north-(northRoad?r.length/2:0),r.east-(northRoad?0:r.length/2));
      const h2=terrainHeight(r.north+(northRoad?r.length/2:0),r.east+(northRoad?0:r.length/2));
      dummy.position.set(r.east,(h1+h2)/2+.30,-r.north);
      dummy.rotation.set(northRoad?Math.atan2(h2-h1,r.length):0,0,northRoad?0:Math.atan2(h2-h1,r.length));
      dummy.scale.set(northRoad?r.width:r.length,.45,northRoad?r.length:r.width);dummy.updateMatrix();roads.setMatrixAt(i,dummy.matrix);
      for(let p=-.4;p<=.4;p+=.2) for(const side of [-1,1]) {
        const north=r.north+(northRoad?r.length*p:r.width*.55*side), east=r.east+(northRoad?r.width*.55*side:r.length*p);
        positions.push(east,terrainHeight(north,east)+2,-north);
        const cool=i%17===0;colors.push(1,cool?.9:.48,cool?1:.13);
      }
    });
    roads.computeBoundingSphere();this.group.add(roads);
    this.pointGeometry=new T.BufferGeometry();this.pointGeometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));this.pointGeometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));this.pointGeometry.computeBoundingSphere();
    this.points=new T.Points(this.pointGeometry,this.roadMaterial);this.points.name='Amber street lamps';this.group.add(this.points);
  }
  update(env:EnvironmentSample,_north:number,_east:number):void {
    if(this.disposed)return;
    this.lights.value=env.cityLights;
    this.roadMaterial.opacity=env.cityLights*.95;
    this.roofMaterial.opacity=env.cityLights*.78;
    if(this.points)this.points.visible=env.cityLights>.001;
    if(this.roofBands)this.roofBands.visible=env.cityLights>.001;
    // Night silhouettes remain legible; no dynamic lights per building.
    this.facades.emissive.setRGB(.012*env.night,.022*env.night,.035*env.night);
  }
  dispose():void {
    if(this.disposed)return;this.disposed=true;this.scene.remove(this.group);this.clearGeometry();
    this.facades.dispose();this.asphalt.dispose();this.roadMaterial.dispose();this.roofMaterial.dispose();
  }
}
