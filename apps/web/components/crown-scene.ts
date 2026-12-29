import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

type Bar = { hour: number; human: number; agent: number };
const OUT = 3.3, INNER = 2.25, THICK = 0.42;
const HUMAN = 2.98, AGENT = 2.52, FLOOR = THICK + 0.18;
const angle = (hour: number) => (hour / 24) * Math.PI * 2;
const ease = (value: number) => 1 - (1 - Math.min(1, Math.max(0, value))) ** 3;

/** Dessine la couronne dans `box`. Renvoie la fonction qui libère tout. */
export function mountCrown(box: HTMLElement, bars: Bar[], now: number, ready: () => void, close = false): () => void {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  box.append(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const sun = new THREE.DirectionalLight('#fff4e6', 2.3);
  sun.position.set(-5, 9, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 7;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 22 });
  scene.add(sun);

  const paint = (color: string, roughness = 0.42) => new THREE.MeshStandardMaterial({ color, roughness });
  const orange = paint('#ff5a1f'), blue = paint('#0f8ac4', 0.3), ink = paint('#14150f', 0.7);
  const crown = new THREE.Group();
  scene.add(crown);

  const shape = new THREE.Shape().absarc(0, 0, OUT, 0, Math.PI * 2);
  shape.holes.push(new THREE.Path().absarc(0, 0, INNER, 0, Math.PI * 2, true));
  const ringGeometry = new THREE.ExtrudeGeometry(shape, { depth: THICK, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 5, curveSegments: 96 });
  ringGeometry.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeometry, orange);
  ring.castShadow = ring.receiveShadow = true;
  crown.add(ring);

  // Le plateau crème porte les plots, pour qu'ils se détachent de la règle orange.
  const top = new THREE.Shape().absarc(0, 0, OUT - 0.1, 0, Math.PI * 2);
  top.holes.push(new THREE.Path().absarc(0, 0, INNER + 0.02, 0, Math.PI * 2, true));
  const plateGeometry = new THREE.ExtrudeGeometry(top, { depth: 0.1, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 4, curveSegments: 96 });
  plateGeometry.rotateX(-Math.PI / 2).translate(0, THICK + 0.06, 0);
  const plate = new THREE.Mesh(plateGeometry, paint('#fff3e4', 0.6));
  plate.castShadow = plate.receiveShadow = true;
  crown.add(plate);

  const place = new THREE.Object3D();
  const set = (mesh: THREE.InstancedMesh, index: number, hour: number, radius: number, y: number, height = 1) => {
    const turn = angle(hour);
    place.position.set(Math.sin(turn) * radius, y, -Math.cos(turn) * radius);
    place.rotation.set(0, -turn, 0);
    place.scale.set(1, height, 1);
    place.updateMatrix();
    mesh.setMatrixAt(index, place.matrix);
  };

  // Graduations gravées sur la tranche : longues à chaque heure, courtes au quart d'heure.
  const long = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, 0.34, 0.02), ink, 24);
  const short = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.17, 0.02), ink, 96);
  for (let index = 0; index < 24; index++) set(long, index, index, OUT + 0.072, THICK - 0.14);
  for (let index = 0; index < 96; index++) set(short, index, index / 4, OUT + 0.072, THICK - 0.055);
  crown.add(long, short);

  // Un plot par quart d'heure, posé à sa vraie place. Sa hauteur suit les minutes travaillées.
  const peg = new THREE.CapsuleGeometry(0.055, 1, 6, 12).translate(0, 0.5, 0);
  const block = new RoundedBoxGeometry(0.125, 1, 0.3, 3, 0.045).translate(0, 0.5, 0);
  const human = bars.filter((bar) => bar.human > 0), agent = bars.filter((bar) => bar.agent > 0);
  const pegs = new THREE.InstancedMesh(peg, orange, human.length);
  const blocks = new THREE.InstancedMesh(block, blue, agent.length);
  pegs.castShadow = blocks.castShadow = pegs.receiveShadow = blocks.receiveShadow = true;
  pegs.frustumCulled = blocks.frustumCulled = false;
  crown.add(pegs, blocks);

  const hand = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.07, 1.5, 3, 0.03), ink);
  hand.position.set(Math.sin(angle(now)) * 2.95, FLOOR + 0.05, -Math.cos(angle(now)) * 2.95);
  hand.rotation.y = -angle(now);
  hand.castShadow = true;
  crown.add(hand);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.16 }));
  floor.position.y = -0.55;
  floor.receiveShadow = true;
  scene.add(floor);

  const pointer = { x: 0, y: 0 }, tilt = { x: 0, y: 0 };
  const move = (event: PointerEvent) => { pointer.x = event.clientX / innerWidth - 0.5; pointer.y = event.clientY / innerHeight - 0.5; };
  addEventListener('pointermove', move, { passive: true });
  // Un glissement horizontal fait tourner la couronne. Elle revient seule ensuite.
  let held: number | null = null, turned = 0;
  const grab = (event: PointerEvent) => { held = event.clientX; box.setPointerCapture(event.pointerId); };
  const drag = (event: PointerEvent) => { if (held === null) return; turned += (event.clientX - held) * 0.011; held = event.clientX; };
  const drop = () => { held = null; };
  box.addEventListener('pointerdown', grab);
  box.addEventListener('pointermove', drag);
  box.addEventListener('pointerup', drop);
  box.addEventListener('pointercancel', drop);
  const resize = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = box;
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    const distance = close ? 14.6 * Math.max(1, 1 / camera.aspect) : 13.6 * Math.max(1, 1.12 / camera.aspect);
    camera.position.set(0, distance * (close ? 0.76 : 0.56), distance * (close ? 0.65 : 0.83));
    camera.lookAt(0, 0.35, 0);
    camera.updateProjectionMatrix();
  });
  resize.observe(box);

  // La boucle ne tourne que si la scène est à l'écran.
  let start = 0, previous = 0, spin = 0, shown = false;
  const frame = (time: number) => {
    start ||= time;
    const age = (time - start) / 1000;
    spin += Math.min(50, time - (previous || time)) / 1000;
    previous = time;
    if (age < 3.5) {
      human.forEach((bar, index) => set(pegs, index, bar.hour + 0.125, HUMAN, FLOOR, Math.max(0.001, bar.human * 1.35 * ease((age - 0.2 - index * 0.035) / 0.9))));
      agent.forEach((bar, index) => set(blocks, index, bar.hour + 0.125, AGENT, FLOOR, Math.max(0.001, bar.agent * 1.35 * ease((age - 0.7 - index * 0.045) / 0.9))));
      pegs.instanceMatrix.needsUpdate = blocks.instanceMatrix.needsUpdate = true;
    }
    if (held === null) turned = Math.atan2(Math.sin(turned), Math.cos(turned)) * 0.965;
    tilt.x += (pointer.x - tilt.x) * 0.05;
    tilt.y += (pointer.y - tilt.y) * 0.05;
    crown.rotation.set(tilt.y * 0.16, 2.95 + Math.sin(spin * 0.16) * 0.42 - (1 - ease(age / 2)) * 1.6 + tilt.x * 0.5 + turned, -tilt.x * 0.1);
    crown.position.y = Math.sin(spin * 0.9) * 0.05;
    renderer.render(scene, camera);
    if (!shown) { shown = true; ready(); }
  };
  const seen = new IntersectionObserver(([entry]) => { previous = 0; renderer.setAnimationLoop(entry?.isIntersecting ? frame : null); });
  seen.observe(box);

  return () => {
    seen.disconnect(); resize.disconnect(); removeEventListener('pointermove', move); box.removeEventListener('pointerdown', grab); box.removeEventListener('pointermove', drag); box.removeEventListener('pointerup', drop); box.removeEventListener('pointercancel', drop); renderer.setAnimationLoop(null);
    scene.traverse((item) => { if (item instanceof THREE.Mesh) { item.geometry.dispose(); (item.material as THREE.Material).dispose(); } });
    room.dispose(); environment.dispose(); pmrem.dispose(); renderer.dispose(); renderer.domElement.remove();
  };
}
