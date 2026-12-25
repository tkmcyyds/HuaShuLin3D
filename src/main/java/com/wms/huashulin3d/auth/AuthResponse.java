package com.wms.huashulin3d.auth;

public class AuthResponse {

    private final boolean success;
    private final String message;
    private final UserView user;
    private final String token;
    private final Long tokenExpiresAt;

    public AuthResponse(boolean success, String message, UserView user, String token, Long tokenExpiresAt) {
        this.success = success;
        this.message = message;
        this.user = user;
        this.token = token;
        this.tokenExpiresAt = tokenExpiresAt;
    }

    public boolean isSuccess() {
        return success;
    }

    public String getMessage() {
        return message;
    }

    public UserView getUser() {
        return user;
    }

    public String getToken() {
        return token;
    }

    public Long getTokenExpiresAt() {
        return tokenExpiresAt;
    }

    public static AuthResponse success(String message, UserAccount userAccount, IssuedToken issuedToken) {
        return new AuthResponse(true, message, UserView.from(userAccount), issuedToken.token(), issuedToken.expiresAtEpochMilli());
    }

    public static AuthResponse failure(String message) {
        return new AuthResponse(false, message, null, null, null);
    }
}
