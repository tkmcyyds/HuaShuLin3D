/**
 * 在云端项目目录生成示例 .zip（内含 project.hsl），并输出需写入 projects 表的 SQL
 * 用法: node frontend/scripts/gen-sample-cloud-projects.mjs
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLOUD_ROOT =
  process.env.CLOUD_PROJECT_ROOT ||
  "./hslproject";

const HSL_FORMAT_ID = "HuaShuLin3D";
const HSL_FORMAT_VERSION = 1;
const HSL_MAIN_FILENAME = "project.hsl";

const DEFAULT_CAMERA = {
  alpha: 0.7853981633974483,
  beta: 1.0478642382083163,
  radius: 28,
  target: { x: 0, y: 1, z: 0 }
};

const DEFAULT_CANVAS = {
  showGround: true,
  showAxes: false,
  showGrid: false
};

/** 基元形状默认参数字段 */
function baseSpecFields(overrides = {}) {
  return {
    fillType: "solid",
    fillOpacity: 0,
    boxW: 1,
    boxH: 1,
    boxD: 1,
    sphereRadius: 0.5,
    ellipsoidRx: 0.5,
    ellipsoidRy: 0.5,
    ellipsoidRz: 0.8,
    polyType: 0,
    polySize: 1,
    cylRadius: 0.5,
    cylHeight: 1,
    coneRadius: 0.5,
    coneHeight: 1,
    frustumRadiusBottom: 0.5,
    frustumRadiusTop: 0.3,
    frustumHeight: 1,
    prismSides: 6,
    prismBottomSize: 1,
    prismTopSize: 0.6,
    prismHeight: 1,
    ...overrides
  };
}

/** 构建单个形状记录 */
function shape(name, x, y, z, spec, rotation = { x: 0, y: 0, z: 0 }) {
  return {
    name,
    position: { x, y, z },
    scaling: { x: 1, y: 1, z: 1 },
    shapeSpec: spec,
    rotation
  };
}

/** 构建完整 .hsl 文档 */
function buildDocument(shapes, meshIndex) {
  return {
    format: HSL_FORMAT_ID,
    version: HSL_FORMAT_VERSION,
    savedAt: new Date().toISOString(),
    meshIndex,
    selectedMeshNames: [],
    lightDirection: { x: 0, y: 1, z: 0 },
    camera: DEFAULT_CAMERA,
    canvasSettings: DEFAULT_CANVAS,
    shapes,
    customDraw: null,
    sceneHierarchy: null
  };
}

/** 示例项目定义 */
const SAMPLE_PROJECTS = [
  {
    id: "e001cubesample01",
    name: "示例-基础立方体",
    shapes: [
      shape("shape-box-0", 0, 0.5, 0, {
        kind: "cube",
        color: "#64748b",
        ...baseSpecFields({ boxW: 1.2, boxH: 1.2, boxD: 1.2 })
      })
    ]
  },
  {
    id: "e002spheresmpl02",
    name: "示例-球体与椭球",
    shapes: [
      shape("shape-sphere-0", -1.2, 0.5, 0, {
        kind: "sphere",
        color: "#ef4444",
        ...baseSpecFields({ sphereRadius: 0.5 })
      }),
      shape("shape-ellipsoid-1", 1.2, 0.6, 0, {
        kind: "ellipsoid",
        color: "#3b82f6",
        ...baseSpecFields({ ellipsoidRx: 0.4, ellipsoidRy: 0.7, ellipsoidRz: 0.4 })
      })
    ]
  },
  {
    id: "e003cylindersm03",
    name: "示例-柱体组合",
    shapes: [
      shape("shape-cylinder-0", -1.5, 0.5, 0, {
        kind: "cylinder",
        color: "#22c55e",
        ...baseSpecFields({ cylRadius: 0.4, cylHeight: 1 })
      }),
      shape("shape-cone-1", 0, 0.5, 0, {
        kind: "cone",
        color: "#f97316",
        ...baseSpecFields({ coneRadius: 0.45, coneHeight: 1 })
      }),
      shape("shape-frustum-2", 1.5, 0.5, 0, {
        kind: "frustum",
        color: "#a855f7",
        ...baseSpecFields({
          frustumRadiusBottom: 0.5,
          frustumRadiusTop: 0.25,
          frustumHeight: 1
        })
      })
    ]
  },
  {
    id: "e004polyhedsm04",
    name: "示例-多面体",
    shapes: [
      shape("shape-poly-0", -1.2, 0.5, 0, {
        kind: "polyhedron",
        color: "#eab308",
        ...baseSpecFields({ polyType: 0, polySize: 1 })
      }),
      shape("shape-poly-1", 0, 0.5, 0, {
        kind: "polyhedron",
        color: "#06b6d4",
        ...baseSpecFields({ polyType: 1, polySize: 0.9 })
      }),
      shape("shape-poly-2", 1.2, 0.5, 0, {
        kind: "polyhedron",
        color: "#ec4899",
        ...baseSpecFields({ polyType: 2, polySize: 0.85 })
      })
    ]
  },
  {
    id: "e005colorblocks5",
    name: "示例-彩色积木",
    shapes: [
      shape("shape-box-base", 0, 0.25, 0, {
        kind: "cube",
        color: "#475569",
        ...baseSpecFields({ boxW: 2, boxH: 0.5, boxD: 2 })
      }),
      shape("shape-box-red", -0.5, 0.85, -0.5, {
        kind: "cube",
        color: "#dc2626",
        ...baseSpecFields({ boxW: 0.8, boxH: 0.8, boxD: 0.8 })
      }),
      shape("shape-box-green", 0.5, 0.85, -0.5, {
        kind: "cube",
        color: "#16a34a",
        ...baseSpecFields({ boxW: 0.8, boxH: 0.8, boxD: 0.8 })
      }),
      shape("shape-box-blue", 0, 1.45, 0.5, {
        kind: "cube",
        color: "#2563eb",
        ...baseSpecFields({ boxW: 0.8, boxH: 0.8, boxD: 0.8 })
      })
    ]
  }
];

async function writeProjectZip(project) {
  const doc = buildDocument(project.shapes, project.shapes.length);
  const zip = new JSZip();
  zip.file(HSL_MAIN_FILENAME, JSON.stringify(doc, null, 2));
  const buffer = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 }
  });
  const zipPath = path.join(CLOUD_ROOT, `${project.id}.zip`);
  await fs.writeFile(zipPath, buffer);
  return zipPath;
}

async function main() {
  await fs.mkdir(CLOUD_ROOT, { recursive: true });

  const results = [];
  for (const project of SAMPLE_PROJECTS) {
    const zipPath = await writeProjectZip(project);
    results.push({ ...project, zipPath });
    console.log(`已生成: ${zipPath}`);
  }

  console.log("\n-- 可执行的 SQL（插入 projects 表，已存在则跳过） --");
  for (const { id, name, zipPath } of results) {
    const escapedPath = zipPath.replace(/\\/g, "\\\\");
    const escapedName = name.replace(/'/g, "''");
    console.log(
      `INSERT IGNORE INTO \`projects\` (\`projects_id\`, \`projects_name\`, \`path\`) VALUES ('${id}', '${escapedName}', '${escapedPath}');`
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
