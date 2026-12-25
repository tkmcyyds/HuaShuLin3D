package com.wms.huashulin3d.projects;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import jakarta.annotation.PostConstruct;

@Service
public class ProjectsService {

    private final JdbcTemplate jdbcTemplate;
    private final Path cloudRoot;

    public ProjectsService(
            JdbcTemplate jdbcTemplate,
            @Value("${app.cloud-project-root}") String cloudProjectRoot) {
        this.jdbcTemplate = jdbcTemplate;
        this.cloudRoot = Paths.get(cloudProjectRoot).toAbsolutePath().normalize();
    }

    /** 启动时确保云端目录存在，并将数据库 path 同步到当前配置目录 */
    @PostConstruct
    public void ensureCloudRootExists() {
        try {
            Files.createDirectories(cloudRoot);
            syncProjectPathsInDatabase();
        } catch (IOException e) {
            throw new IllegalStateException("无法创建云端项目目录: " + cloudRoot, e);
        }
    }

    /** 将 projects 表中的 path 统一修正为当前云端目录下的 zip 路径 */
    private void syncProjectPathsInDatabase() throws IOException {
        List<Project> projects = jdbcTemplate.query(
            "SELECT `projects_id`, `projects_name`, `path` FROM `projects`",
            (resultSet, rowNum) -> mapProject(resultSet)
        );
        for (Project project : projects) {
            String projectsId = project.getProjectsId();
            if (!StringUtils.hasText(projectsId)) {
                continue;
            }
            Path targetPath = buildProjectZipPath(projectsId);
            Path storedPath = StringUtils.hasText(project.getPath())
                ? Paths.get(project.getPath()).normalize()
                : null;
            if (storedPath != null
                && !storedPath.equals(targetPath)
                && Files.isRegularFile(storedPath)
                && !Files.isRegularFile(targetPath)) {
                Files.createDirectories(targetPath.getParent());
                Files.move(storedPath, targetPath, StandardCopyOption.REPLACE_EXISTING);
            }
            jdbcTemplate.update(
                "UPDATE `projects` SET `path` = ? WHERE `projects_id` = ?",
                targetPath.toString(),
                projectsId
            );
        }
    }

    /** 当前云端目录下项目 zip 的标准路径 */
    private Path buildProjectZipPath(String projectsId) {
        return cloudRoot.resolve(projectsId + ".zip").normalize();
    }

    public List<ProjectView> listProjects() {
        return jdbcTemplate.query(
            "SELECT `projects_id`, `projects_name`, `path` FROM `projects` ORDER BY `projects_name`",
            (resultSet, rowNum) -> ProjectView.from(mapProject(resultSet))
        );
    }

    public ProjectView findById(String projectsId) {
        List<Project> rows = jdbcTemplate.query(
            "SELECT `projects_id`, `projects_name`, `path` FROM `projects` WHERE `projects_id` = ?",
            (resultSet, rowNum) -> mapProject(resultSet),
            projectsId
        );
        return rows.isEmpty() ? null : ProjectView.from(rows.get(0));
    }

    /** 新建云端项目：写入 zip 并插入数据库 */
    public ProjectView createProject(String projectsName, MultipartFile file) {
        String name = clean(projectsName);
        if (!StringUtils.hasText(name)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "项目名称不能为空");
        }
        if (name.length() > 255) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "项目名称过长");
        }
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "项目文件不能为空");
        }

        String projectsId = generateProjectId();
        Path zipPath = buildProjectZipPath(projectsId);
        saveUploadedZip(file, zipPath);

        String storedPath = zipPath.toString();
        jdbcTemplate.update(
            "INSERT INTO `projects` (`projects_id`, `projects_name`, `path`) VALUES (?, ?, ?)",
            projectsId,
            name,
            storedPath
        );
        return findById(projectsId);
    }

    /** 覆盖已有云端项目的 zip 文件 */
    public ProjectView updateProjectFile(String projectsId, MultipartFile file) {
        String id = clean(projectsId);
        if (!StringUtils.hasText(id)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "项目 ID 无效");
        }
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "项目文件不能为空");
        }

        ProjectView existing = findById(id);
        if (existing == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "项目不存在");
        }

        Path zipPath = buildProjectZipPath(id);
        saveUploadedZip(file, zipPath);
        jdbcTemplate.update(
            "UPDATE `projects` SET `path` = ? WHERE `projects_id` = ?",
            zipPath.toString(),
            id
        );
        return findById(id);
    }

    /** 读取云端项目 zip 字节 */
    public byte[] readProjectZip(String projectsId) {
        ProjectView project = findById(projectsId);
        if (project == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "项目不存在");
        }
        Path zipPath = buildProjectZipPath(projectsId);
        if (!Files.isRegularFile(zipPath)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "项目文件不存在");
        }
        try {
            return Files.readAllBytes(zipPath);
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "读取项目文件失败");
        }
    }

    private void saveUploadedZip(MultipartFile file, Path target) {
        try {
            Files.createDirectories(target.getParent());
            file.transferTo(target);
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "保存项目文件失败");
        }
    }

    private Project mapProject(ResultSet resultSet) throws SQLException {
        Project project = new Project();
        project.setProjectsId(resultSet.getString("projects_id"));
        project.setProjectsName(resultSet.getString("projects_name"));
        project.setPath(resultSet.getString("path"));
        return project;
    }

    /** 生成 16 位项目 ID */
    private String generateProjectId() {
        return UUID.randomUUID().toString().replace("-", "").substring(0, 16);
    }

    private String clean(String value) {
        return value == null ? "" : value.trim();
    }
}
