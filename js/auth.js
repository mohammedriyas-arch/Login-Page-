/* =====================================================
   Authentication Controller (Supabase-Ready)
   Pure Vanilla JavaScript — NO fake authentication responses.
   Reuses existing HTML elements and IDs without changing UI/CSS.
   ===================================================== */

(function (global) {
  "use strict";

  const Validation = global.AuthValidation;
  const Session = global.AuthSession;

  const PROVIDER_NOT_CONNECTED_MSG =
    "Supabase authentication is not connected yet. Connect your Supabase client in js/session.js (getSupabaseClient) to enable real authentication.";

  /* ===================================================
     Supabase-Ready Authentication Service Methods
     Never returns a fabricated success response.
     =================================================== */

  /**
   * Maps provider error codes/messages to clear user-facing text.
   */
  function formatAuthError(error, context) {
    const code = (error && error.code ? String(error.code) : "").toLowerCase();
    const message = (error && error.message ? String(error.message) : "").toLowerCase();

    if (code === "invalid_credentials" || message.includes("invalid login credentials")) {
      return "Invalid email or password. Please try again.";
    }
    if (code === "email_not_confirmed" || message.includes("email not confirmed")) {
      return "Please confirm your email address using the verification link before signing in.";
    }
    if (
      code === "user_already_exists" ||
      message.includes("user already registered") ||
      message.includes("already exists")
    ) {
      return "An account with this email already exists. Please sign in instead.";
    }
    if (code === "weak_password" || message.includes("password should be at least")) {
      return "Password must be at least 6 characters long.";
    }
    if (code === "over_email_send_rate_limit" || message.includes("rate limit")) {
      return "Too many email requests. Please wait a minute before trying again.";
    }
    if (message.includes("failed to fetch") || message.includes("networkerror")) {
      return "Unable to reach the authentication server. Please check your internet connection.";
    }

    if (context === "signup") {
      return (error && error.message) || "Unable to create account. Please try again.";
    }
    if (context === "recover") {
      return (error && error.message) || "Unable to send password reset email. Please try again.";
    }
    return (error && error.message) || "Authentication failed. Please try again.";
  }

  /**
   * Authenticates an existing user using email and password.
   * TODO: SUPABASE INTEGRATION — automatically runs once js/session.js returns a Supabase client.
   */
  async function signInWithEmail(email, password) {
    const client = Session.getSupabaseClient();
    if (!client || !client.auth) {
      return {
        success: false,
        notConfigured: true,
        session: null,
        user: null,
        error: PROVIDER_NOT_CONNECTED_MSG
      };
    }

    try {
      const { data, error } = await client.auth.signInWithPassword({
        email: email,
        password: password
      });

      if (error) {
        return {
          success: false,
          notConfigured: false,
          session: null,
          user: null,
          errorCode: error.code || "",
          error: formatAuthError(error, "signin")
        };
      }

      if (!data || !data.session || !data.user) {
        return {
          success: false,
          notConfigured: false,
          session: null,
          user: null,
          error: "Authentication succeeded without a valid session. Please try again."
        };
      }

      return {
        success: true,
        notConfigured: false,
        session: data.session,
        user: data.user,
        error: null
      };
    } catch (err) {
      return {
        success: false,
        notConfigured: false,
        session: null,
        user: null,
        error: formatAuthError(err, "signin")
      };
    }
  }

  /**
   * Registers a new user using ONLY email and password.
   * TODO: SUPABASE INTEGRATION — automatically runs once js/session.js returns a Supabase client.
   */
  async function signUpWithEmail(email, password) {
    const client = Session.getSupabaseClient();
    if (!client || !client.auth) {
      return {
        success: false,
        notConfigured: true,
        requiresEmailConfirmation: false,
        session: null,
        user: null,
        error: PROVIDER_NOT_CONNECTED_MSG
      };
    }

    try {
      const { data, error } = await client.auth.signUp({
        email: email,
        password: password,
        options: {
          emailRedirectTo: Session.getPageUrl(Session.LOGIN_PAGE)
        }
      });

      if (error) {
        return {
          success: false,
          notConfigured: false,
          requiresEmailConfirmation: false,
          session: null,
          user: null,
          error: formatAuthError(error, "signup")
        };
      }

      // Guard against duplicate signup when email enumeration protection returns empty identities
      if (
        data &&
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        return {
          success: false,
          notConfigured: false,
          requiresEmailConfirmation: false,
          session: null,
          user: null,
          error: "An account with this email already exists. Please sign in instead."
        };
      }

      return {
        success: true,
        notConfigured: false,
        requiresEmailConfirmation: !(data && data.session),
        session: data ? data.session : null,
        user: data ? data.user : null,
        error: null
      };
    } catch (err) {
      return {
        success: false,
        notConfigured: false,
        requiresEmailConfirmation: false,
        session: null,
        user: null,
        error: formatAuthError(err, "signup")
      };
    }
  }

  /**
   * Sends a password reset email via the configured provider.
   * TODO: SUPABASE INTEGRATION — automatically runs once js/session.js returns a Supabase client.
   */
  async function sendPasswordReset(email) {
    const client = Session.getSupabaseClient();
    if (!client || !client.auth) {
      return {
        success: false,
        notConfigured: true,
        error: PROVIDER_NOT_CONNECTED_MSG
      };
    }

    try {
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: Session.getPageUrl("reset-password.html")
      });

      if (error) {
        return {
          success: false,
          notConfigured: false,
          error: formatAuthError(error, "recover")
        };
      }

      return {
        success: true,
        notConfigured: false,
        error: null
      };
    } catch (err) {
      return {
        success: false,
        notConfigured: false,
        error: formatAuthError(err, "recover")
      };
    }
  }

  /**
   * Resends a signup confirmation email when an account is unconfirmed.
   * TODO: SUPABASE INTEGRATION — automatically runs once js/session.js returns a Supabase client.
   */
  async function resendConfirmationEmail(email) {
    const client = Session.getSupabaseClient();
    if (!client || !client.auth) {
      return {
        success: false,
        notConfigured: true,
        error: PROVIDER_NOT_CONNECTED_MSG
      };
    }

    try {
      const { error } = await client.auth.resend({
        type: "signup",
        email: email,
        options: {
          emailRedirectTo: Session.getPageUrl(Session.LOGIN_PAGE)
        }
      });

      if (error) {
        return {
          success: false,
          notConfigured: false,
          error: formatAuthError(error, "recover")
        };
      }

      return {
        success: true,
        notConfigured: false,
        error: null
      };
    } catch (err) {
      return {
        success: false,
        notConfigured: false,
        error: formatAuthError(err, "recover")
      };
    }
  }

  /* ===================================================
     Page Initializers (Reusing Existing HTML IDs)
     =================================================== */

  function initAuthPage() {
    const loginForm = document.getElementById("loginForm");
    const loginHeading = document.getElementById("login-heading");
    const loginSubtitle = document.getElementById("loginSubtitle");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const emailError = document.getElementById("emailError");
    const passwordError = document.getElementById("passwordError");
    const togglePasswordBtn = document.getElementById("togglePassword");
    const rememberMeCheckbox = document.getElementById("rememberMe");
    const forgotPasswordLink = document.getElementById("forgotPasswordLink");
    const statusMessage = document.getElementById("statusMessage");
    const loginButton = document.getElementById("loginButton");
    const toggleAuthModePrompt = document.getElementById("toggleAuthModePrompt");
    const toggleAuthModeLink = document.getElementById("toggleAuthModeLink");
    const resendWrapper = document.getElementById("resendWrapper");
    const resendVerificationLink = document.getElementById("resendVerificationLink");

    if (!loginForm || !emailInput || !passwordInput || !loginButton) {
      return;
    }

    let authMode = "signin"; // "signin" | "signup"
    let isSubmitting = false;
    let unconfirmedEmail = "";

    function hideResendOption() {
      unconfirmedEmail = "";
      if (resendWrapper) resendWrapper.hidden = true;
      if (resendVerificationLink) {
        resendVerificationLink.textContent = "Resend verification email";
      }
    }

    function showResendOption(email) {
      unconfirmedEmail = email;
      if (resendWrapper) resendWrapper.hidden = false;
    }

    function setAuthMode(mode) {
      authMode = mode;
      const isSignIn = mode === "signin";

      Validation.hideStatusMessage(statusMessage);
      hideResendOption();
      Validation.clearFieldError(emailInput, emailError);
      Validation.clearFieldError(passwordInput, passwordError);

      if (loginHeading) {
        loginHeading.textContent = isSignIn ? "Sign In" : "Create Account";
      }
      if (loginSubtitle) {
        loginSubtitle.textContent = isSignIn
          ? "Enter your email and password to continue."
          : "Enter your email and password to create an account.";
      }
      loginButton.textContent = isSignIn ? "Login" : "Create Account";
      passwordInput.setAttribute(
        "autocomplete",
        isSignIn ? "current-password" : "new-password"
      );

      if (toggleAuthModePrompt && toggleAuthModeLink) {
        toggleAuthModePrompt.textContent = isSignIn
          ? "Don't have an account? "
          : "Already have an account? ";
        toggleAuthModeLink.textContent = isSignIn ? "Create Account" : "Sign In";
      }
    }

    // Bind existing Show/Hide password toggle
    Validation.bindPasswordToggle(passwordInput, togglePasswordBtn);

    // Clear inline errors as user types
    emailInput.addEventListener("input", function () {
      Validation.clearFieldError(emailInput, emailError);
      hideResendOption();
    });

    passwordInput.addEventListener("input", function () {
      Validation.clearFieldError(passwordInput, passwordError);
    });

    // Switch single existing form between Sign In and Create Account
    if (toggleAuthModeLink) {
      toggleAuthModeLink.addEventListener("click", function (event) {
        event.preventDefault();
        setAuthMode(authMode === "signin" ? "signup" : "signin");
      });
    }

    // Redirect immediately if a real provider session already exists
    Session.redirectIfAuthenticated();

    // Listen for real provider auth events once Supabase is connected
    Session.onAuthStateChange(function (event, session) {
      if (event === "PASSWORD_RECOVERY") {
        Session.safeRedirect("reset-password.html");
        return;
      }
      if (event === "SIGNED_IN" && session && session.user && !isSubmitting) {
        Session.safeRedirect(Session.DASHBOARD_PAGE);
      }
    });

    // Resend confirmation email handler (only shown when provider reports unconfirmed email)
    if (resendVerificationLink) {
      resendVerificationLink.addEventListener("click", async function (event) {
        event.preventDefault();
        const emailCheck = Validation.validateEmail(unconfirmedEmail || emailInput.value);
        if (!emailCheck.valid) {
          Validation.setFieldError(emailInput, emailError, emailCheck.message);
          hideResendOption();
          return;
        }

        resendVerificationLink.textContent = "Sending...";
        const result = await resendConfirmationEmail(emailCheck.value);
        if (result.success) {
          Validation.showStatusMessage(
            statusMessage,
            "Verification email sent to " + emailCheck.value + ". Please check your inbox.",
            "success"
          );
          hideResendOption();
        } else {
          Validation.showStatusMessage(
            statusMessage,
            result.error,
            result.notConfigured ? "info" : "error"
          );
          resendVerificationLink.textContent = "Resend verification email";
        }
      });
    }

    // Forgot Password link handler
    if (forgotPasswordLink) {
      forgotPasswordLink.addEventListener("click", async function (event) {
        event.preventDefault();
        Validation.hideStatusMessage(statusMessage);
        hideResendOption();
        Validation.clearFieldError(emailInput, emailError);

        const emailCheck = Validation.validateEmail(emailInput.value);
        if (!emailCheck.valid) {
          Validation.setFieldError(emailInput, emailError, emailCheck.message);
          emailInput.focus();
          return;
        }

        const originalText = forgotPasswordLink.textContent;
        forgotPasswordLink.textContent = "Sending...";

        const result = await sendPasswordReset(emailCheck.value);
        forgotPasswordLink.textContent = originalText;

        if (result.success) {
          Validation.showStatusMessage(
            statusMessage,
            "If an account exists for " + emailCheck.value + ", a password reset link has been sent.",
            "info"
          );
        } else {
          Validation.showStatusMessage(
            statusMessage,
            result.error,
            result.notConfigured ? "info" : "error"
          );
        }
      });
    }

    // Sign In / Create Account form submission
    loginForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (isSubmitting) return;

      Validation.hideStatusMessage(statusMessage);
      hideResendOption();
      Validation.clearFieldError(emailInput, emailError);
      Validation.clearFieldError(passwordInput, passwordError);

      const check = Validation.validateAuthForm(
        emailInput.value,
        passwordInput.value,
        authMode
      );

      if (!check.valid) {
        if (check.errors.email) {
          Validation.setFieldError(emailInput, emailError, check.errors.email);
        }
        if (check.errors.password) {
          Validation.setFieldError(passwordInput, passwordError, check.errors.password);
        }
        if (check.errors.email) {
          emailInput.focus();
        } else {
          passwordInput.focus();
        }
        return;
      }

      // Read optional Remember Me checkbox state for future provider configuration
      const _rememberMe = Boolean(rememberMeCheckbox && rememberMeCheckbox.checked);

      const defaultButtonText = authMode === "signin" ? "Login" : "Create Account";
      isSubmitting = true;
      loginButton.disabled = true;
      loginButton.textContent = authMode === "signin" ? "Signing in..." : "Creating account...";

      try {
        if (authMode === "signin") {
          const result = await signInWithEmail(check.email, check.password, _rememberMe);

          if (result.success) {
            Validation.showStatusMessage(
              statusMessage,
              "Login successful! Redirecting to dashboard...",
              "success"
            );
            loginButton.textContent = "Redirecting...";
            Session.safeRedirect(Session.DASHBOARD_PAGE);
            return;
          }

          Validation.showStatusMessage(
            statusMessage,
            result.error,
            result.notConfigured ? "info" : "error"
          );

          if (result.errorCode === "email_not_confirmed") {
            showResendOption(check.email);
          }
        } else {
          const result = await signUpWithEmail(check.email, check.password);

          if (result.success) {
            if (result.requiresEmailConfirmation) {
              Validation.showStatusMessage(
                statusMessage,
                "Account created! Please check your email to confirm your account before signing in.",
                "success"
              );
            } else {
              Validation.showStatusMessage(
                statusMessage,
                "Account created! Redirecting to dashboard...",
                "success"
              );
              loginButton.textContent = "Redirecting...";
              Session.safeRedirect(Session.DASHBOARD_PAGE);
              return;
            }
          } else {
            Validation.showStatusMessage(
              statusMessage,
              result.error,
              result.notConfigured ? "info" : "error"
            );
          }
        }
      } finally {
        if (loginButton.textContent !== "Redirecting...") {
          loginButton.disabled = false;
          loginButton.textContent = defaultButtonText;
        }
        isSubmitting = false;
      }
    });
  }

  async function initDashboardPage() {
    const session = await Session.requireAuthentication();
    if (!session || !session.user) {
      return;
    }

    const user = session.user;
    const email = user.email || "";
    const displayName = Validation.formatDisplayName(email);
    const createdAt = user.created_at
      ? new Date(user.created_at).toLocaleString()
      : "-";

    const headerUserEmail = document.getElementById("headerUserEmail");
    const profileEmail = document.getElementById("profileEmail");
    const sessionEmail = document.getElementById("sessionEmail");
    const profileName = document.getElementById("profileName");
    const userAvatar = document.getElementById("userAvatar");
    const loginTimeEl = document.getElementById("loginTime");

    if (headerUserEmail) headerUserEmail.textContent = email;
    if (profileEmail) profileEmail.textContent = email;
    if (sessionEmail) sessionEmail.textContent = email;
    if (profileName) profileName.textContent = displayName;
    if (userAvatar) userAvatar.textContent = displayName.charAt(0).toUpperCase();
    if (loginTimeEl) loginTimeEl.textContent = createdAt;

    Session.onAuthStateChange(function (event, currentSession) {
      if (event === "SIGNED_OUT" || (!currentSession && event === "TOKEN_REFRESHED")) {
        Session.safeRedirect(Session.LOGIN_PAGE);
      }
    });

    async function handleLogout() {
      const logoutButton = document.getElementById("logoutButton");
      const logoutButtonSecondary = document.getElementById("logoutButtonSecondary");
      if (logoutButton) logoutButton.disabled = true;
      if (logoutButtonSecondary) logoutButtonSecondary.disabled = true;
      await Session.logout();
    }

    const logoutButton = document.getElementById("logoutButton");
    const logoutButtonSecondary = document.getElementById("logoutButtonSecondary");
    if (logoutButton) logoutButton.addEventListener("click", handleLogout);
    if (logoutButtonSecondary) logoutButtonSecondary.addEventListener("click", handleLogout);
  }

  function initResetPasswordPage() {
    const statusMessage = document.getElementById("statusMessage");
    const newPasswordInput = document.getElementById("newPassword");
    const confirmPasswordInput = document.getElementById("confirmPassword");
    const resetButton = document.getElementById("resetButton");

    if (!Session.isProviderConfigured()) {
      if (newPasswordInput) newPasswordInput.disabled = true;
      if (confirmPasswordInput) confirmPasswordInput.disabled = true;
      if (resetButton) resetButton.disabled = true;
      Validation.showStatusMessage(statusMessage, PROVIDER_NOT_CONNECTED_MSG, "info");
    }
  }

  // Expose service methods for external reuse or Supabase integration testing
  global.AuthService = {
    PROVIDER_NOT_CONNECTED_MSG: PROVIDER_NOT_CONNECTED_MSG,
    formatAuthError: formatAuthError,
    signInWithEmail: signInWithEmail,
    signUpWithEmail: signUpWithEmail,
    sendPasswordReset: sendPasswordReset,
    resendConfirmationEmail: resendConfirmationEmail
  };

  // Run early dashboard protection before DOM paints
  const currentPage = document.documentElement.getAttribute("data-page");
  if (currentPage === "dashboard") {
    document.documentElement.classList.add("auth-pending");
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (currentPage === "login") {
      initAuthPage();
    } else if (currentPage === "dashboard") {
      initDashboardPage();
    } else if (currentPage === "reset-password") {
      initResetPasswordPage();
    }
  });
})(window);
