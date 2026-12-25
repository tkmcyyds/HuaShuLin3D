package com.wms.huashulin3d.auth;

/**
 * Access token issued at login; {@link #expiresAtEpochMilli()} is when the client must re-authenticate.
 */
public record IssuedToken(String token, long expiresAtEpochMilli) {
}
