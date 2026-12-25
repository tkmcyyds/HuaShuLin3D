package com.wms.huashulin3d.auth;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import io.jsonwebtoken.JwtException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final CaptchaService captchaService;
    private final JwtTokenService jwtTokenService;

    public AuthController(AuthService authService, CaptchaService captchaService, JwtTokenService jwtTokenService) {
        this.authService = authService;
        this.captchaService = captchaService;
        this.jwtTokenService = jwtTokenService;
    }

    @PostMapping("/login")
    public AuthResponse login(@RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @PostMapping("/register")
    public AuthResponse register(@RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @GetMapping("/captcha")
    public CaptchaGenerateResponse generateCaptcha() {
        return captchaService.generate();
    }

    @GetMapping("/captcha/refresh")
    public CaptchaGenerateResponse refreshCaptcha(@RequestParam("captchaId") String captchaId) {
        return captchaService.refresh(captchaId);
    }

    @PostMapping("/captcha/verify")
    public CaptchaVerifyResponse verifyCaptcha(@RequestBody CaptchaVerifyRequest request) {
        return captchaService.verify(request.getCaptchaId(), request.getCode());
    }

    @GetMapping("/user")
    public UserView getUser(@RequestParam("userId") String userId) {
        return UserView.from(authService.findByUserId(userId));
    }

    /**
     * Validates the Bearer JWT (same 7-day window as at login). Returns current profile or 401 if expired/invalid.
     */
    @GetMapping("/session")
    public UserView session(@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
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
        return UserView.from(account);
    }
}
