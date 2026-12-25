package com.wms.huashulin3d.auth;

public class CaptchaVerifyRequest {

    private String captchaId;
    private String code;

    public String getCaptchaId() {
        return captchaId;
    }

    public void setCaptchaId(String captchaId) {
        this.captchaId = captchaId;
    }

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }
}

