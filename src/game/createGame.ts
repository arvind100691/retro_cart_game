import * as THREE from "three";

export interface GameInstance {
  dispose: () => void;
}

export function createGame(container: HTMLElement): GameInstance {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#b7e6ec");

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(7, 8, 10);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.append(renderer.domElement);

  const ambientLight = new THREE.HemisphereLight("#ffffff", "#758b57", 2.2);
  scene.add(ambientLight);

  const sunLight = new THREE.DirectionalLight("#fff2cf", 3);
  sunLight.position.set(-5, 10, 7);
  sunLight.castShadow = true;
  scene.add(sunLight);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshStandardMaterial({ color: "#7fb46a", roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const sampleObject = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 1.2, 1.2),
    new THREE.MeshStandardMaterial({ color: "#ed6a4e", roughness: 0.7 }),
  );
  sampleObject.position.y = 0.6;
  sampleObject.castShadow = true;
  scene.add(sampleObject);

  const resizeObserver = new ResizeObserver(() => {
    const { width, height } = container.getBoundingClientRect();
    if (width === 0 || height === 0) return;

    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  });
  resizeObserver.observe(container);

  let animationFrame = 0;
  const renderFrame = () => {
    animationFrame = window.requestAnimationFrame(renderFrame);
    sampleObject.rotation.y += 0.004;
    renderer.render(scene, camera);
  };
  renderFrame();

  return {
    dispose: () => {
      window.cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      ground.geometry.dispose();
      ground.material.dispose();
      sampleObject.geometry.dispose();
      sampleObject.material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
