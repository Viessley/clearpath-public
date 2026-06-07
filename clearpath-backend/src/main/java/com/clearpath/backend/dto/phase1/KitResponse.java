package com.clearpath.backend.dto.phase1;

import com.clearpath.backend.entity.Kit;

/**
 * Response for kit list / get. Mirrors the fields the frontend reads
 * (id, title, serviceType, status, createdAt, content) without exposing the
 * JPA entity directly.
 */
public class KitResponse {
    private Long id;
    private Long userId;
    private String title;
    private String serviceType;
    private String status;
    private String createdAt;
    private String content;

    public static KitResponse from(Kit kit) {
        KitResponse r = new KitResponse();
        r.id = kit.getId();
        r.userId = kit.getUserId();
        r.title = kit.getTitle();
        r.serviceType = kit.getServiceType();
        r.status = kit.getStatus();
        r.createdAt = kit.getCreatedAt() != null ? kit.getCreatedAt().toString() : null;
        r.content = kit.getContent();
        return r;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getServiceType() { return serviceType; }
    public void setServiceType(String serviceType) { this.serviceType = serviceType; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }
}
