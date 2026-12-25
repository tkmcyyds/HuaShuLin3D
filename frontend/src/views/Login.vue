<template>
  <div class="login-page">
    <section class="login-left">
      <h1 :class="{ 'intro-visible': introVisible }">桦树林画布</h1>
      <p :class="{ 'intro-visible': introVisible }">
        连接灵感与创作，从登录开始进入你的三维画布空间。
      </p>
    </section>

    <section class="auth-panel">
      <div class="auth-stack">
        <div class="auth-tabs">
          <div
            class="auth-indicator"
            :class="{ register: activeTab === 'register' }"
          ></div>
          <button
            type="button"
            class="auth-tab"
            :class="{ active: activeTab === 'login' }"
            @click="activeTab = 'login'"
          >
            登录
          </button>
          <button
            type="button"
            class="auth-tab"
            :class="{ active: activeTab === 'register' }"
            @click="activeTab = 'register'"
          >
            注册
          </button>
        </div>

        <p v-if="message.text" class="auth-message" :class="message.type">
          {{ message.text }}
        </p>

        <Transition name="auth-switch" mode="out-in">
          <form
            v-if="activeTab === 'login'"
            key="login"
            class="auth-form"
            @submit.prevent="handleLogin"
          >
            <label>
              用户名
              <input
                ref="loginUserId"
                v-model.trim="loginForm.userId"
                type="text"
                placeholder="请输入用户名"
              />
            </label>
            <label>
              密码
              <div class="password-field">
                <input
                  ref="loginPassword"
                  v-model="loginForm.password"
                  :type="showLoginPassword ? 'text' : 'password'"
                  placeholder="请输入密码"
                />
                <button
                  v-if="loginForm.password"
                  type="button"
                  class="password-toggle"
                  :aria-label="showLoginPassword ? '隐藏密码' : '显示密码'"
                  @click="showLoginPassword = !showLoginPassword"
                >
                  <svg
                    v-if="showLoginPassword"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      d="M3 3l18 18m-9-4c-4.2 0-7.73-2.4-9.5-6 1.01-2.05 2.62-3.73 4.62-4.8m3.08-1.02c.6-.12 1.21-.18 1.8-.18 4.2 0 7.73 2.4 9.5 6-.8 1.63-1.96 3.03-3.38 4.08M14.12 14.12A3 3 0 0 1 9.88 9.88"
                      fill="none"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="1.8"
                    />
                  </svg>
                  <svg
                    v-else
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      d="M2.25 12S5.25 5.25 12 5.25 21.75 12 21.75 12 18.75 18.75 12 18.75 2.25 12 2.25 12Z"
                      fill="none"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="1.8"
                    />
                    <circle
                      cx="12"
                      cy="12"
                      r="3"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.8"
                    />
                  </svg>
                </button>
              </div>
            </label>
            <label>
              验证码
              <div class="captcha-field">
                <input
                  ref="loginCaptchaInput"
                  v-model.trim="loginCaptchaInput"
                  type="text"
                  placeholder="请输入验证码"
                />
                <div class="captcha-box">
                  <button
                    v-if="!loginCaptchaImage"
                    type="button"
                    class="captcha-btn"
                    @click="fetchCaptcha('login', false)"
                  >
                    获取验证码
                  </button>
                  <img
                    v-if="loginCaptchaImage"
                    :src="loginCaptchaImage"
                    alt="验证码"
                    class="captcha-image"
                    @click="fetchCaptcha('login', true)"
                  />
                </div>
              </div>
            </label>
            <button type="submit" class="submit-btn" :disabled="submitting">
              {{ submitting ? "提交中..." : "登录" }}
            </button>
          </form>

          <form
            v-else
            key="register"
            class="auth-form"
            @submit.prevent="handleRegister"
          >
            <label>
              昵称
              <input
                ref="registerUserName"
                v-model.trim="registerForm.userName"
                type="text"
                placeholder="请输入昵称"
              />
            </label>
            <label>
              用户名
              <input
                ref="registerUserId"
                v-model.trim="registerForm.userId"
                type="text"
                placeholder="请设置用户名"
              />
            </label>
            <label>
              密码
              <div class="password-field">
                <input
                  ref="registerPassword"
                  v-model="registerForm.password"
                  :type="showRegisterPassword ? 'text' : 'password'"
                  placeholder="请设置密码"
                />
                <button
                  v-if="registerForm.password"
                  type="button"
                  class="password-toggle"
                  :aria-label="showRegisterPassword ? '隐藏密码' : '显示密码'"
                  @click="showRegisterPassword = !showRegisterPassword"
                >
                  <svg
                    v-if="showRegisterPassword"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      d="M3 3l18 18m-9-4c-4.2 0-7.73-2.4-9.5-6 1.01-2.05 2.62-3.73 4.62-4.8m3.08-1.02c.6-.12 1.21-.18 1.8-.18 4.2 0 7.73 2.4 9.5 6-.8 1.63-1.96 3.03-3.38 4.08M14.12 14.12A3 3 0 0 1 9.88 9.88"
                      fill="none"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="1.8"
                    />
                  </svg>
                  <svg
                    v-else
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      d="M2.25 12S5.25 5.25 12 5.25 21.75 12 21.75 12 18.75 18.75 12 18.75 2.25 12 2.25 12Z"
                      fill="none"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="1.8"
                    />
                    <circle
                      cx="12"
                      cy="12"
                      r="3"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.8"
                    />
                  </svg>
                </button>
              </div>
            </label>
            <label>
              确认密码
              <div class="password-field">
                <input
                  ref="registerConfirmPassword"
                  v-model="registerForm.confirmPassword"
                  :type="showRegisterConfirmPassword ? 'text' : 'password'"
                  placeholder="请再次输入密码"
                />
                <button
                  v-if="registerForm.confirmPassword"
                  type="button"
                  class="password-toggle"
                  :aria-label="showRegisterConfirmPassword ? '隐藏密码' : '显示密码'"
                  @click="showRegisterConfirmPassword = !showRegisterConfirmPassword"
                >
                  <svg
                    v-if="showRegisterConfirmPassword"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      d="M3 3l18 18m-9-4c-4.2 0-7.73-2.4-9.5-6 1.01-2.05 2.62-3.73 4.62-4.8m3.08-1.02c.6-.12 1.21-.18 1.8-.18 4.2 0 7.73 2.4 9.5 6-.8 1.63-1.96 3.03-3.38 4.08M14.12 14.12A3 3 0 0 1 9.88 9.88"
                      fill="none"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="1.8"
                    />
                  </svg>
                  <svg
                    v-else
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      d="M2.25 12S5.25 5.25 12 5.25 21.75 12 21.75 12 18.75 18.75 12 18.75 2.25 12 2.25 12Z"
                      fill="none"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="1.8"
                    />
                    <circle
                      cx="12"
                      cy="12"
                      r="3"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.8"
                    />
                  </svg>
                </button>
              </div>
            </label>
            <label>
              验证码
              <div class="captcha-field">
                <input
                  ref="registerCaptchaInput"
                  v-model.trim="registerCaptchaInput"
                  type="text"
                  placeholder="请输入验证码"
                />
                <div class="captcha-box">
                  <button
                    v-if="!registerCaptchaImage"
                    type="button"
                    class="captcha-btn"
                    @click="fetchCaptcha('register', false)"
                  >
                    获取验证码
                  </button>
                  <img
                    v-if="registerCaptchaImage"
                    :src="registerCaptchaImage"
                    alt="验证码"
                    class="captcha-image"
                    @click="fetchCaptcha('register', true)"
                  />
                </div>
              </div>
            </label>
            <button type="submit" class="submit-btn" :disabled="submitting">
              {{ submitting ? "提交中..." : "注册" }}
            </button>
          </form>
        </Transition>
      </div>
    </section>
  </div>
</template>

<script>
import { saveSessionFromAuthResponse } from "../session.js";

export default {
  name: "LoginPage",
  data() {
    return {
      activeTab: "login",
      introVisible: false,
      introTimer: null,
      submitting: false,
      showLoginPassword: false,
      showRegisterPassword: false,
      showRegisterConfirmPassword: false,
      message: {
        text: "",
        type: "info"
      },
      loginCaptchaId: "",
      loginCaptchaImage: "",
      loginCaptchaInput: "",
      registerCaptchaId: "",
      registerCaptchaImage: "",
      registerCaptchaInput: "",
      loginForm: {
        userId: "",
        password: ""
      },
      registerForm: {
        userName: "",
        userId: "",
        password: "",
        confirmPassword: ""
      }
    };
  },
  watch: {
    activeTab() {
      this.clearMessage();
    },
    "loginForm.password"(value) {
      if (!value) {
        this.showLoginPassword = false;
      }
    },
    "registerForm.password"(value) {
      if (!value) {
        this.showRegisterPassword = false;
      }
    },
    "registerForm.confirmPassword"(value) {
      if (!value) {
        this.showRegisterConfirmPassword = false;
      }
    }
  },
  mounted() {
    this.introVisible = false;
    this.introTimer = window.setTimeout(() => {
      this.introVisible = true;
    }, 360);
  },
  beforeUnmount() {
    if (this.introTimer) {
      window.clearTimeout(this.introTimer);
    }
  },
  methods: {
    clearMessage() {
      this.message = {
        text: "",
        type: "info"
      };
    },
    setMessage(text, type = "info") {
      this.message = { text, type };
    },
    async fetchCaptcha(scene, isRefresh) {
      try {
        let url = "/api/auth/captcha";
        if (isRefresh) {
          const captchaId =
            scene === "login" ? this.loginCaptchaId : this.registerCaptchaId;
          if (!captchaId) {
            this.setMessage("请先获取验证码", "error");
            return;
          }
          url = `/api/auth/captcha/refresh?captchaId=${encodeURIComponent(
            captchaId
          )}`;
        }
        const response = await fetch(url);
        const result = await response.json();
        if (!result.success) {
          if (result.message) {
            this.setMessage(result.message, "error");
          }
          return;
        }
        if (scene === "login") {
          this.loginCaptchaId = result.captchaId;
          this.loginCaptchaImage = result.image;
        } else if (scene === "register") {
          this.registerCaptchaId = result.captchaId;
          this.registerCaptchaImage = result.image;
        }
      } catch (e) {
        // 忽略验证码获取错误，只在登录/注册时提示
      }
    },
    async verifyCaptcha(scene) {
      const isLogin = scene === "login";
      const captchaId = isLogin ? this.loginCaptchaId : this.registerCaptchaId;
      const code = isLogin ? this.loginCaptchaInput : this.registerCaptchaInput;
      if (!captchaId) {
        this.setMessage("请先获取验证码", "error");
        return false;
      }
      if (!code) {
        this.setMessage("请输入验证码", "error");
        if (isLogin) {
          this.focusField("loginCaptchaInput");
        } else {
          this.focusField("registerCaptchaInput");
        }
        return false;
      }
      try {
        const response = await fetch("/api/auth/captcha/verify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            captchaId,
            code
          })
        });
        const result = await response.json();
        if (!result.success) {
          this.setMessage(result.message || "验证码错误", "error");
          if (result.captchaId && result.image) {
            if (isLogin) {
              this.loginCaptchaId = result.captchaId;
              this.loginCaptchaImage = result.image;
              this.loginCaptchaInput = "";
            } else {
              this.registerCaptchaId = result.captchaId;
              this.registerCaptchaImage = result.image;
              this.registerCaptchaInput = "";
            }
          }
          return false;
        }
        return true;
      } catch (e) {
        this.setMessage("验证码服务不可用，请稍后重试", "error");
        return false;
      }
    },
    async requestAuth(url, payload) {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });
      return response.json();
    },
    saveCurrentUser(result) {
      saveSessionFromAuthResponse(result);
    },
    focusField(refName) {
      this.$nextTick(() => {
        const target = this.$refs[refName];
        if (target && typeof target.focus === "function") {
          target.focus();
        }
      });
    },
    validateRegisterPassword(password) {
      if (password.length < 6) {
        return "密码过短，安全性过低！";
      }
      if (/[^A-Za-z0-9_#*.]/.test(password)) {
        return "密码不能包含除了'_'、'#'、'*'、'.'之外的特殊字符！";
      }
      if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
        return "密码复杂性过低，至少包含一个小写字母、一个大写字母和一个数字！";
      }
      return "";
    },
    async handleLogin() {
      if (!this.loginForm.userId) {
        this.setMessage("请输入用户名", "error");
        this.focusField("loginUserId");
        return;
      }
      if (!this.loginForm.password) {
        this.setMessage("请输入密码", "error");
        this.focusField("loginPassword");
        return;
      }

      const captchaOk = await this.verifyCaptcha("login");
      if (!captchaOk) {
        return;
      }

      this.submitting = true;
      this.clearMessage();

      try {
        const result = await this.requestAuth("/api/auth/login", this.loginForm);
        if (!result.success) {
          if (result.message === "用户禁用") {
            window.alert("登录失败，您的账户已被封禁，请联系客服获取帮助");
          }
          this.setMessage(result.message || "登录失败", "error");
          return;
        }

        this.saveCurrentUser(result);
        this.setMessage("登录成功，正在跳转...", "success");
        window.setTimeout(() => {
          this.$router.push("/");
        }, 500);
      } catch (error) {
        this.setMessage("无法连接后端服务，请先启动 Spring Boot 服务", "error");
      } finally {
        this.submitting = false;
        // 无论登录成功与否，刷新一次验证码
        if (this.loginCaptchaId) {
          this.fetchCaptcha("login", true);
        }
      }
    },
    async handleRegister() {
      const { userName, userId, password, confirmPassword } = this.registerForm;
      if (!userName) {
        this.setMessage("请输入昵称", "error");
        this.focusField("registerUserName");
        return;
      }
      if (!userId) {
        this.setMessage("请设置用户名", "error");
        this.focusField("registerUserId");
        return;
      }
      if (!password) {
        this.setMessage("请设置密码", "error");
        this.focusField("registerPassword");
        return;
      }
      if (!confirmPassword) {
        this.setMessage("请再次输入密码", "error");
        this.focusField("registerConfirmPassword");
        return;
      }

      const passwordValidationMessage = this.validateRegisterPassword(password);
      if (passwordValidationMessage) {
        this.setMessage(passwordValidationMessage, "error");
        this.focusField("registerPassword");
        return;
      }
      if (password !== confirmPassword) {
        this.setMessage("两次输入的密码不一致", "error");
        this.focusField("registerConfirmPassword");
        return;
      }

      const captchaOk = await this.verifyCaptcha("register");
      if (!captchaOk) {
        return;
      }

      this.submitting = true;
      this.clearMessage();

      try {
        const result = await this.requestAuth("/api/auth/register", {
          userName,
          userId,
          password
        });

        if (!result.success) {
          this.setMessage(result.message || "注册失败", "error");
          return;
        }

        this.saveCurrentUser(result);
        this.setMessage("注册成功，已自动登录", "success");
        this.loginForm.userId = userId;
        this.loginForm.password = password;
        window.setTimeout(() => {
          this.$router.push("/");
        }, 500);
      } catch (error) {
        this.setMessage("无法连接后端服务，请先启动 Spring Boot 服务", "error");
      } finally {
        this.submitting = false;
        // 无论注册成功与否，刷新一次验证码
        if (this.registerCaptchaId) {
          this.fetchCaptcha("register", true);
        }
      }
    }
  }
};
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: grid;
  grid-template-columns: 1fr 460px;
  background: linear-gradient(120deg, #eff6ff 0%, #f8fafc 45%, #ffffff 100%);
}

.login-left {
  padding: 120px 72px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.login-left h1 {
  font-size: 44px;
  color: #0f172a;
  margin-bottom: 16px;
  opacity: 0;
  transform: translateY(22px);
  transition: opacity 0.45s ease, transform 0.45s ease;
}

.login-left p {
  max-width: 520px;
  font-size: 18px;
  color: #475569;
  opacity: 0;
  transform: translateY(26px);
  transition: opacity 0.5s ease, transform 0.5s ease;
  transition-delay: 0.05s;
}

.login-left .intro-visible {
  opacity: 1;
  transform: translateY(0);
}

.auth-panel {
  background: #ffffff;
  border-left: 1px solid #e2e8f0;
  padding: 56px 40px;
  display: grid;
  grid-template-rows: 15% auto 1fr;
}

.auth-stack {
  grid-row: 2;
  width: 100%;
}

.auth-tabs {
  position: relative;
  display: flex;
  border: 1px solid #dbeafe;
  border-radius: 10px;
  overflow: clip;
  margin-bottom: 28px;
  background: #f8fafc;
}

.auth-message {
  margin: 0 0 16px;
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 14px;
}

.auth-message.info {
  background: #eff6ff;
  color: #1d4ed8;
}

.auth-message.success {
  background: #ecfdf5;
  color: #047857;
}

.auth-message.error {
  background: #fef2f2;
  color: #b91c1c;
}

.auth-indicator {
  position: absolute;
  top: 3px;
  left: 3px;
  width: calc(50% - 6px);
  height: 36px;
  border-radius: 8px;
  background: #2563eb;
  transition: transform 0.28s ease;
}

.auth-indicator.register {
  transform: translateX(100%);
}

.auth-tab {
  position: relative;
  z-index: 1;
  flex: 1;
  height: 44px;
  border: none;
  background: transparent;
  color: #64748b;
  font-size: 15px;
  cursor: pointer;
  transition: color 0.28s ease;
}

.auth-tab.active {
  color: #ffffff;
  font-weight: 600;
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.auth-form label {
  display: flex;
  flex-direction: column;
  font-size: 14px;
  color: #334155;
  gap: 6px;
}

.auth-form input {
  height: 42px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 0 12px;
  font-size: 14px;
  outline: none;
}

.auth-form input:focus {
  border-color: #3b82f6;
}

.auth-form input:disabled {
  background: #f8fafc;
  color: #94a3b8;
  cursor: not-allowed;
}

.password-field {
  position: relative;
}

.password-field input {
  width: 100%;
  padding-right: 64px;
}

.password-toggle {
  position: absolute;
  top: 50%;
  right: 12px;
  transform: translateY(-50%);
  border: none;
  background: transparent;
  color: #64748b;
  cursor: pointer;
  padding: 0;
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: color 0.2s ease;
}

.password-toggle:hover {
  color: #2563eb;
}

.password-toggle:focus-visible {
  color: #2563eb;
  outline: none;
}

.password-toggle svg {
  width: 20px;
  height: 20px;
}

.captcha-field {
  display: flex;
  align-items: center;
  gap: 8px;
}

.captcha-field input {
  flex: 1;
}

.captcha-box {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  padding: 4px;
  border: 1px solid #000000;
  border-radius: 6px;
  min-width: 120px;
  box-sizing: border-box;
}

.captcha-btn {
  border: none;
  background: transparent;
  color: #000000;
  font-size: 13px;
  cursor: pointer;
  padding: 4px 6px;
  margin-bottom: 4px;
}

.captcha-image {
  width: 110px;
  height: 38px;
  cursor: pointer;
}

.submit-btn {
  height: 44px;
  border: none;
  border-radius: 8px;
  background: #2563eb;
  color: #ffffff;
  font-size: 15px;
  margin-top: 6px;
  cursor: pointer;
}

.submit-btn:disabled {
  opacity: 0.7;
  cursor: wait;
}

.auth-switch-enter-active,
.auth-switch-leave-active {
  transition: all 0.24s ease;
}

.auth-switch-enter-from {
  opacity: 0;
  transform: translateX(14px);
}

.auth-switch-leave-to {
  opacity: 0;
  transform: translateX(-14px);
}

@media (max-width: 960px) {
  .login-page {
    grid-template-columns: 1fr;
  }

  .login-left {
    padding: 56px 24px 24px;
  }

  .login-left h1 {
    font-size: 34px;
  }

  .auth-panel {
    border-left: none;
    border-top: 1px solid #e2e8f0;
    padding: 28px 20px 40px;
    grid-template-rows: auto;
    min-height: 60vh;
    max-height: 60vh;
    overflow-y: auto;
  }

  .auth-stack {
    grid-row: auto;
    display: grid;
    grid-template-columns: 44px minmax(0, 1fr);
    column-gap: 16px;
    align-items: start;
  }

  .auth-tabs {
    flex-direction: column;
    margin-bottom: 0;
    width: 44px;
    height: 286px;
  }

  .auth-indicator {
    top: 3px;
    left: 3px;
    width: calc(100% - 6px);
    height: calc(50% - 6px);
  }

  .auth-indicator.register {
    transform: translateY(100%);
  }

  .auth-tab {
    width: 44px;
    height: 140px;
    flex: 0 0 140px;
    writing-mode: vertical-rl;
    text-orientation: upright;
    letter-spacing: 2px;
  }

  .auth-form {
    min-width: 0;
  }

  .auth-switch-enter-from {
    transform: translateY(14px);
  }

  .auth-switch-leave-to {
    transform: translateY(-14px);
  }
}
</style>
