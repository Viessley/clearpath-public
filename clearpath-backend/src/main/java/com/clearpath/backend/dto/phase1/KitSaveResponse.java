package com.clearpath.backend.dto.phase1;

/** Response for POST /api/kits/save. Field is kitId (frontend reads result.kitId). */
public class KitSaveResponse {
    private String message;
    private Long kitId;

    public KitSaveResponse() {}
    public KitSaveResponse(String message, Long kitId) {
        this.message = message;
        this.kitId = kitId;
    }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
    public Long getKitId() { return kitId; }
    public void setKitId(Long kitId) { this.kitId = kitId; }
}
