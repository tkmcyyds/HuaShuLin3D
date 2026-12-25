/**
 * 云端项目 API（模拟云端，实际由后端写入本地 hslproject 目录）
 * 路径: frontend/src/api/projects.js
 */

function authHeaders(token) {
  return {
    Authorization: `Bearer ${token}`
  };
}

async function readErrorMessage(response) {
  try {
    const text = await response.text();
    if (text) {
      if (response.status === 404) {
        return "云端接口未就绪，请确认后端已重启（8086 端口）后再试。";
      }
      try {
        const json = JSON.parse(text);
        if (json?.message) {
          return json.message;
        }
        if (json?.error && json?.status) {
          return json.error;
        }
      } catch {
        return text;
      }
      return text;
    }
  } catch {
    /* ignore */
  }
  return `请求失败（${response.status}）`;
}

/** 获取云端项目列表 */
export async function listCloudProjects(token) {
  const response = await fetch("/api/projects", {
    headers: authHeaders(token)
  });
  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
  }
  return response.json();
}

/** 新建云端项目 */
export async function createCloudProject(token, projectsName, zipBlob) {
  const form = new FormData();
  form.append("projectsName", projectsName);
  form.append("file", zipBlob, `${projectsName}.zip`);
  const response = await fetch("/api/projects", {
    method: "POST",
    headers: authHeaders(token),
    body: form
  });
  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
  }
  return response.json();
}

/** 覆盖已有云端项目 */
export async function updateCloudProjectFile(token, projectsId, zipBlob) {
  const form = new FormData();
  form.append("file", zipBlob, "project.zip");
  const response = await fetch(`/api/projects/${encodeURIComponent(projectsId)}/file`, {
    method: "PUT",
    headers: authHeaders(token),
    body: form
  });
  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
  }
  return response.json();
}

/** 下载云端项目 zip，返回 ArrayBuffer */
export async function downloadCloudProjectFile(token, projectsId) {
  const response = await fetch(`/api/projects/${encodeURIComponent(projectsId)}/file`, {
    headers: authHeaders(token)
  });
  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
  }
  return response.arrayBuffer();
}
