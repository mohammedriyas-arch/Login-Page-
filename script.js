/* =====================================================
   Login, Signup, Validation, Session & Logout Logic
   Connected to Supabase Auth (Pure Vanilla JavaScript)
   ===================================================== */

(function () {
  "use strict";

  /*
   * Public Supabase client configuration.
   * NOTE: Only use PROJECT_URL and the public PUBLISHABLE_KEY in browser code.
   * NEVER put DATABASE_PASSWORD or any secret/service_role key here.
   */
  const SUPABASE_URL = "https://xqxmrguattmoqpdcdive.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_eNNoKVL1Fn7KIHAt1hHTtA_P2Wkvhki";

  // Storage keys used across the application
  const SESSION_KEYS = {
    accessToken: "sb_access_token",
    refreshToken: "sb_refresh_token",
    expiresAt: "sb_expires_at",
    userEmail: "sb_user_email",
    userId: "sb_user_id",
    loginTime: "sb_login_time",
    logoutSuccess: "logoutSuccess"
  };

  // Key in localStorage solely to remember the email when "Remember Email" is checked
  const REMEMBERED_EMAIL_KEY = "rememberedEmail";

  // Standard email format pattern
  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // Check which page is currently open using the data-page attribute on <html>
  const currentPage = document.documentElement.getAttribute("data-page");

  /* ===================================================
     Supabase REST Helper Functions
     Note: sb_publishable_ keys are NOT JWTs, so they must
     be passed ONLY in the "apikey" header. "Authorization"
     is used only for a logged-in user's JWT access token.
     =================================================== */

  function buildHeaders(accessToken, extraHeaders) {
    const headers = Object.assign(
      {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        "Content-Type": "application/json"
      },
      extraHeaders || {}
    );
    if (accessToken) {
      headers.Authorization = "Bearer " + accessToken;
    }
    return headers;
  }

  async function supabaseRequest(path, options) {
    const opts = options || {};
    const response = await fetch(SUPABASE_URL + path, {
      method: opts.method || "GET",
      headers: buildHeaders(opts.accessToken, opts.headers),
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });

    const contentType = response.headers.get("content-type") || "";
    let data = null;
    if (contentType.includes("application/json")) {
      data = await response.json();
    } else if (response.status !== 204) {
      const text = await response.text();
      data = text ? { message: text } : null;
    }

    if (!response.ok) {
      const message =
        (data && (data.error_description || data.msg || data.message || data.error)) ||
        "Request failed. Please try again.";
      const err = new Error(message);
      err.status = response.status;
      err.code = data && data.error_code ? data.error_code : "";
      throw err;
    }

    return data;
  }

  /* ===================================================
     Session Storage & Verification Helpers
     =================================================== */

  function saveAuthSession(authData) {
    const expiresInSeconds = Number(authData.expires_in) || 3600;
    const expiresAt = Date.now() + expiresInSeconds * 1000;
    const user = authData.user || {};

    sessionStorage.setItem(SESSION_KEYS.accessToken, authData.access_token);
    if (authData.refresh_token) {
      sessionStorage.setItem(SESSION_KEYS.refreshToken, authData.refresh_token);
    }
    sessionStorage.setItem(SESSION_KEYS.expiresAt, String(expiresAt));
    if (user.email) {
      sessionStorage.setItem(SESSION_KEYS.userEmail, user.email);
    }
    if (user.id) {
      sessionStorage.setItem(SESSION_KEYS.userId, user.id);
    }
    if (!sessionStorage.getItem(SESSION_KEYS.loginTime)) {
      sessionStorage.setItem(SESSION_KEYS.loginTime, new Date().toLocaleString());
    }
  }

  function clearAuthSession() {
    sessionStorage.removeItem(SESSION_KEYS.accessToken);
    sessionStorage.removeItem(SESSION_KEYS.refreshToken);
    sessionStorage.removeItem(SESSION_KEYS.expiresAt);
    sessionStorage.removeItem(SESSION_KEYS.userEmail);
    sessionStorage.removeItem(SESSION_KEYS.userId);
    sessionStorage.removeItem(SESSION_KEYS.loginTime);
  }

  function getStoredAccessToken() {
    return sessionStorage.getItem(SESSION_KEYS.accessToken);
  }

  function getStoredRefreshToken() {
    return sessionStorage.getItem(SESSION_KEYS.refreshToken);
  }

  /**
   * Verifies the active access token directly with Supabase Auth (/auth/v1/user).
   * Prevents bypassing login by editing sessionStorage flags in DevTools.
   * Refreshes the session once if the access token has expired.
   */
  async function getVerifiedUser() {
    const token = getStoredAccessToken();
    if (!token) {
      return null;
    }

    try {
      const user = await supabaseRequest("/auth/v1/user", {
        method: "GET",
        accessToken: token
      });
      if (user && user.id) {
        return { user: user, accessToken: token };
      }
    } catch (error) {
      // Token expired or invalid: attempt a single refresh if we have a refresh token
      const refreshToken = getStoredRefreshToken();
      if (refreshToken) {
        try {
          const refreshed = await supabaseRequest(
            "/auth/v1/token?grant_type=refresh_token",
            {
              method: "POST",
              body: { refresh_token: refreshToken }
            }
          );
          if (refreshed && refreshed.access_token && refreshed.user) {
            saveAuthSession(refreshed);
            return { user: refreshed.user, accessToken: refreshed.access_token };
          }
        } catch (_refreshError) {
          // Refresh failed; caller will clear session and redirect
        }
      }
    }

    return null;
  }

  /* ===================================================
     Early Page Guard (Runs Before Body Renders)
     =================================================== */

  if (currentPage === "dashboard") {
    // Keep dashboard hidden until Supabase verifies the JWT session
    document.documentElement.classList.add("auth-pending");
    if (!getStoredAccessToken()) {
      window.location.replace("index.html");
      return;
    }
  } else if (currentPage === "login") {
    if (getStoredAccessToken()) {
      document.documentElement.classList.add("auth-pending");
      window.location.replace("dashboard.html");
      return;
    }
  }

  /**
   * Re-check authentication if the browser restores a page from Back/Forward cache.
   */
  window.addEventListener("pageshow", function (event) {
    if (event.persisted && currentPage === "dashboard" && !getStoredAccessToken()) {
      document.documentElement.classList.add("auth-pending");
      window.location.replace("index.html");
    }
  });

  // Wait until the HTML DOM is ready before accessing page elements
  document.addEventListener("DOMContentLoaded", function () {
    if (currentPage === "login") {
      initLoginPage();
    } else if (currentPage === "dashboard") {
      initDashboardPage();
    }
  });

  /* ===================================================
     UI Helper Functions
     =================================================== */

  function showStatusMessage(element, message, type) {
    if (!element) return;
    element.textContent = message;
    element.className = "status-message " + type;
    element.hidden = false;
  }

  function hideStatusMessage(element) {
    if (!element) return;
    element.textContent = "";
    element.className = "status-message";
    element.hidden = true;
  }

  function setFieldError(input, errorElement, message) {
    if (!input || !errorElement) return;
    errorElement.textContent = message;
    input.classList.add("input-error");
    input.setAttribute("aria-invalid", "true");
  }

  function clearFieldError(input, errorElement) {
    if (!input || !errorElement) return;
    errorElement.textContent = "";
    input.classList.remove("input-error");
    input.removeAttribute("aria-invalid");
  }

  function formatDisplayName(email) {
    if (!email || !email.includes("@")) {
      return "User";
    }
    const localPart = email.split("@")[0];
    const parts = localPart.split(/[._-]+/).filter(Boolean);
    if (parts.length === 0) {
      return "User";
    }
    return parts
      .map(function (part) {
        return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
      })
      .join(" ");
  }

  function getRedirectUrl() {
    if (window.location.protocol === "http:" || window.location.protocol === "https:") {
      return window.location.origin + "/index.html";
    }
    return undefined;
  }

  function formatAuthError(error, mode) {
    const raw = (error && error.message ? error.message : "").toLowerCase();
    const code = (error && error.code ? error.code : "").toLowerCase();
    if (
      code === "invalid_credentials" ||
      raw.includes("invalid login credentials") ||
      raw.includes("invalid_credentials")
    ) {
      return "Invalid email or password. Please check your credentials or create an account.";
    }
    if (code === "email_not_confirmed" || raw.includes("email not confirmed")) {
      return "Please confirm your email address using the verification link before signing in.";
    }
    if (code === "over_email_send_rate_limit" || raw.includes("rate limit")) {
      return "Too many email requests. Please wait a minute before trying again.";
    }
    if (raw.includes("user already registered") || raw.includes("already exists")) {
      return "An account with this email already exists. Please switch to Sign In.";
    }
    if (raw.includes("password should be at least")) {
      return "Password must be at least 6 characters long.";
    }
    if (raw.includes("failed to fetch") || raw.includes("networkerror")) {
      return "Unable to reach the authentication server. Please check your internet connection.";
    }
    if (mode === "signup") {
      return error.message || "Could not create account. Please try again.";
    }
    return error.message || "Authentication failed. Please try again.";
  }

  /* ===================================================
     Optional Supabase Database Logging (Best-Effort)
     =================================================== */

  async function recordLoginEvent(user, accessToken) {
    const nowIso = new Date().toISOString();

    // Update last_login_at in public.profiles (if table & RLS policies exist)
    try {
      await supabaseRequest(
        "/rest/v1/profiles?id=eq." + encodeURIComponent(user.id),
        {
          method: "PATCH",
          accessToken: accessToken,
          headers: { Prefer: "return=minimal" },
          body: { last_login_at: nowIso }
        }
      );
    } catch (_err) {
      // Ignore if optional profiles table is not set up yet
    }

    // Append entry to public.login_logs (if table & RLS policies exist)
    try {
      await supabaseRequest("/rest/v1/login_logs", {
        method: "POST",
        accessToken: accessToken,
        headers: { Prefer: "return=minimal" },
        body: {
          user_id: user.id,
          email: user.email,
          logged_in_at: nowIso
        }
      });
    } catch (_err) {
      // Ignore if optional login_logs table is not set up yet
    }
  }

  /* ===================================================
     Login & Signup Page Logic (index.html)
     =================================================== */

  function initLoginPage() {
    const loginForm = document.getElementById("loginForm");
    const loginHeading = document.getElementById("login-heading");
    const loginSubtitle = document.getElementById("loginSubtitle");
    const tabSignIn = document.getElementById("tabSignIn");
    const tabSignUp = document.getElementById("tabSignUp");
    const loginOptions = document.getElementById("loginOptions");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const emailError = document.getElementById("emailError");
    const passwordError = document.getElementById("passwordError");
    const togglePasswordBtn = document.getElementById("togglePassword");
    const rememberMeCheckbox = document.getElementById("rememberMe");
    const forgotPasswordLink = document.getElementById("forgotPasswordLink");
    const statusMessage = document.getElementById("statusMessage");
    const resendConfirmationBtn = document.getElementById("resendConfirmationBtn");
    const loginButton = document.getElementById("loginButton");

    let authMode = "signin"; // "signin" or "signup"
    let unconfirmedEmail = "";

    function hideResendButton() {
      unconfirmedEmail = "";
      if (resendConfirmationBtn) {
        resendConfirmationBtn.hidden = true;
        resendConfirmationBtn.disabled = false;
        resendConfirmationBtn.textContent = "Resend verification email";
      }
    }

    function showResendButton(email) {
      unconfirmedEmail = email;
      if (resendConfirmationBtn) {
        resendConfirmationBtn.hidden = false;
        resendConfirmationBtn.disabled = false;
        resendConfirmationBtn.textContent = "Resend verification email";
      }
    }

    function setAuthMode(mode) {
      authMode = mode;
      hideStatusMessage(statusMessage);
      hideResendButton();
      clearFieldError(emailInput, emailError);
      clearFieldError(passwordInput, passwordError);

      const isSignIn = mode === "signin";
      tabSignIn.classList.toggle("active", isSignIn);
      tabSignUp.classList.toggle("active", !isSignIn);
      tabSignIn.setAttribute("aria-selected", String(isSignIn));
      tabSignUp.setAttribute("aria-selected", String(!isSignIn));

      loginHeading.textContent = isSignIn ? "Sign In" : "Create Account";
      loginSubtitle.textContent = isSignIn
        ? "Access your Riyas Auth Demo dashboard using your registered account."
        : "Register a new account with Supabase Auth (password min. 6 characters).";
      loginButton.textContent = isSignIn ? "Login" : "Create Account";
      passwordInput.setAttribute(
        "autocomplete",
        isSignIn ? "current-password" : "new-password"
      );
      loginOptions.classList.toggle("is-hidden", !isSignIn);
    }

    tabSignIn.addEventListener("click", function () {
      setAuthMode("signin");
    });

    tabSignUp.addEventListener("click", function () {
      setAuthMode("signup");
    });

    // 1. Show logout success message if the user was redirected after logging out
    if (sessionStorage.getItem(SESSION_KEYS.logoutSuccess) === "true") {
      sessionStorage.removeItem(SESSION_KEYS.logoutSuccess);
      showStatusMessage(
        statusMessage,
        "You have been logged out successfully.",
        "success"
      );
    }

    // 2. Check for recovery/confirmation tokens in URL hash (from Supabase emails)
    if (window.location.hash && window.location.hash.includes("error_description=")) {
      const hashParams = new URLSearchParams(window.location.hash.slice(1));
      const hashError = hashParams.get("error_description");
      if (hashError) {
        showStatusMessage(statusMessage, hashError.replace(/\+/g, " "), "error");
      }
      history.replaceState(null, "", window.location.pathname);
    } else if (window.location.hash && window.location.hash.includes("access_token=")) {
      const hashParams = new URLSearchParams(window.location.hash.slice(1));
      const tokenType = hashParams.get("type");
      if (tokenType === "signup") {
        showStatusMessage(
          statusMessage,
          "Email verified successfully! You can now sign in.",
          "success"
        );
      }
      history.replaceState(null, "", window.location.pathname);
    }

    // 3. Pre-fill remembered email address if saved previously
    const savedEmail = localStorage.getItem(REMEMBERED_EMAIL_KEY);
    if (savedEmail) {
      emailInput.value = savedEmail;
      rememberMeCheckbox.checked = true;
    }

    // 4. Clear field errors as the user types
    emailInput.addEventListener("input", function () {
      clearFieldError(emailInput, emailError);
      hideResendButton();
    });

    passwordInput.addEventListener("input", function () {
      clearFieldError(passwordInput, passwordError);
    });

    // 5. Show / Hide Password toggle button
    togglePasswordBtn.addEventListener("click", function () {
      const isCurrentlyHidden = passwordInput.type === "password";
      passwordInput.type = isCurrentlyHidden ? "text" : "password";
      togglePasswordBtn.textContent = isCurrentlyHidden ? "Hide" : "Show";
      togglePasswordBtn.setAttribute(
        "aria-label",
        isCurrentlyHidden ? "Hide password" : "Show password"
      );
      togglePasswordBtn.setAttribute(
        "aria-pressed",
        isCurrentlyHidden ? "true" : "false"
      );
      passwordInput.focus();
    });

    // 6. Resend email verification handler (shown when email is unconfirmed)
    if (resendConfirmationBtn) {
      resendConfirmationBtn.addEventListener("click", async function () {
        const email = unconfirmedEmail || emailInput.value.trim();
        if (!email || !EMAIL_REGEX.test(email)) {
          showStatusMessage(
            statusMessage,
            "Please enter a valid email address first.",
            "error"
          );
          hideResendButton();
          return;
        }

        resendConfirmationBtn.disabled = true;
        resendConfirmationBtn.textContent = "Sending...";

        try {
          const body = { type: "signup", email: email };
          const redirectTo = getRedirectUrl();
          if (redirectTo) {
            body.options = { emailRedirectTo: redirectTo };
          }
          await supabaseRequest("/auth/v1/resend", {
            method: "POST",
            body: body
          });
          showStatusMessage(
            statusMessage,
            "Verification email sent to " + email + ". Please check your inbox and spam folder.",
            "success"
          );
          hideResendButton();
        } catch (error) {
          showStatusMessage(
            statusMessage,
            formatAuthError(error, "recover"),
            "error"
          );
          resendConfirmationBtn.disabled = false;
          resendConfirmationBtn.textContent = "Resend verification email";
        }
      });
    }

    // 7. Forgot Password link handler using Supabase Auth /auth/v1/recover
    forgotPasswordLink.addEventListener("click", async function (event) {
      event.preventDefault();
      hideStatusMessage(statusMessage);
      hideResendButton();
      clearFieldError(emailInput, emailError);

      const email = emailInput.value.trim();
      if (email === "") {
        setFieldError(
          emailInput,
          emailError,
          "Enter your email address first to receive a password reset link."
        );
        emailInput.focus();
        return;
      }
      if (!EMAIL_REGEX.test(email)) {
        setFieldError(
          emailInput,
          emailError,
          "Please enter a valid email address (e.g., name@example.com)."
        );
        emailInput.focus();
        return;
      }

      try {
        const redirectTo = getRedirectUrl();
        const recoverPath = redirectTo
          ? "/auth/v1/recover?redirect_to=" + encodeURIComponent(redirectTo)
          : "/auth/v1/recover";

        await supabaseRequest(recoverPath, {
          method: "POST",
          body: { email: email }
        });

        showStatusMessage(
          statusMessage,
          "If an account exists for " + email + ", a password reset link has been sent.",
          "info"
        );
      } catch (error) {
        showStatusMessage(
          statusMessage,
          formatAuthError(error, "recover"),
          "error"
        );
      }
    });

    // 7. Login / Create Account form submit handler with real Supabase Auth
    loginForm.addEventListener("submit", async function (event) {
      event.preventDefault();

      // Reset previous messages
      hideStatusMessage(statusMessage);
      hideResendButton();
      clearFieldError(emailInput, emailError);
      clearFieldError(passwordInput, passwordError);

      const email = emailInput.value.trim();
      const password = passwordInput.value;
      let isValid = true;

      // Validate Email Address
      if (email === "") {
        setFieldError(emailInput, emailError, "Please enter your email address.");
        isValid = false;
      } else if (!EMAIL_REGEX.test(email)) {
        setFieldError(
          emailInput,
          emailError,
          "Please enter a valid email address (e.g., name@example.com)."
        );
        isValid = false;
      }

      // Validate Password
      if (password.trim() === "") {
        setFieldError(passwordInput, passwordError, "Please enter your password.");
        isValid = false;
      } else if (authMode === "signup" && password.length < 6) {
        setFieldError(
          passwordInput,
          passwordError,
          "Password must be at least 6 characters long."
        );
        isValid = false;
      }

      if (!isValid) {
        if (emailError.textContent !== "") {
          emailInput.focus();
        } else {
          passwordInput.focus();
        }
        return;
      }

      // Save or clear remembered email convenience preference
      if (rememberMeCheckbox.checked) {
        localStorage.setItem(REMEMBERED_EMAIL_KEY, email);
      } else {
        localStorage.removeItem(REMEMBERED_EMAIL_KEY);
      }

      // Disable submit button during API request
      const originalBtnText = authMode === "signin" ? "Login" : "Create Account";
      loginButton.disabled = true;
      loginButton.textContent = authMode === "signin" ? "Signing in..." : "Creating account...";

      try {
        if (authMode === "signin") {
          const authData = await supabaseRequest(
            "/auth/v1/token?grant_type=password",
            {
              method: "POST",
              body: { email: email, password: password }
            }
          );

          if (!authData || !authData.access_token || !authData.user) {
            throw new Error("Invalid authentication response from server.");
          }

          clearAuthSession();
          saveAuthSession(authData);

          // Best-effort log to profiles / login_logs
          await recordLoginEvent(authData.user, authData.access_token);

          showStatusMessage(
            statusMessage,
            "Login successful! Redirecting to your dashboard...",
            "success"
          );
          loginButton.textContent = "Redirecting...";

          window.setTimeout(function () {
            window.location.replace("dashboard.html");
          }, 500);
        } else {
          const redirectTo = getRedirectUrl();
          const signupPath = redirectTo
            ? "/auth/v1/signup?redirect_to=" + encodeURIComponent(redirectTo)
            : "/auth/v1/signup";

          const signupData = await supabaseRequest(signupPath, {
            method: "POST",
            body: {
              email: email,
              password: password,
              data: { full_name: formatDisplayName(email) }
            }
          });

          if (signupData && signupData.access_token && signupData.user) {
            clearAuthSession();
            saveAuthSession(signupData);
            await recordLoginEvent(signupData.user, signupData.access_token);

            showStatusMessage(
              statusMessage,
              "Account created! Redirecting to your dashboard...",
              "success"
            );
            window.setTimeout(function () {
              window.location.replace("dashboard.html");
            }, 600);
          } else {
            showStatusMessage(
              statusMessage,
              "Account created! Please check your email inbox to verify your account before signing in.",
              "success"
            );
            loginButton.disabled = false;
            loginButton.textContent = originalBtnText;
          }
        }
      } catch (error) {
        const errorText = formatAuthError(error, authMode);
        showStatusMessage(statusMessage, errorText, "error");

        const rawError = (error && error.message ? error.message : "").toLowerCase();
        const errCode = (error && error.code ? error.code : "").toLowerCase();
        if (errCode === "email_not_confirmed" || rawError.includes("email not confirmed")) {
          showResendButton(email);
        }

        loginButton.disabled = false;
        loginButton.textContent = originalBtnText;
      }
    });
  }

  /* ===================================================
     Dashboard Page Logic (dashboard.html)
     =================================================== */

  async function initDashboardPage() {
    // Verify the JWT session directly with Supabase Auth before showing the page
    const session = await getVerifiedUser();
    if (!session) {
      clearAuthSession();
      window.location.replace("index.html");
      return;
    }

    // Reveal the verified dashboard page
    document.documentElement.classList.remove("auth-pending");

    const user = session.user;
    const accessToken = session.accessToken;
    const userEmail = user.email || sessionStorage.getItem(SESSION_KEYS.userEmail) || "";
    const loginTime = sessionStorage.getItem(SESSION_KEYS.loginTime) || new Date().toLocaleString();
    const metadataName = user.user_metadata && user.user_metadata.full_name;
    let displayName = metadataName || formatDisplayName(userEmail);

    const headerUserEmail = document.getElementById("headerUserEmail");
    const profileEmail = document.getElementById("profileEmail");
    const sessionEmail = document.getElementById("sessionEmail");
    const profileName = document.getElementById("profileName");
    const userAvatar = document.getElementById("userAvatar");
    const loginTimeEl = document.getElementById("loginTime");
    const loginHistoryList = document.getElementById("loginHistoryList");

    function updateProfileUI(name, email, signedInLabel) {
      if (headerUserEmail) headerUserEmail.textContent = email;
      if (profileEmail) profileEmail.textContent = email;
      if (sessionEmail) sessionEmail.textContent = email;
      if (profileName) profileName.textContent = name;
      if (userAvatar) userAvatar.textContent = name.charAt(0).toUpperCase();
      if (loginTimeEl && signedInLabel) loginTimeEl.textContent = signedInLabel;
    }

    updateProfileUI(displayName, userEmail, loginTime);

    // Fetch real profile row from public.profiles (best-effort)
    try {
      const profiles = await supabaseRequest(
        "/rest/v1/profiles?id=eq." + encodeURIComponent(user.id) + "&select=full_name,email,last_login_at",
        {
          method: "GET",
          accessToken: accessToken
        }
      );
      if (Array.isArray(profiles) && profiles.length > 0) {
        const profile = profiles[0];
        if (profile.full_name) {
          displayName = profile.full_name;
        }
        const signedInAt = profile.last_login_at
          ? new Date(profile.last_login_at).toLocaleString()
          : loginTime;
        updateProfileUI(displayName, profile.email || userEmail, signedInAt);
      }
    } catch (_err) {
      // Keep Auth user values if optional profiles table is missing
    }

    // Fetch recent login activity from public.login_logs (best-effort)
    if (loginHistoryList) {
      try {
        const logs = await supabaseRequest(
          "/rest/v1/login_logs?user_id=eq." + encodeURIComponent(user.id) + "&select=email,logged_in_at&order=logged_in_at.desc&limit=5",
          {
            method: "GET",
            accessToken: accessToken
          }
        );

        loginHistoryList.textContent = "";
        if (Array.isArray(logs) && logs.length > 0) {
          logs.forEach(function (entry) {
            const li = document.createElement("li");
            li.className = "history-item";

            const emailSpan = document.createElement("span");
            emailSpan.className = "history-email";
            emailSpan.textContent = entry.email || userEmail;

            const timeSpan = document.createElement("span");
            timeSpan.className = "history-time";
            timeSpan.textContent = entry.logged_in_at
              ? new Date(entry.logged_in_at).toLocaleString()
              : "-";

            li.appendChild(emailSpan);
            li.appendChild(timeSpan);
            loginHistoryList.appendChild(li);
          });
        } else {
          const li = document.createElement("li");
          li.className = "history-empty";
          li.textContent = "No login activity recorded yet.";
          loginHistoryList.appendChild(li);
        }
      } catch (_err) {
        loginHistoryList.textContent = "";
        const li = document.createElement("li");
        li.className = "history-empty";
        li.textContent = "Login history table is not configured yet.";
        loginHistoryList.appendChild(li);
      }
    }

    // Attach logout handler to both logout buttons
    const logoutButton = document.getElementById("logoutButton");
    const logoutButtonSecondary = document.getElementById("logoutButtonSecondary");
    let loggingOut = false;

    async function handleLogout() {
      if (loggingOut) return;
      loggingOut = true;

      if (logoutButton) logoutButton.disabled = true;
      if (logoutButtonSecondary) logoutButtonSecondary.disabled = true;

      const token = getStoredAccessToken();
      if (token) {
        try {
          await supabaseRequest("/auth/v1/logout", {
            method: "POST",
            accessToken: token
          });
        } catch (_err) {
          // Always clear local session even if network logout fails
        }
      }

      clearAuthSession();
      sessionStorage.setItem(SESSION_KEYS.logoutSuccess, "true");
      window.location.replace("index.html");
    }

    if (logoutButton) {
      logoutButton.addEventListener("click", handleLogout);
    }
    if (logoutButtonSecondary) {
      logoutButtonSecondary.addEventListener("click", handleLogout);
    }
  }
})();
