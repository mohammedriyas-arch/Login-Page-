/* =====================================================
   Frontend UI Interactions Only (No Backend / Database)
   Pure HTML, CSS & Vanilla JavaScript
   ===================================================== */

(function () {
  "use strict";

  const SESSION_KEYS = {
    isLoggedIn: "isLoggedIn",
    userEmail: "userEmail",
    loginTime: "loginTime",
    logoutSuccess: "logoutSuccess"
  };

  const REMEMBERED_EMAIL_KEY = "rememberedEmail";
  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const currentPage = document.documentElement.getAttribute("data-page");

  function isLoggedIn() {
    return (
      sessionStorage.getItem(SESSION_KEYS.isLoggedIn) === "true" &&
      Boolean(sessionStorage.getItem(SESSION_KEYS.userEmail))
    );
  }

  // Keep dashboard preview hidden until sessionStorage check passes
  if (currentPage === "dashboard") {
    if (!isLoggedIn()) {
      document.documentElement.classList.add("auth-pending");
      window.location.replace("index.html");
      return;
    }
  } else if (currentPage === "login") {
    if (isLoggedIn()) {
      document.documentElement.classList.add("auth-pending");
      window.location.replace("dashboard.html");
      return;
    }
  }

  window.addEventListener("pageshow", function (event) {
    if (event.persisted && currentPage === "dashboard" && !isLoggedIn()) {
      document.documentElement.classList.add("auth-pending");
      window.location.replace("index.html");
    }
  });

  document.addEventListener("DOMContentLoaded", function () {
    if (currentPage === "login") {
      initLoginPage();
    } else if (currentPage === "dashboard") {
      initDashboardPage();
    }
  });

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

    if (sessionStorage.getItem(SESSION_KEYS.logoutSuccess) === "true") {
      sessionStorage.removeItem(SESSION_KEYS.logoutSuccess);
      showStatusMessage(statusMessage, "You have been logged out successfully.", "success");
    }

    const savedEmail = localStorage.getItem(REMEMBERED_EMAIL_KEY);
    if (savedEmail) {
      emailInput.value = savedEmail;
      rememberMeCheckbox.checked = true;
    }

    emailInput.addEventListener("input", function () {
      clearFieldError(emailInput, emailError);
    });

    passwordInput.addEventListener("input", function () {
      clearFieldError(passwordInput, passwordError);
    });

    togglePasswordBtn.addEventListener("click", function () {
      const isHidden = passwordInput.type === "password";
      passwordInput.type = isHidden ? "text" : "password";
      togglePasswordBtn.textContent = isHidden ? "Hide" : "Show";
      togglePasswordBtn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
      togglePasswordBtn.setAttribute("aria-pressed", String(isHidden));
      passwordInput.focus();
    });

    forgotPasswordLink.addEventListener("click", function (event) {
      event.preventDefault();
      showStatusMessage(
        statusMessage,
        "Password recovery is not connected yet because this is frontend UI only.",
        "info"
      );
    });

    loginForm.addEventListener("submit", function (event) {
      event.preventDefault();

      hideStatusMessage(statusMessage);
      clearFieldError(emailInput, emailError);
      clearFieldError(passwordInput, passwordError);

      const email = emailInput.value.trim();
      const password = passwordInput.value;
      let isValid = true;

      if (email === "") {
        setFieldError(emailInput, emailError, "Please enter your email address.");
        isValid = false;
      } else if (!EMAIL_REGEX.test(email)) {
        setFieldError(emailInput, emailError, "Please enter a valid email address (e.g., name@example.com).");
        isValid = false;
      }

      if (password.trim() === "") {
        setFieldError(passwordInput, passwordError, "Please enter your password.");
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

      if (rememberMeCheckbox.checked) {
        localStorage.setItem(REMEMBERED_EMAIL_KEY, email);
      } else {
        localStorage.removeItem(REMEMBERED_EMAIL_KEY);
      }

      sessionStorage.setItem(SESSION_KEYS.isLoggedIn, "true");
      sessionStorage.setItem(SESSION_KEYS.userEmail, email);
      sessionStorage.setItem(SESSION_KEYS.loginTime, new Date().toLocaleString());

      showStatusMessage(statusMessage, "Login successful! Opening dashboard...", "success");
      loginButton.disabled = true;
      loginButton.textContent = "Redirecting...";

      window.setTimeout(function () {
        window.location.replace("dashboard.html");
      }, 600);
    });
  }

  function initDashboardPage() {
    if (!isLoggedIn()) {
      window.location.replace("index.html");
      return;
    }

    const userEmail = sessionStorage.getItem(SESSION_KEYS.userEmail) || "";
    const loginTime = sessionStorage.getItem(SESSION_KEYS.loginTime) || "Just now";
    const displayName = formatDisplayName(userEmail);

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

    function handleLogout() {
      sessionStorage.removeItem(SESSION_KEYS.isLoggedIn);
      sessionStorage.removeItem(SESSION_KEYS.userEmail);
      sessionStorage.removeItem(SESSION_KEYS.loginTime);
      sessionStorage.setItem(SESSION_KEYS.logoutSuccess, "true");
      window.location.replace("index.html");
    }

    const logoutButton = document.getElementById("logoutButton");
    const logoutButtonSecondary = document.getElementById("logoutButtonSecondary");

    if (logoutButton) logoutButton.addEventListener("click", handleLogout);
    if (logoutButtonSecondary) logoutButtonSecondary.addEventListener("click", handleLogout);
  }
})();
