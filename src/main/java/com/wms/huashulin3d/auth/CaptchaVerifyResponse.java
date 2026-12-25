package com.wms.huashulin3d.auth;

public class CaptchaVerifyResponse {

    private boolean success;
    private String message;
    /**
     * 当验证失败时返回新的 captchaId 和 image，用于前端刷新验证码。
     */
    private String captchaId;
    private String image;

    public boolean isSuccess() {
        return success;
    }

    public void setSuccess(boolean success) {
        this.success = success;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public String getCaptchaId() {
        return captchaId;
    }

    public void setCaptchaId(String captchaId) {
        this.captchaId = captchaId;
    }

    public String getImage() {
        return image;
    }

    public void setImage(String image) {
        this.image = image;
    }
}

