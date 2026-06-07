package com.clearpath.backend.dto.phase1;

import java.util.Map;

/**
 * Request body for POST /api/drivers-license/ai/chat.
 * session is a dynamic answer map (questionId -> value), so it stays a Map;
 * the rest are typed, removing the previous unchecked cast.
 */
public class AiChatRequest {
    private Map<String, String> session;
    private String userMessage;
    private String stuckAt;
    private String systemHint;

    public Map<String, String> getSession() { return session; }
    public void setSession(Map<String, String> session) { this.session = session; }
    public String getUserMessage() { return userMessage; }
    public void setUserMessage(String userMessage) { this.userMessage = userMessage; }
    public String getStuckAt() { return stuckAt; }
    public void setStuckAt(String stuckAt) { this.stuckAt = stuckAt; }
    public String getSystemHint() { return systemHint; }
    public void setSystemHint(String systemHint) { this.systemHint = systemHint; }
}
