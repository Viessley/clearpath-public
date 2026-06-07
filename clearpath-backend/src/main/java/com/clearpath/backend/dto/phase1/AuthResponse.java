package com.clearpath.backend.dto.phase1;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Response for /api/auth/register and /api/auth/login.
 * Null fields are omitted so success and error payloads stay clean while
 * preserving the exact field names the frontend reads (error/token/userId/...).
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public class AuthResponse {
    private String message;
    private String token;
    private String email;
    private String nickname;
    private Long userId;
    private String error;

    public static AuthResponse error(String error) {
        AuthResponse r = new AuthResponse();
        r.error = error;
        return r;
    }

    public static AuthResponse registered(String message, String email) {
        AuthResponse r = new AuthResponse();
        r.message = message;
        r.email = email;
        return r;
    }

    public static AuthResponse loggedIn(String message, String token, String email, String nickname, Long userId) {
        AuthResponse r = new AuthResponse();
        r.message = message;
        r.token = token;
        r.email = email;
        r.nickname = nickname;
        r.userId = userId;
        return r;
    }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
    public String getToken() { return token; }
    public void setToken(String token) { this.token = token; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getNickname() { return nickname; }
    public void setNickname(String nickname) { this.nickname = nickname; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getError() { return error; }
    public void setError(String error) { this.error = error; }
}
