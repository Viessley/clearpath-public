package com.clearpath.backend.dto;

import com.clearpath.backend.entity.GamePlanStep;

/**
 * Response for POST /api/game-plan. Mirrors the fields the frontend reads
 * (id, step, title, description, detail, links) without exposing the entity
 * (kbId / createdAt stay internal).
 */
public class GamePlanStepResponse {
    private Long id;
    private Integer step;
    private String title;
    private String description;
    private String detail;
    private String links;

    public static GamePlanStepResponse from(GamePlanStep s) {
        GamePlanStepResponse r = new GamePlanStepResponse();
        r.id = s.getId();
        r.step = s.getStep();
        r.title = s.getTitle();
        r.description = s.getDescription();
        r.detail = s.getDetail();
        r.links = s.getLinks();
        return r;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Integer getStep() { return step; }
    public void setStep(Integer step) { this.step = step; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getDetail() { return detail; }
    public void setDetail(String detail) { this.detail = detail; }
    public String getLinks() { return links; }
    public void setLinks(String links) { this.links = links; }
}
