package com.wms.huashulin3d.projects;

import java.util.List;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.wms.huashulin3d.auth.AuthService;
import com.wms.huashulin3d.auth.JwtTokenService;
import com.wms.huashulin3d.auth.UserAccount;

import io.jsonwebtoken.JwtException;

@RestController
@RequestMapping("/api/projects")
public class ProjectsController {

    private final ProjectsService projectsService;
    private final JwtTokenService jwtTokenService;
    private final AuthService authService;

    public ProjectsController(
            ProjectsService projectsService,
            JwtTokenService jwtTokenService,
            AuthService authService) {
        this.projectsService = projectsService;
        this.jwtTokenService = jwtTokenService;
        this.authService = authService;
    }

    /** 列出所有云端项目 */
    @GetMapping
    public List<ProjectView> listProjects(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        requireAuthenticatedUser(authorization);
        return projectsService.listProjects();
    }

    /** 新建云端项目 */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProjectView createProject(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
            @RequestParam("projectsName") String projectsName,
            @RequestParam("file") MultipartFile file) {
        requireAuthenticatedUser(authorization);
        return projectsService.createProject(projectsName, file);
    }

    /** 覆盖已有云端项目 zip */
    @PutMapping(path = "/{projectsId}/file", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProjectView updateProjectFile(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
            @PathVariable("projectsId") String projectsId,
            @RequestParam("file") MultipartFile file) {
        requireAuthenticatedUser(authorization);
        return projectsService.updateProjectFile(projectsId, file);
    }

    /** 下载云端项目 zip */
    @GetMapping("/{projectsId}/file")
    public ResponseEntity<byte[]> downloadProjectFile(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
            @PathVariable("projectsId") String projectsId) {
        requireAuthenticatedUser(authorization);
        ProjectView project = projectsService.findById(projectsId);
        if (project == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "项目不存在");
        }
        byte[] bytes = projectsService.readProjectZip(projectsId);
        String filename = sanitizeFilename(project.getProjectsName()) + ".zip";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(bytes);
    }

    private UserAccount requireAuthenticatedUser(String authorization) {
        if (!StringUtils.hasText(authorization) || !authorization.startsWith("Bearer ")) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "缺少或无效的认证头");
        }
        String token = authorization.substring("Bearer ".length()).trim();
        if (!StringUtils.hasText(token)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "缺少令牌");
        }
        String userId;
        try {
            userId = jwtTokenService.parseUserId(token);
        } catch (JwtException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "令牌无效或已过期");
        }
        UserAccount account = authService.findByUserId(userId);
        if (account == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "用户不存在");
        }
        if ("banned".equals(account.getCharacter())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "用户禁用");
        }
        return account;
    }

    private String sanitizeFilename(String name) {
        if (!StringUtils.hasText(name)) {
            return "project";
        }
        return name.replaceAll("[\\\\/:*?\"<>|]", "_");
    }
}
