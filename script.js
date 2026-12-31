/* =====================================================
   Login, Validation, Session & Logout Functionality
   Pure Vanilla JavaScript (No frameworks or backend)
   ===================================================== */

(function () {
  "use strict";

  // Storage keys used across the application
  const SESSION_KEYS = {
    isLoggedIn: "isLoggedIn",
    userEmail: "userEmail",
    loginTime: "loginTime",
    logoutSuccess: "logoutSuccess"
  };

  // Key in localStorage solely to remember the email when "Remember Me" is checked
  const REMEMBERED_EMAIL_KEY = "rememberedEmail";

  // Standard email format pattern
  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // Check which page is currently open using the data-page attribute on <html>
  const currentPage = document.documentElement.getAttribute("data-page");

  /**
   * Returns true if the current browser tab has an active login session.
   */
  function isAuthenticated() {
    return (
      sessionStorage.getItem(SESSION_KEYS.isLoggedIn) === "true" &&
      Boolean(sessionStorage.getItem(SESSION_KEYS.userEmail))
    );
  }

  /**
   * Immediately protect dashboard.html before the page body renders.
   * Also prevent logged-in users from seeing the login form unnecessarily.
   */
  if (currentPage === "dashboard") {
    if (!isAuthenticated()) {
      document.documentElement.classList.add("auth-pending");
      window.location.replace("index.html");
      return;
    }
  } else if (currentPage === "login") {
    if (isAuthenticated()) {
      document.documentElement.classList.add("auth-pending");
      window.location.replace("dashboard.html");
      return;
    }
  }

  /**
   * Re-check authentication if the browser restores a page from Back/Forward cache.
   */
  window.addEventListener("pageshow", function (event) {
    if (event.persisted && currentPage === "dashboard" && !isAuthenticated()) {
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
     Helper Functions
     =================================================== */

  /**
   * Displays a styled status banner message (success, error, or info).
   */
  function showStatusMessage(element, message, type) {
    if (!element) return;
    element.textContent = message;
    element.className = "status-message " + type;
    element.hidden = false;
  }

  /**
   * Hides the status banner message.
   */
  function hideStatusMessage(element) {
    if (!element) return;
    element.textContent = "";
    element.className = "status-message";
    element.hidden = true;
  }

  /**
   * Shows an inline validation error message below an input field.
   */
  function setFieldError(input, errorElement, message) {
    if (!input || !errorElement) return;
    errorElement.textContent = message;
    input.classList.add("input-error");
    input.setAttribute("aria-invalid", "true");
  }

  /**
   * Clears the inline validation error message below an input field.
   */
  function clearFieldError(input, errorElement) {
    if (!input || !errorElement) return;
    errorElement.textContent = "";
    input.classList.remove("input-error");
    input.removeAttribute("aria-invalid");
  }

  /**
   * Creates a readable display name from an email address (e.g., jane.doe@... -> Jane Doe).
   */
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

  /* ===================================================
     Login Page Logic (index.html)
     =================================================== */

  function initLoginPage() {
    const loginForm = document.getElementById("loginForm");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const emailError = document.getElementById("emailError");
    const passwordError = document.getElementById("passwordError");
    const togglePasswordBtn = document.getElementById("togglePassword");
    const rememberMeCheckbox = document.getElementById("rememberMe");
    const forgotPasswordLink = document.getElementById("forgotPasswordLink");
    const statusMessage = document.getElementById("statusMessage");
    const loginButton = document.getElementById("loginButton");

    // 1. Show logout success message if the user was redirected after logging out
    if (sessionStorage.getItem(SESSION_KEYS.logoutSuccess) === "true") {
      sessionStorage.removeItem(SESSION_KEYS.logoutSuccess);
      showStatusMessage(
        statusMessage,
        "You have been logged out successfully.",
        "success"
      );
    }

    // 2. Pre-fill remembered email address if saved previously
    const savedEmail = localStorage.getItem(REMEMBERED_EMAIL_KEY);
    if (savedEmail) {
      emailInput.value = savedEmail;
      rememberMeCheckbox.checked = true;
    }

    // 3. Clear field errors as the user types
    emailInput.addEventListener("input", function () {
      clearFieldError(emailInput, emailError);
    });

    passwordInput.addEventListener("input", function () {
      clearFieldError(passwordInput, passwordError);
    });

    // 4. Show / Hide Password toggle button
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

    // 5. Forgot Password link handler
    forgotPasswordLink.addEventListener("click", function (event) {
      event.preventDefault();
      showStatusMessage(
        statusMessage,
        "Password recovery requires backend integration and email verification. For this frontend demo, you can sign in using any valid email and non-empty password.",
        "info"
      );
    });

    // 6. Login form submit handler with validation
    loginForm.addEventListener("submit", function (event) {
      event.preventDefault();

      // Reset previous messages
      hideStatusMessage(statusMessage);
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
      }

      // Stop if validation fails
      if (!isValid) {
        if (emailError.textContent !== "") {
          emailInput.focus();
        } else {
          passwordInput.focus();
        }
        return;
      }

      // Handle Remember Me preference for email convenience
      if (rememberMeCheckbox.checked) {
        localStorage.setItem(REMEMBERED_EMAIL_KEY, email);
      } else {
        localStorage.removeItem(REMEMBERED_EMAIL_KEY);
      }

      // Save login session in sessionStorage
      const formattedTime = new Date().toLocaleString();
      sessionStorage.setItem(SESSION_KEYS.isLoggedIn, "true");
      sessionStorage.setItem(SESSION_KEYS.userEmail, email);
      sessionStorage.setItem(SESSION_KEYS.loginTime, formattedTime);

      // Show success message and disable submit button while redirecting
      showStatusMessage(
        statusMessage,
        "Login successful! Redirecting to your dashboard...",
        "success"
      );
      loginButton.disabled = true;
      loginButton.textContent = "Redirecting...";

      // Brief pause so the user sees the login success message before redirect
      window.setTimeout(function () {
        window.location.replace("dashboard.html");
      }, 800);
    });
  }

  /* ===================================================
     Dashboard Page Logic (dashboard.html)
     =================================================== */

  function initDashboardPage() {
    // Double-check session in case DOMContentLoaded fires after a state change
    if (!isAuthenticated()) {
      window.location.replace("index.html");
      return;
    }

    const userEmail = sessionStorage.getItem(SESSION_KEYS.userEmail) || "";
    const loginTime = sessionStorage.getItem(SESSION_KEYS.loginTime) || "Just now";
    const displayName = formatDisplayName(userEmail);

    // Populate user info safely using textContent
    const headerUserEmail = document.getElementById("headerUserEmail");
    const profileEmail = document.getElementById("profileEmail");
    const sessionEmail = document.getElementById("sessionEmail");
    const profileName = document.getElementById("profileName");
    const userAvatar = document.getElementById("userAvatar");
    const loginTimeEl = document.getElementById("loginTime");

    if (headerUserEmail) headerUserEmail.textContent = userEmail;
    if (profileEmail) profileEmail.textContent = userEmail;
    if (sessionEmail) sessionEmail.textContent = userEmail;
    if (profileName) profileName.textContent = displayName;
    if (userAvatar) userAvatar.textContent = displayName.charAt(0).toUpperCase();
    if (loginTimeEl) loginTimeEl.textContent = loginTime;

    // Attach logout handler to both logout buttons
    const logoutButton = document.getElementById("logoutButton");
    const logoutButtonSecondary = document.getElementById("logoutButtonSecondary");

    function handleLogout() {
      // Clear the login session from sessionStorage
      sessionStorage.removeItem(SESSION_KEYS.isLoggedIn);
      sessionStorage.removeItem(SESSION_KEYS.userEmail);
      sessionStorage.removeItem(SESSION_KEYS.loginTime);

      // Set one-time flag so index.html displays the logout success message
      sessionStorage.setItem(SESSION_KEYS.logoutSuccess, "true");

      // Redirect back to the Login Page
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
