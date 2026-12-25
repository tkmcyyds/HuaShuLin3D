package com.wms.huashulin3d.auth;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
public class AuthService {

    private final JdbcTemplate jdbcTemplate;
    private final JwtTokenService jwtTokenService;
    private final PasswordEncoder passwordEncoder;

    public AuthService(JdbcTemplate jdbcTemplate, JwtTokenService jwtTokenService) {
        this.jdbcTemplate = jdbcTemplate;
        this.jwtTokenService = jwtTokenService;
        this.passwordEncoder = new BCryptPasswordEncoder();
    }

    public AuthResponse login(LoginRequest request) {
        String userId = clean(request.getUserId());
        String password = clean(request.getPassword());
        if (!StringUtils.hasText(userId) || !StringUtils.hasText(password)) {
            return AuthResponse.failure("用户名和密码不能为空");
        }

        UserAccount userAccount = findByUserId(userId);
        if (userAccount == null) {
            return AuthResponse.failure("用户不存在");
        }
        if ("banned".equals(userAccount.getCharacter())) {
            return AuthResponse.failure("用户禁用");
        }
        if (!passwordEncoder.matches(password, userAccount.getPassword())) {
            return AuthResponse.failure("用户名或密码错误");
        }
        return AuthResponse.success("登录成功", userAccount, jwtTokenService.issueForUser(userAccount.getUserId()));
    }

    public AuthResponse register(RegisterRequest request) {
        String userName = clean(request.getUserName());
        String userId = clean(request.getUserId());
        String password = clean(request.getPassword());

        if (!StringUtils.hasText(userName) || !StringUtils.hasText(userId) || !StringUtils.hasText(password)) {
            return AuthResponse.failure("昵称、用户名和密码不能为空");
        }
        if (userId.length() < 3 || userId.length() > 50) {
            return AuthResponse.failure("用户名长度需在 3 到 50 个字符之间");
        }
        if (password.length() < 6 || password.length() > 50) {
            return AuthResponse.failure("密码长度需在 6 到 50 个字符之间");
        }
        if (findByUserId(userId) != null) {
            return AuthResponse.failure("用户名已存在");
        }

        jdbcTemplate.update(
            "INSERT INTO `user` (`user_name`, `user_id`, `password`) VALUES (?, ?, ?)",
            userName,
            userId,
            passwordEncoder.encode(password)
        );

        UserAccount created = findByUserId(userId);
        return AuthResponse.success("注册成功", created, jwtTokenService.issueForUser(created.getUserId()));
    }

    public UserAccount findByUserId(String userId) {
        List<UserAccount> users = jdbcTemplate.query(
            "SELECT `user_name`, `user_id`, `password`, `create_date`, `character` FROM `user` WHERE `user_id` = ?",
            (resultSet, rowNum) -> mapUser(resultSet),
            userId
        );
        return users.isEmpty() ? null : users.get(0);
    }

    private UserAccount mapUser(ResultSet resultSet) throws SQLException {
        UserAccount userAccount = new UserAccount();
        userAccount.setUserName(resultSet.getString("user_name"));
        userAccount.setUserId(resultSet.getString("user_id"));
        userAccount.setPassword(resultSet.getString("password"));
        userAccount.setCreateDate(resultSet.getObject("create_date", LocalDateTime.class));
        userAccount.setCharacter(resultSet.getString("character"));
        return userAccount;
    }

    private String clean(String value) {
        return value == null ? "" : value.trim();
    }
}
