package com.clearpath.backend.dto.phase1;

/** Request body for POST /api/kits/save */
public class SaveKitRequest {
    private Long userId;
    private String title;
    private String serviceType;
    private String content;

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getServiceType() { return serviceType; }
    public void setServiceType(String serviceType) { this.serviceType = serviceType; }
    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }
}
