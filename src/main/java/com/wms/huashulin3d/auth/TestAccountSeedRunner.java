package com.wms.huashulin3d.auth;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Inserts a local test account (userId/password "1", admin) when missing.
 * Disable in production: {@code app.seed-test-account=false}
 */
@Component
@ConditionalOnProperty(name = "app.seed-test-account", havingValue = "true", matchIfMissing = true)
public class TestAccountSeedRunner implements ApplicationRunner {

    private static final String TEST_USER_ID = "1";

    private final JdbcTemplate jdbcTemplate;

    public TestAccountSeedRunner(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(ApplicationArguments args) {
        Integer count = jdbcTemplate.queryForObject(
            "SELECT COUNT(*) FROM `user` WHERE `user_id` = ?",
            Integer.class,
            TEST_USER_ID
        );
        if (count != null && count > 0) {
            return;
        }
        PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
        jdbcTemplate.update(
            "INSERT INTO `user` (`user_name`, `user_id`, `password`, `character`) VALUES (?, ?, ?, ?)",
            "测试账户",
            TEST_USER_ID,
            passwordEncoder.encode("1"),
            "admin"
        );
    }
}
