/**
 * Playground Babylon 场景初始化、画布与网格
 * 路径: frontend/src/composables/playground/usePlaygroundScene.js
 */
import {
  ArcRotateCamera,
  Color3,
  Color4,
  Engine,
  HemisphericLight,
  MeshBuilder,
  StandardMaterial,
  Scene,
  Vector3
} from "@babylonjs/core";
import { CreateLineSystem } from "@babylonjs/core/Meshes/Builders/linesBuilder";
import { loadCurrentUser, clearSession } from "../../session.js";
import { WORLD_AXIS_HALF_EXTENT } from "../../constants/playgroundConstants.js";

export function playgroundSceneData() {
  return {
    engine: null,
    scene: null,
    camera: null,
    mainLight: null,
    meshIndex: 0,
    pointerObserver: null,
    zoomUpdateTimer: null,
    canvasShowGround: true,
    canvasShowAxes: false,
    canvasShowGrid: false,
    worldAxesMesh: null,
    sceneGridMesh: null,
    currentUser: null
  };
}

export function playgroundSceneBeforeUnmount() {
  const canvas = this.$refs.renderCanvas;
  if (canvas) {
    canvas.removeEventListener("wheel", this.handleCanvasWheel);
  }
  if (this.zoomUpdateTimer) {
    window.clearTimeout(this.zoomUpdateTimer);
    this.zoomUpdateTimer = null;
  }
  if (this.pointerObserver && this.scene) {
    this.scene.onPointerObservable.remove(this.pointerObserver);
    this.pointerObserver = null;
  }
  if (this.worldAxesMesh) {
    this.worldAxesMesh.dispose();
    this.worldAxesMesh = null;
  }
  if (this.scene) {
    this.scene.dispose();
    this.scene = null;
  }
  this.sceneGridMesh = null;
  if (this.engine) {
    this.engine.dispose();
    this.engine = null;
  }
}

export const playgroundSceneMethods = {
    initScene() {
      const canvas = this.$refs.renderCanvas;
      this.engine = new Engine(canvas, true);
      this.scene = new Scene(this.engine);
      this.scene.clearColor = new Color4(0.93, 0.96, 1, 1);

      this.camera = new ArcRotateCamera(
        "main-camera",
        Math.PI / 4,
        Math.PI / 3,
        14,
        new Vector3(0, 1, 0),
        this.scene
      );
      this.camera.attachControl(canvas, true);

      const mainLight = new HemisphericLight("main-light", new Vector3(0, 1, 0), this.scene);
      this.mainLight = mainLight;
      this.lightDirection = mainLight.direction.clone().normalize();
      const ground = MeshBuilder.CreateGround(
        "ground",
        { width: 24, height: 24, subdivisions: 2 },
        this.scene
      );
      /** 单面网格从下方看时背面被剔除会透出背景；双面 + 自发光白，任意视角均为白色 */
      const groundMat = new StandardMaterial("ground-plane-mat", this.scene);
      groundMat.diffuseColor = new Color3(1, 1, 1);
      groundMat.emissiveColor = new Color3(1, 1, 1);
      groundMat.specularColor = new Color3(0, 0, 0);
      groundMat.backFaceCulling = false;
      groundMat.disableLighting = true;
      ground.material = groundMat;

      this.sceneGridMesh = this.createSceneGridMesh();

      this.pointerObserver = this.scene.onPointerObservable.add(
        (pointerInfo) => {
          this.handlePointerEvent(pointerInfo);
        }
      );

      this.engine.runRenderLoop(() => {
        if (this.scene) {
          this.scene.render();
        }
      });

      canvas.addEventListener("wheel", (e) => this.handleCanvasWheel(e), { passive: true });
      window.addEventListener("resize", this.onResize);
    },
    createSceneGridMesh() {
      const gridLines = [];
      const half = 12;
      const step = 2;
      const y = 0.02;
      for (let x = -half; x <= half; x += step) {
        gridLines.push([new Vector3(x, y, -half), new Vector3(x, y, half)]);
      }
      for (let z = -half; z <= half; z += step) {
        gridLines.push([new Vector3(-half, y, z), new Vector3(half, y, z)]);
      }
      const mesh = CreateLineSystem(
        "scene-grid",
        { lines: gridLines, useVertexAlpha: false },
        this.scene
      );
      mesh.color = new Color3(0.55, 0.65, 0.82);
      mesh.isPickable = false;
      mesh.isVisible = this.canvasShowGrid;
      mesh.metadata = { ...(mesh.metadata || {}), isSceneGrid: true };
      return mesh;
    },
    createWorldAxesMesh() {
      const scene = this.scene;
      const L = WORLD_AXIS_HALF_EXTENT;
      /** 顶点色用 Color4；LinesMesh 为栅格线（通常 1px），避免 GreasedLine 带宽在分辨率/投影下被放大成巨粗 */
      const cX = new Color4(0.88, 0.25, 0.22, 1);
      const cY = new Color4(0.22, 0.82, 0.38, 1);
      const cZ = new Color4(0.28, 0.52, 0.98, 1);
      const mesh = CreateLineSystem(
        "world-axes-xyz",
        {
          lines: [
            [new Vector3(-L, 0, 0), new Vector3(L, 0, 0)],
            [new Vector3(0, -L, 0), new Vector3(0, L, 0)],
            [new Vector3(0, 0, -L), new Vector3(0, 0, L)]
          ],
          colors: [
            [cX, cX],
            [cY, cY],
            [cZ, cZ]
          ],
          useVertexAlpha: false
        },
        scene
      );
      mesh.isPickable = false;
      mesh.renderingGroupId = 2;
      return mesh;
    },
    toggleCanvasGroundVisible() {
      this.canvasShowGround = !this.canvasShowGround;
      const ground = this.scene && this.scene.getMeshByName("ground");
      if (ground) {
        ground.setEnabled(this.canvasShowGround);
      }
    },
    toggleCanvasAxesVisible() {
      this.canvasShowAxes = !this.canvasShowAxes;
      if (!this.scene) {
        return;
      }
      if (this.canvasShowAxes) {
        if (!this.worldAxesMesh) {
          this.worldAxesMesh = this.createWorldAxesMesh();
        }
      } else if (this.worldAxesMesh) {
        this.worldAxesMesh.dispose();
        this.worldAxesMesh = null;
      }
    },
    toggleCanvasGridVisible() {
      this.canvasShowGrid = !this.canvasShowGrid;
      if (this.sceneGridMesh && !this.sceneGridMesh.isDisposed()) {
        this.sceneGridMesh.isVisible = this.canvasShowGrid;
      }
    },
    handleCanvasWheel(ev) {
      if (
        this.activeToolId === "custom-draw" &&
        this.camera &&
        ev &&
        typeof ev.deltaY === "number"
      ) {
        const factor = ev.deltaY > 0 ? 1.06 : 1 / 1.06;
        const minR = this.camera.lowerRadiusLimit ?? 0.5;
        const maxR = this.camera.upperRadiusLimit ?? 1000;
        const r = this.camera.radius * factor;
        this.camera.radius = Math.max(minR, Math.min(maxR, r));
      }
      if (this.zoomUpdateTimer) {
        window.clearTimeout(this.zoomUpdateTimer);
      }
      this.zoomUpdateTimer = window.setTimeout(() => {
        this.zoomUpdateTimer = null;
        this.updateActiveGizmoTransform();
      }, 120);
    },
    onResize() {
      if (this.engine) {
        this.engine.resize();
      }
      this.updateActiveGizmoTransform();
    }
    exitApp() {
      clearSession();
      this.currentUser = null;
      this.settingsOpen = false;
      this.$router.push("/");
    },
    stub(name) {
      window.alert(`${name}（测试阶段，尚未对接）`);
    },
};
