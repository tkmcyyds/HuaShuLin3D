/**
 * Playground 添加形状、材质、调整与染色
 * 路径: frontend/src/composables/playground/useShapeFactory.js
 */
import { MeshBuilder, StandardMaterial, Vector3, Color3, Matrix } from "@babylonjs/core";
import { CreateLineSystem } from "@babylonjs/core/Meshes/Builders/linesBuilder";
import * as shapeMaterialUtil from "../../utils/shapeMaterial.js";
import { hexToColor3, color3ToHex } from "../../utils/colorUtils.js";
import {
  VISIBILITY_TOOL_GHOST_ALPHA,
  CUSTOM_DRAW_PREVIEW_SPHERE_DIAM,
  CUSTOM_DRAW_PLANE_Z_EPS
} from "../../constants/playgroundConstants.js";
import {
  buildPrimitiveShapeMesh,
  buildPrimitiveShapeSpecFields,
  defaultPrimitiveShapeParams,
  getPrimitiveGeomKey,
  getPrimitivePlacementOffset,
  allocatePrimitiveShapeName,
  inferPrimitiveKindFromSpec,
  hydratePrimitiveParamsToTarget,
  isPrimitiveShapeKind,
  pickPrimitiveParams,
  REBUILDABLE_SHAPE_KINDS
} from "../../utils/shapePrimitiveBuilders.js";

export function playgroundShapeFactoryData() {
  return {
    dyeToolColor: "#64748b",
    adjustForm: {
      meshName: "",
      posX: 0,
      posY: 0,
      posZ: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      scaleX: 1,
      scaleY: 1,
      scaleZ: 1,
      color: "#64748b",
      shapeKind: "unknown",
      boxW: 1,
      boxH: 1,
      boxD: 1,
      sphereRadius: 0.5,
      ellipsoidRx: 0.5,
      ellipsoidRy: 0.5,
      ellipsoidRz: 0.8,
      polyType: 0,
      polySize: 1,
      ...defaultPrimitiveShapeParams()
    },
    adjustPanelRevision: 0,
    shapePlacementMode: false,
    addShapePlacementSubStep: "plane",
    addShapePlacementPendingX: 0,
    addShapePlacementPendingY: 0,
    addShapePlacementGridPatchMesh: null,
    addShapePlacementZRayMesh: null,
    addShapePlacementPreviewSphere: null,
    addShapePlacementLeftButtonDown: false,
    addShapePlacementLeftDownClientX: 0,
    addShapePlacementLeftDownClientY: 0,
    addShapePlacementLeftDragBeyondThreshold: false,
    addShapeGhostMesh: null,
    addShapeGhostGeomKey: "",
    shapeForm: {
      kind: "cube",
      boxW: 1,
      boxH: 1,
      boxD: 1,
      sphereRadius: 0.5,
      ellipsoidRx: 0.5,
      ellipsoidRy: 0.5,
      ellipsoidRz: 0.8,
      polyType: 0,
      polySize: 1,
      ...defaultPrimitiveShapeParams(),
      posX: 0,
      posY: 1,
      posZ: 0,
      color: "#64748b"
    }
  };
}

export const playgroundShapeFactoryMethods = {
    resetShapeFormDefaults() {
      this.shapeForm = {
        kind: "cube",
        boxW: 1,
        boxH: 1,
        boxD: 1,
        sphereRadius: 0.5,
        ellipsoidRx: 0.5,
        ellipsoidRy: 0.5,
        ellipsoidRz: 0.8,
        polyType: 0,
        polySize: 1,
        ...defaultPrimitiveShapeParams(),
        posX: 0,
        posY: 1,
        posZ: 0,
        color: "#64748b"
      };
    },
    applySolidShapeMaterial(mesh, colorHex) {
      if (!mesh || !this.scene) {
        return;
      }
      const mat = new StandardMaterial(`shape-mat-${mesh.name}`, this.scene);
      mat.diffuseColor = this.hexToColor3(colorHex);
      mesh.material = mat;
    },
    applyGhostShapeMaterial(mesh, colorHex) {
      if (!mesh || !this.scene) {
        return;
      }
      const mat = new StandardMaterial(`shape-ghost-mat-${mesh.name}`, this.scene);
      mat.diffuseColor = this.hexToColor3(colorHex);
      mat.alpha = 0.42;
      mat.disableDepthWrite = true;
      mesh.material = mat;
    },
    getShapeFormGeomKey() {
      const f = this.shapeForm;
      if (f.kind === "cube") {
        return `c:${f.boxW},${f.boxH},${f.boxD}`;
      }
      if (f.kind === "sphere") {
        return `s:${f.sphereRadius}`;
      }
      if (f.kind === "ellipsoid") {
        return `e:${f.ellipsoidRx},${f.ellipsoidRy},${f.ellipsoidRz}`;
      }
      if (isPrimitiveShapeKind(f.kind)) {
        return getPrimitiveGeomKey(f.kind, f);
      }
      return `p:${f.polyType},${f.polySize}`;
    },
    buildShapeMeshAt(name, position) {
      const f = this.shapeForm;
      const scene = this.scene;
      let mesh;
      if (f.kind === "cube") {
        const w = Math.max(0.01, Number(f.boxW) || 1);
        const h = Math.max(0.01, Number(f.boxH) || 1);
        const d = Math.max(0.01, Number(f.boxD) || 1);
        mesh = MeshBuilder.CreateBox(
          name,
          { width: w, height: h, depth: d },
          scene
        );
      } else if (f.kind === "sphere") {
        const r = Math.max(0.01, Number(f.sphereRadius) || 0.5);
        mesh = MeshBuilder.CreateSphere(
          name,
          { diameter: r * 2, segments: 32 },
          scene
        );
      } else if (f.kind === "ellipsoid") {
        const rx = Math.max(0.01, Number(f.ellipsoidRx) || 0.5);
        const ry = Math.max(0.01, Number(f.ellipsoidRy) || 0.5);
        const rz = Math.max(0.01, Number(f.ellipsoidRz) || 0.8);
        mesh = MeshBuilder.CreateSphere(
          name,
          { diameterX: rx * 2, diameterY: ry * 2, diameterZ: rz * 2, segments: 32 },
          scene
        );
      } else if (isPrimitiveShapeKind(f.kind)) {
        mesh = buildPrimitiveShapeMesh(scene, name, f.kind, f);
      } else {
        const size = Math.max(0.01, Number(f.polySize) || 1);
        const type = Number.isFinite(f.polyType) ? f.polyType : 0;
        mesh = MeshBuilder.CreatePolyhedron(name, { type, size }, scene);
      }
      mesh.position = position.clone();
      return mesh;
    },
    disposeAddShapeGhost() {
      if (this.addShapeGhostMesh && !this.addShapeGhostMesh.isDisposed()) {
        this.addShapeGhostMesh.dispose();
      }
      this.addShapeGhostMesh = null;
      this.addShapeGhostGeomKey = "";
    },
    invalidateAddShapeGhostGeometry() {
      this.addShapeGhostGeomKey = "";
      if (this.addShapeGhostMesh && !this.addShapeGhostMesh.isDisposed()) {
        this.addShapeGhostMesh.dispose();
      }
      this.addShapeGhostMesh = null;
    },
    resetAddShapePlacementSession() {
      this.addShapePlacementSubStep = "plane";
      this.addShapePlacementPendingX = 0;
      this.addShapePlacementPendingY = 0;
      this.addShapePlacementLeftButtonDown = false;
      this.addShapePlacementLeftDragBeyondThreshold = false;
    },
    disposeAddShapePlacementVisuals() {
      const disposeMesh = (m) => {
        if (m && !m.isDisposed()) {
          m.dispose();
        }
      };
      disposeMesh(this.addShapePlacementGridPatchMesh);
      disposeMesh(this.addShapePlacementZRayMesh);
      disposeMesh(this.addShapePlacementPreviewSphere);
      this.addShapePlacementGridPatchMesh = null;
      this.addShapePlacementZRayMesh = null;
      this.addShapePlacementPreviewSphere = null;
    },
    clearAddShapePlacementInProgress() {
      this.disposeAddShapePlacementVisuals();
      this.resetAddShapePlacementSession();
    },
    addShapePlacementEnsurePreviewSphere() {
      if (!this.scene) {
        return;
      }
      if (
        this.addShapePlacementPreviewSphere &&
        !this.addShapePlacementPreviewSphere.isDisposed()
      ) {
        return;
      }
      const mesh = MeshBuilder.CreateSphere(
        "__add_shape_placement_preview_sphere__",
        { diameter: CUSTOM_DRAW_PREVIEW_SPHERE_DIAM, segments: 12 },
        this.scene
      );
      mesh.metadata = { ...(mesh.metadata || {}), isAddShapePlacementOverlay: true };
      mesh.isPickable = false;
      const mat = new StandardMaterial("add-shape-placement-preview-sphere-mat", this.scene);
      mat.diffuseColor = new Color3(0.55, 0.58, 0.62);
      mat.alpha = 0.42;
      mat.disableDepthWrite = true;
      mesh.material = mat;
      this.addShapePlacementPreviewSphere = mesh;
    },
    addShapePlacementRebuildGridPatch(sx, sy) {
      if (!this.scene) {
        return;
      }
      const zp = CUSTOM_DRAW_PLANE_Z_EPS;
      const lines = this.customDrawBuildGridPatchLines(sx, sy, zp);
      if (
        this.addShapePlacementGridPatchMesh &&
        !this.addShapePlacementGridPatchMesh.isDisposed()
      ) {
        this.addShapePlacementGridPatchMesh.dispose();
      }
      const mesh = CreateLineSystem(
        "__add_shape_placement_grid_patch__",
        { lines, useVertexAlpha: false },
        this.scene
      );
      mesh.color = new Color3(0.42, 0.55, 0.78);
      mesh.metadata = { ...(mesh.metadata || {}), isAddShapePlacementOverlay: true };
      mesh.isPickable = false;
      this.addShapePlacementGridPatchMesh = mesh;
    },
    addShapePlacementRebuildZAxisRay(x0, y0) {
      if (!this.scene) {
        return;
      }
      const lines = this.customDrawBuildZAxisRayLines(x0, y0);
      if (this.addShapePlacementZRayMesh && !this.addShapePlacementZRayMesh.isDisposed()) {
        this.addShapePlacementZRayMesh.dispose();
      }
      const mesh = CreateLineSystem(
        "__add_shape_placement_z_ray__",
        { lines, useVertexAlpha: false },
        this.scene
      );
      mesh.color = new Color3(0.35, 0.38, 0.45);
      mesh.metadata = { ...(mesh.metadata || {}), isAddShapePlacementOverlay: true };
      mesh.isPickable = false;
      this.addShapePlacementZRayMesh = mesh;
    },
    updateAddShapeGhostAtPosition(position) {
      if (!this.scene || !position || !this.isAddShapePlacementMode) {
        return;
      }
      const key = this.getShapeFormGeomKey();
      if (
        this.addShapeGhostGeomKey !== key ||
        !this.addShapeGhostMesh ||
        this.addShapeGhostMesh.isDisposed()
      ) {
        this.disposeAddShapeGhost();
        this.addShapeGhostGeomKey = key;
        const g = this.buildShapeMeshAt("__add_shape_ghost__", position);
        g.metadata = { ...(g.metadata || {}), isAddShapeGhost: true };
        g.isPickable = false;
        this.applyGhostShapeMaterial(g, this.shapeForm.color);
        this.addShapeGhostMesh = g;
      }
      this.addShapeGhostMesh.position.copyFrom(position);
      this.addShapeGhostMesh.isVisible = true;
    },
    updateAddShapePlacementFromPointerMove() {
      if (!this.scene || !this.camera || !this.isAddShapePlacementMode) {
        return;
      }
      const ray = this.scene.createPickingRay(
        this.scene.pointerX,
        this.scene.pointerY,
        Matrix.IdentityReadOnly,
        this.camera
      );
      const zWork = 0;
      const hit = this.customDrawIntersectRayWithZPlane(ray, zWork);
      this.addShapePlacementEnsurePreviewSphere();
      if (!hit) {
        if (this.addShapePlacementPreviewSphere) {
          this.addShapePlacementPreviewSphere.isVisible = false;
        }
        if (this.addShapePlacementGridPatchMesh) {
          this.addShapePlacementGridPatchMesh.isVisible = false;
        }
        if (this.addShapeGhostMesh && !this.addShapeGhostMesh.isDisposed()) {
          this.addShapeGhostMesh.isVisible = false;
        }
        return;
      }
      const snapped = this.customDrawSnapXYOnZPlane(hit, zWork);
      if (this.addShapePlacementSubStep === "plane") {
        this.addShapePlacementRebuildGridPatch(snapped.x, snapped.y);
        const zVis = Math.max(CUSTOM_DRAW_PREVIEW_SPHERE_DIAM * 0.55, CUSTOM_DRAW_PLANE_Z_EPS);
        this.addShapePlacementPreviewSphere.position.set(snapped.x, snapped.y, zVis);
        this.addShapePlacementPreviewSphere.isVisible = true;
        if (this.addShapeGhostMesh && !this.addShapeGhostMesh.isDisposed()) {
          this.addShapeGhostMesh.isVisible = false;
        }
        return;
      }
      const zRaw = this.customDrawClosestWorldZOnZAxisLine(
        ray,
        this.addShapePlacementPendingX,
        this.addShapePlacementPendingY
      );
      if (zRaw === null || !Number.isFinite(zRaw)) {
        if (this.addShapePlacementPreviewSphere) {
          this.addShapePlacementPreviewSphere.isVisible = false;
        }
        if (this.addShapeGhostMesh && !this.addShapeGhostMesh.isDisposed()) {
          this.addShapeGhostMesh.isVisible = false;
        }
        return;
      }
      const zSnap = this.customDrawSnapZ(zRaw);
      const placementPoint = new Vector3(
        this.addShapePlacementPendingX,
        this.addShapePlacementPendingY,
        zSnap
      );
      this.addShapePlacementPreviewSphere.isVisible = false;
      this.addShapePlacementRebuildGridPatch(
        this.addShapePlacementPendingX,
        this.addShapePlacementPendingY
      );
      this.updateAddShapeGhostAtPosition(placementPoint);
    },
    onAddShapePlacementLeftPointerDown(pointerInfo) {
      const evt = pointerInfo.event;
      if (!evt || evt.button !== 0) {
        return;
      }
      this.addShapePlacementLeftButtonDown = true;
      this.addShapePlacementLeftDragBeyondThreshold = false;
      this.addShapePlacementLeftDownClientX = evt.clientX;
      this.addShapePlacementLeftDownClientY = evt.clientY;
    },
    onAddShapePlacementLeftPointerUp(pointerInfo) {
      const evt = pointerInfo.event;
      if (!evt || evt.button !== 0) {
        return;
      }
      if (!this.addShapePlacementLeftButtonDown) {
        return;
      }
      this.addShapePlacementLeftButtonDown = false;
      const suppressCommit = this.addShapePlacementLeftDragBeyondThreshold;
      this.addShapePlacementLeftDragBeyondThreshold = false;
      if (suppressCommit) {
        this.updateAddShapePlacementFromPointerMove();
        return;
      }
      if (!this.scene || !this.camera) {
        return;
      }
      const ray = this.scene.createPickingRay(
        this.scene.pointerX,
        this.scene.pointerY,
        Matrix.IdentityReadOnly,
        this.camera
      );
      if (this.addShapePlacementSubStep === "plane") {
        const planeHit = this.customDrawIntersectRayWithZPlane(ray, 0);
        if (!planeHit) {
          this.updateAddShapePlacementFromPointerMove();
          return;
        }
        const snapped = this.customDrawSnapXYOnZPlane(planeHit, 0);
        this.addShapePlacementPendingX = snapped.x;
        this.addShapePlacementPendingY = snapped.y;
        this.addShapePlacementSubStep = "height";
        this.addShapePlacementRebuildZAxisRay(snapped.x, snapped.y);
        this.updateAddShapePlacementFromPointerMove();
        return;
      }
      const zRaw = this.customDrawClosestWorldZOnZAxisLine(
        ray,
        this.addShapePlacementPendingX,
        this.addShapePlacementPendingY
      );
      if (zRaw === null || !Number.isFinite(zRaw)) {
        this.updateAddShapePlacementFromPointerMove();
        return;
      }
      const zSnap = this.customDrawSnapZ(zRaw);
      const position = new Vector3(
        this.addShapePlacementPendingX,
        this.addShapePlacementPendingY,
        zSnap
      );
      this.commitShapeAt(position);
      this.addShapePlacementSubStep = "plane";
      if (this.addShapePlacementZRayMesh && !this.addShapePlacementZRayMesh.isDisposed()) {
        this.addShapePlacementZRayMesh.dispose();
        this.addShapePlacementZRayMesh = null;
      }
      this.updateAddShapePlacementFromPointerMove();
    },
    confirmShape() {
      if (!this.scene || this.shapePlacementMode) {
        return;
      }
      const f = this.shapeForm;
      const pos = new Vector3(
        Number(f.posX) || 0,
        Number(f.posY) || 0,
        Number(f.posZ) || 0
      );
      this.commitShapeAt(pos);
    },
    commitShapeAt(position) {
      if (!this.scene) {
        return;
      }
      const f = this.shapeForm;
      const idx = this.meshIndex;
      let name;
      if (f.kind === "cube") {
        name = `shape-box-${idx}`;
      } else if (f.kind === "sphere") {
        name = `shape-sphere-${idx}`;
      } else if (f.kind === "ellipsoid") {
        name = `shape-ellipsoid-${idx}`;
      } else if (isPrimitiveShapeKind(f.kind)) {
        name = allocatePrimitiveShapeName(f.kind, idx);
      } else {
        name = `shape-poly-${idx}`;
      }
      const mesh = this.buildShapeMeshAt(name, position);
      this.applySolidShapeMaterial(mesh, f.color);
      const shapeSpec = {
        kind: f.kind,
        color: f.color,
        boxW: f.boxW,
        boxH: f.boxH,
        boxD: f.boxD,
        sphereRadius: f.sphereRadius,
        ellipsoidRx: f.ellipsoidRx,
        ellipsoidRy: f.ellipsoidRy,
        ellipsoidRz: f.ellipsoidRz,
        polyType: f.polyType,
        polySize: f.polySize,
        ...pickPrimitiveParams(f)
      };
      mesh.metadata = { ...(mesh.metadata || {}), shapeSpec };
      this.meshIndex += 1;
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
    },
    pickAddShapePlacementHit(pickInfo) {
      if (!this.scene || !this.camera) {
        return null;
      }
      const directMesh = this.pickTopShapeMesh(pickInfo);
      if (directMesh && pickInfo?.pickedPoint) {
        return pickInfo;
      }
      const hits = this.scene.multiPick(
        this.scene.pointerX,
        this.scene.pointerY,
        (mesh) => this.isShapeMesh(mesh),
        this.camera
      );
      if (!hits?.length) {
        return null;
      }
      const sorted = hits
        .filter((h) => h?.hit && h.pickedPoint && this.pickTopShapeMesh(h))
        .sort((a, b) => (a.distance ?? Number.POSITIVE_INFINITY) - (b.distance ?? Number.POSITIVE_INFINITY));
      return sorted[0] ?? null;
    },
    getAddShapePlacementSupportOffset(normal) {
      const n = normal ? normal.clone().normalize() : new Vector3(0, 1, 0);
      const f = this.shapeForm;
      if (f.kind === "cube") {
        const hx = Math.max(0.005, (Number(f.boxW) || 1) / 2);
        const hy = Math.max(0.005, (Number(f.boxH) || 1) / 2);
        const hz = Math.max(0.005, (Number(f.boxD) || 1) / 2);
        return Math.abs(n.x) * hx + Math.abs(n.y) * hy + Math.abs(n.z) * hz;
      }
      if (f.kind === "sphere") {
        return Math.max(0.005, Number(f.sphereRadius) || 0.5);
      }
      if (f.kind === "ellipsoid") {
        const rx = Math.max(0.005, Number(f.ellipsoidRx) || 0.5);
        const ry = Math.max(0.005, Number(f.ellipsoidRy) || 0.5);
        const rz = Math.max(0.005, Number(f.ellipsoidRz) || 0.8);
        return Math.sqrt((n.x * rx) ** 2 + (n.y * ry) ** 2 + (n.z * rz) ** 2);
      }
      if (isPrimitiveShapeKind(f.kind)) {
        return getPrimitivePlacementOffset(f.kind, n, f);
      }
      return Math.max(0.005, Number(f.polySize) || 1);
    },
    resolveAddShapePlacementPoint(placementHit) {
      if (!placementHit?.pickedPoint) {
        return null;
      }
      let normal = null;
      if (typeof placementHit.getNormal === "function") {
        normal = placementHit.getNormal(true);
      }
      if (!normal || normal.lengthSquared() < 1e-8) {
        normal = new Vector3(0, 1, 0);
      }
      normal = normal.normalize();
      const offset = this.getAddShapePlacementSupportOffset(normal);
      return placementHit.pickedPoint.add(normal.scale(offset));
    },
    bumpAdjustPanelRevision() {
      this.adjustPanelRevision += 1;
      const typing =
        typeof document !== "undefined" &&
        (document.activeElement?.closest?.(".tool-details-adjust") ||
          document.activeElement?.closest?.(".properties-panel-body"));
      if (!typing) {
        this.hydrateAdjustFormFromSelection();
      } else if (this.customShapeVertexTranslateState === 2) {
        this.hydrateAdjustVertexCoordsFromTarget?.();
      }
    },
    syncDyeColorFromSelection() {
      const first = this.getSelectedMeshes()[0];
      this.dyeToolColor = first ? this.getMeshDyeColorHex(first) : "#64748b";
    },
    getMeshDyeColorHex(mesh) {
      if (!mesh) {
        return "#64748b";
      }
      const spec = mesh.metadata?.shapeSpec?.color;
      if (typeof spec === "string" && spec.startsWith("#")) {
        return spec;
      }
      const dc = mesh.material?.diffuseColor;
      if (dc) {
        return this.color3ToHex(dc);
      }
      return "#64748b";
    },
    applyDyeColorToSelection() {
      if (!this.scene || this.activeToolId !== "color" || !this.hasSelection) {
        return;
      }
      const hex = this.dyeToolColor;
      this.getSelectedMeshes().forEach((mesh) => {
        if (!this.isShapeMesh(mesh)) {
          return;
        }
        this.applySolidShapeMaterial(mesh, hex);
        const meta = mesh.metadata || (mesh.metadata = {});
        if (!meta.shapeSpec) {
          meta.shapeSpec = { kind: "unknown", color: hex };
        }
        meta.shapeSpec.color = hex;
      });
    },
    inferAdjustShapeKind(mesh) {
      const spec = mesh.metadata?.shapeSpec;
      const rawKind =
        typeof spec?.kind === "string" ? spec.kind.trim().toLowerCase() : "";
      if (rawKind === "cube" || rawKind === "box") {
        return "cube";
      }
      if (rawKind === "sphere" || rawKind === "ball") {
        return "sphere";
      }
      if (rawKind === "ellipsoid") {
        return "ellipsoid";
      }
      const primitiveKind = inferPrimitiveKindFromSpec(spec, mesh.name);
      if (primitiveKind) {
        return primitiveKind;
      }
      if (rawKind === "polyhedron" || rawKind === "poly") {
        return "polyhedron";
      }
      if (Number.isFinite(spec?.boxW) || Number.isFinite(spec?.boxH) || Number.isFinite(spec?.boxD)) {
        return "cube";
      }
      if (Number.isFinite(spec?.sphereRadius)) {
        return "sphere";
      }
      if (
        Number.isFinite(spec?.ellipsoidRx) ||
        Number.isFinite(spec?.ellipsoidRy) ||
        Number.isFinite(spec?.ellipsoidRz)
      ) {
        return "ellipsoid";
      }
      if (Number.isFinite(spec?.polyType) || Number.isFinite(spec?.polySize)) {
        return "polyhedron";
      }
      const n = (mesh.name || "").toLowerCase();
      if (n.includes("shape-box") || n.includes("shape-cube") || n.includes("box") || n.includes("cube")) {
        return "cube";
      }
      if (n.includes("shape-sphere") || n.includes("ball") || (n.includes("sphere") && !n.includes("ellipsoid"))) {
        return "sphere";
      }
      if (n.includes("shape-ellipsoid") || n.includes("ellipsoid")) {
        return "ellipsoid";
      }
      const primitiveFromName = inferPrimitiveKindFromSpec(null, mesh.name);
      if (primitiveFromName) {
        return primitiveFromName;
      }
      if (n.includes("shape-poly") || n.includes("polyhedron") || n.includes("poly")) {
        return "polyhedron";
      }
      return "unknown";
    },
    hydrateAdjustFormFromSelection() {
      if (this.selectedMeshNames.length !== 1 || !this.scene) {
        return;
      }
      if (
        typeof document !== "undefined" &&
        (document.activeElement?.closest?.(".tool-details-adjust") ||
          document.activeElement?.closest?.(".properties-panel-body"))
      ) {
        return;
      }
      const name = this.selectedMeshNames[0];
      const mesh = this.getMeshByName(name);
      if (!mesh) {
        return;
      }
      this.adjustForm.meshName = name;
      this.adjustForm.posX = mesh.position.x;
      this.adjustForm.posY = mesh.position.y;
      this.adjustForm.posZ = mesh.position.z;
      const euler = mesh.rotationQuaternion
        ? mesh.rotationQuaternion.toEulerAngles()
        : mesh.rotation;
      this.adjustForm.rotX = euler.x;
      this.adjustForm.rotY = euler.y;
      this.adjustForm.rotZ = euler.z;
      this.adjustForm.scaleX = mesh.scaling.x;
      this.adjustForm.scaleY = mesh.scaling.y;
      this.adjustForm.scaleZ = mesh.scaling.z;
      this.adjustForm.color = this.getMeshDyeColorHex(mesh);
      const spec = mesh.metadata?.shapeSpec;
      this.adjustForm.shapeKind = this.inferAdjustShapeKind(mesh);
      if (spec?.kind === "cube") {
        this.adjustForm.boxW = Math.max(0.01, Number(spec.boxW) || 1);
        this.adjustForm.boxH = Math.max(0.01, Number(spec.boxH) || 1);
        this.adjustForm.boxD = Math.max(0.01, Number(spec.boxD) || 1);
      } else if (this.adjustForm.shapeKind === "cube") {
        const bi = mesh.getBoundingInfo();
        const ex = bi?.boundingBox?.extendSize;
        this.adjustForm.boxW = ex ? Math.max(0.01, ex.x * 2) : 1;
        this.adjustForm.boxH = ex ? Math.max(0.01, ex.y * 2) : 1;
        this.adjustForm.boxD = ex ? Math.max(0.01, ex.z * 2) : 1;
      }
      if (spec?.kind === "sphere") {
        this.adjustForm.sphereRadius = Math.max(0.01, Number(spec.sphereRadius) || 0.5);
      } else if (this.adjustForm.shapeKind === "sphere") {
        const bi = mesh.getBoundingInfo();
        const ex = bi?.boundingBox?.extendSize;
        const r = ex ? Math.max(ex.x, ex.y, ex.z) : 0.5;
        this.adjustForm.sphereRadius = Math.max(0.01, r);
      }
      if (spec?.kind === "ellipsoid") {
        this.adjustForm.ellipsoidRx = Math.max(0.01, Number(spec.ellipsoidRx) || 0.5);
        this.adjustForm.ellipsoidRy = Math.max(0.01, Number(spec.ellipsoidRy) || 0.5);
        this.adjustForm.ellipsoidRz = Math.max(0.01, Number(spec.ellipsoidRz) || 0.8);
      } else if (this.adjustForm.shapeKind === "ellipsoid") {
        const bi = mesh.getBoundingInfo();
        const ex = bi?.boundingBox?.extendSize;
        this.adjustForm.ellipsoidRx = ex ? Math.max(0.01, ex.x) : 0.5;
        this.adjustForm.ellipsoidRy = ex ? Math.max(0.01, ex.y) : 0.5;
        this.adjustForm.ellipsoidRz = ex ? Math.max(0.01, ex.z) : 0.8;
      }
      if (spec?.kind === "polyhedron") {
        this.adjustForm.polyType = Number.isFinite(spec.polyType) ? spec.polyType : 0;
        this.adjustForm.polySize = Math.max(0.01, Number(spec.polySize) || 1);
      } else if (this.adjustForm.shapeKind === "polyhedron") {
        this.adjustForm.polyType = 0;
        this.adjustForm.polySize = 1;
      }
      if (
        spec?.kind === "cylinder" ||
        spec?.kind === "cone" ||
        spec?.kind === "frustum" ||
        spec?.kind === "prismFrustum" ||
        isPrimitiveShapeKind(this.adjustForm.shapeKind)
      ) {
        hydratePrimitiveParamsToTarget(this.adjustForm, spec, mesh);
      }
    },
    clampAdjustScale(v) {
      const n = Number(v);
      if (!Number.isFinite(n)) {
        return 1;
      }
      return Math.max(0.05, n);
    },
    applyAdjustTransformFromForm() {
      if (this.selectedMeshNames.length !== 1) {
        return;
      }
      const mesh = this.getMeshByName(this.selectedMeshNames[0]);
      if (!mesh) {
        return;
      }
      mesh.position.set(
        Number(this.adjustForm.posX) || 0,
        Number(this.adjustForm.posY) || 0,
        Number(this.adjustForm.posZ) || 0
      );
      mesh.rotationQuaternion = null;
      mesh.rotation.set(
        Number(this.adjustForm.rotX) || 0,
        Number(this.adjustForm.rotY) || 0,
        Number(this.adjustForm.rotZ) || 0
      );
      mesh.scaling.set(
        this.clampAdjustScale(this.adjustForm.scaleX),
        this.clampAdjustScale(this.adjustForm.scaleY),
        this.clampAdjustScale(this.adjustForm.scaleZ)
      );
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
    },
    applyAdjustNameFromForm() {
      if (this.selectedMeshNames.length !== 1 || !this.scene) {
        return;
      }
      const oldName = this.selectedMeshNames[0];
      const mesh = this.getMeshByName(oldName);
      if (!mesh) {
        return;
      }
      const raw = typeof this.adjustForm.meshName === "string" ? this.adjustForm.meshName.trim() : "";
      const base = raw || oldName;
      let nextName = base;
      if (nextName !== oldName) {
        let idx = 1;
        while (this.getMeshByName(nextName)) {
          nextName = `${base}-${idx}`;
          idx += 1;
        }
      }
      if (nextName === oldName) {
        this.adjustForm.meshName = oldName;
        return;
      }
      mesh.name = nextName;
      this.selectedMeshNames = [nextName];
      if (this.hoveredMeshName === oldName) {
        this.hoveredMeshName = nextName;
      }
      if (this.deletePressCandidateName === oldName) {
        this.deletePressCandidateName = nextName;
      }
      this.adjustForm.meshName = nextName;
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
    },
    applyAdjustColorFromForm() {
      if (this.selectedMeshNames.length !== 1) {
        return;
      }
      const mesh = this.getMeshByName(this.selectedMeshNames[0]);
      if (!mesh) {
        return;
      }
      const hex =
        typeof this.adjustForm.color === "string" && this.adjustForm.color.startsWith("#")
          ? this.adjustForm.color
          : "#64748b";
      this.applySolidShapeMaterial(mesh, hex);
      const meta = mesh.metadata || (mesh.metadata = {});
      if (!meta.shapeSpec) {
        meta.shapeSpec = { kind: this.inferAdjustShapeKind(mesh), color: hex };
      }
      meta.shapeSpec.color = hex;
    },
    rebuildAdjustShapeFromForm() {
      if (this.selectedMeshNames.length !== 1 || !this.scene) {
        return;
      }
      const oldName = this.selectedMeshNames[0];
      const old = this.getMeshByName(oldName);
      if (!old || !this.isShapeMesh(old)) {
        return;
      }
      const kind = this.adjustForm.shapeKind;
      if (!REBUILDABLE_SHAPE_KINDS.includes(kind)) {
        return;
      }
      const pos = old.position.clone();
      const rot = old.rotation.clone();
      const sc = old.scaling.clone();
      const color =
        typeof this.adjustForm.color === "string" && this.adjustForm.color.startsWith("#")
          ? this.adjustForm.color
          : this.getMeshDyeColorHex(old);
      const prevMeta = old.metadata || {};
      const prevHidden = prevMeta.userHidden;
      old.dispose();
      const baseMeta = {};
      if (prevHidden === true || prevHidden === false) {
        baseMeta.userHidden = prevHidden;
      }
      let mesh;
      if (kind === "cube") {
        const w = Math.max(0.01, Number(this.adjustForm.boxW) || 1);
        const h = Math.max(0.01, Number(this.adjustForm.boxH) || 1);
        const d = Math.max(0.01, Number(this.adjustForm.boxD) || 1);
        mesh = MeshBuilder.CreateBox(
          oldName,
          { width: w, height: h, depth: d },
          this.scene
        );
        mesh.metadata = {
          ...baseMeta,
          shapeSpec: {
            kind: "cube",
            color,
            boxW: w,
            boxH: h,
            boxD: d
          }
        };
      } else if (kind === "sphere") {
        const r = Math.max(0.01, Number(this.adjustForm.sphereRadius) || 0.5);
        mesh = MeshBuilder.CreateSphere(
          oldName,
          { diameter: r * 2, segments: 32 },
          this.scene
        );
        mesh.metadata = {
          ...baseMeta,
          shapeSpec: {
            kind: "sphere",
            color,
            sphereRadius: r
          }
        };
      } else if (kind === "ellipsoid") {
        const rx = Math.max(0.01, Number(this.adjustForm.ellipsoidRx) || 0.5);
        const ry = Math.max(0.01, Number(this.adjustForm.ellipsoidRy) || 0.5);
        const rz = Math.max(0.01, Number(this.adjustForm.ellipsoidRz) || 0.8);
        mesh = MeshBuilder.CreateSphere(
          oldName,
          { diameterX: rx * 2, diameterY: ry * 2, diameterZ: rz * 2, segments: 32 },
          this.scene
        );
        mesh.metadata = {
          ...baseMeta,
          shapeSpec: {
            kind: "ellipsoid",
            color,
            ellipsoidRx: rx,
            ellipsoidRy: ry,
            ellipsoidRz: rz
          }
        };
      } else if (isPrimitiveShapeKind(kind)) {
        const params = pickPrimitiveParams(this.adjustForm);
        mesh = buildPrimitiveShapeMesh(this.scene, oldName, kind, params);
        mesh.metadata = {
          ...baseMeta,
          shapeSpec: {
            color,
            ...buildPrimitiveShapeSpecFields(kind, params)
          }
        };
      } else {
        const size = Math.max(0.01, Number(this.adjustForm.polySize) || 1);
        const type = Number.isFinite(this.adjustForm.polyType) ? this.adjustForm.polyType : 0;
        mesh = MeshBuilder.CreatePolyhedron(oldName, { type, size }, this.scene);
        mesh.metadata = {
          ...baseMeta,
          shapeSpec: {
            kind: "polyhedron",
            color,
            polyType: type,
            polySize: size
          }
        };
      }
      if (prevHidden === true) {
        if (this.shouldShowHiddenAsGhost()) {
          mesh.isVisible = true;
          mesh.visibility = VISIBILITY_TOOL_GHOST_ALPHA;
        } else {
          mesh.isVisible = false;
          mesh.visibility = 1;
        }
      }
      mesh.position.copyFrom(pos);
      mesh.rotationQuaternion = null;
      mesh.rotation.copyFrom(rot);
      mesh.scaling.copyFrom(sc);
      this.applySolidShapeMaterial(mesh, color);
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
      this.hydrateAdjustFormFromSelection();
    },
};
