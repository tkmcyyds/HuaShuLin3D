package com.wms.huashulin3d.auth;

import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.Objects;
import java.util.Random;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import javax.imageio.ImageIO;

import org.springframework.stereotype.Service;

@Service
public class CaptchaService {

    private static final int CAPTCHA_LENGTH = 4;
    private static final long EXPIRE_MILLIS = 3 * 60 * 1000L;
    private static final long REFRESH_COOLDOWN_MILLIS = 5 * 1000L;
    private static final String DIGITS = "0123456789";
    private static final String UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    private static final String LOWER = "abcdefghijklmnopqrstuvwxyz";
    private static final String ALL = DIGITS + UPPER + LOWER;

    private final Random random = new Random();
    private final Map<String, CaptchaEntry> store = new ConcurrentHashMap<>();

    public CaptchaGenerateResponse generate() {
        cleanupExpired();
        String code = generateCode();
        String id = UUID.randomUUID().toString();
        long now = Instant.now().toEpochMilli();
        store.put(id, new CaptchaEntry(code, now, now + EXPIRE_MILLIS));
        String imageDataUrl = createImageDataUrl(code);
        CaptchaGenerateResponse response = new CaptchaGenerateResponse();
        response.setSuccess(true);
        response.setCaptchaId(id);
        response.setImage(imageDataUrl);
        response.setMessage("验证码已生成");
        return response;
    }

    /**
     * 基于已有的 captchaId 刷新验证码，带 5 秒冷却时间。
     */
    public CaptchaGenerateResponse refresh(String previousId) {
        cleanupExpired();
        long now = Instant.now().toEpochMilli();
        CaptchaEntry previous = store.get(previousId);
        CaptchaGenerateResponse response = new CaptchaGenerateResponse();
        if (previous == null) {
            // 之前的验证码已经失效，重新生成一个新的
            return generate();
        }
        if (now - previous.createdAt < REFRESH_COOLDOWN_MILLIS) {
            response.setSuccess(false);
            response.setMessage("刷新过于频繁，请稍后再试");
            response.setCaptchaId(previousId);
            response.setImage(createImageDataUrl(previous.code));
            return response;
        }
        // 冷却通过，生成新的验证码并替换旧的
        String code = generateCode();
        String newId = UUID.randomUUID().toString();
        store.remove(previousId);
        store.put(newId, new CaptchaEntry(code, now, now + EXPIRE_MILLIS));
        String imageDataUrl = createImageDataUrl(code);
        response.setSuccess(true);
        response.setCaptchaId(newId);
        response.setImage(imageDataUrl);
        response.setMessage("验证码已刷新");
        return response;
    }

    public CaptchaVerifyResponse verify(String captchaId, String inputCode) {
        cleanupExpired();
        CaptchaVerifyResponse response = new CaptchaVerifyResponse();
        if (!store.containsKey(captchaId)) {
            CaptchaGenerateResponse refreshed = generate();
            response.setSuccess(false);
            response.setMessage("验证码已失效，请重新获取");
            response.setCaptchaId(refreshed.getCaptchaId());
            response.setImage(refreshed.getImage());
            return response;
        }
        CaptchaEntry entry = store.remove(captchaId);
        String cleaned = clean(inputCode);
        // 验证时严格区分大小写
        if (entry == null || entry.code == null || !entry.code.equals(cleaned)) {
            CaptchaGenerateResponse refreshed = generate();
            response.setSuccess(false);
            response.setMessage("验证码错误");
            response.setCaptchaId(refreshed.getCaptchaId());
            response.setImage(refreshed.getImage());
            return response;
        }
        response.setSuccess(true);
        response.setMessage("验证通过");
        return response;
    }

    private void cleanupExpired() {
        long now = Instant.now().toEpochMilli();
        store.entrySet().removeIf(e -> e.getValue().expireAt <= now);
    }

    private String generateCode() {
        // 至少包含一位数字、一位大写字母和一位小写字母
        char[] result = new char[CAPTCHA_LENGTH];
        result[0] = DIGITS.charAt(random.nextInt(DIGITS.length()));
        result[1] = UPPER.charAt(random.nextInt(UPPER.length()));
        result[2] = LOWER.charAt(random.nextInt(LOWER.length()));
        for (int i = 3; i < CAPTCHA_LENGTH; i++) {
            result[i] = ALL.charAt(random.nextInt(ALL.length()));
        }
        // 打乱顺序
        for (int i = result.length - 1; i > 0; i--) {
            int j = random.nextInt(i + 1);
            char tmp = result[i];
            result[i] = result[j];
            result[j] = tmp;
        }
        return new String(result);
    }

    private String createImageDataUrl(String code) {
        int width = 110;
        int height = 38;
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = image.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setColor(Color.WHITE);
            g.fillRect(0, 0, width, height);

            // 边框
            g.setColor(Color.LIGHT_GRAY);
            g.drawRect(0, 0, width - 1, height - 1);

            // 干扰线
            for (int i = 0; i < 5; i++) {
                g.setColor(new Color(random.nextInt(150), random.nextInt(150), random.nextInt(150)));
                int x1 = random.nextInt(width);
                int y1 = random.nextInt(height);
                int x2 = random.nextInt(width);
                int y2 = random.nextInt(height);
                g.drawLine(x1, y1, x2, y2);
            }

            // 文本
            g.setFont(new Font("Arial", Font.BOLD, 24));
            int baseX = 12;
            int baseY = 26;
            for (int i = 0; i < code.length(); i++) {
                char c = code.charAt(i);
                g.setColor(new Color(20 + random.nextInt(110), 20 + random.nextInt(110), 20 + random.nextInt(110)));
                int offsetX = baseX + i * 22;
                int offsetY = baseY + (random.nextInt(7) - 3);
                g.drawString(String.valueOf(c), offsetX, offsetY);
            }

            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            ImageIO.write(image, "png", baos);
            String base64 = Base64.getEncoder().encodeToString(baos.toByteArray());
            return "data:image/png;base64," + base64;
        } catch (Exception ex) {
            throw new IllegalStateException("生成验证码图片失败", ex);
        } finally {
            g.dispose();
        }
    }

    private String clean(String value) {
        return value == null ? "" : value.trim();
    }

    private static final class CaptchaEntry {
        private final String code;
        private final long createdAt;
        private final long expireAt;

        private CaptchaEntry(String code, long createdAt, long expireAt) {
            this.code = code;
            this.createdAt = createdAt;
            this.expireAt = expireAt;
        }
    }
}

