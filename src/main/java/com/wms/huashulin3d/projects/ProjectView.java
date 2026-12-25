package com.wms.huashulin3d.projects;

/**
 * 云端项目列表项（API 输出）
 */
public class ProjectView {

    private String projectsId;
    private String projectsName;
    private String path;

    public static ProjectView from(Project project) {
        if (project == null) {
            return null;
        }
        ProjectView view = new ProjectView();
        view.projectsId = project.getProjectsId();
        view.projectsName = project.getProjectsName();
        view.path = project.getPath();
        return view;
    }

    public String getProjectsId() {
        return projectsId;
    }

    public String getProjectsName() {
        return projectsName;
    }

    public String getPath() {
        return path;
    }
}
