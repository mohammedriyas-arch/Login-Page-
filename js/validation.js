/* =====================================================
   Form Validation & UI Feedback Helpers
   Pure Vanilla JavaScript (No frameworks or dependencies)
   ===================================================== */

(function (global) {
  "use strict";

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const MIN_PASSWORD_LENGTH = 6;

  /**
   * Validates an email address string.
   * Returns { valid: boolean, message: string }.
   */
  function validateEmail(rawEmail) {
    const email = typeof rawEmail === "string" ? rawEmail.trim() : "";

    if (email === "") {
      return { valid: false, message: "Please enter your email address." };
    }
    if (!EMAIL_REGEX.test(email)) {
      return {
        valid: false,
        message: "Please enter a valid email address (e.g., name@example.com)."
      };
    }

    return { valid: true, value: email, message: "" };
  }

  /**
   * Validates a password string.
   * When enforceStrength is true (Create Account / Reset Password),
   * checks the minimum password length requirement.
   */
  function validatePassword(rawPassword, enforceStrength) {
    const password = typeof rawPassword === "string" ? rawPassword : "";

    if (password.trim() === "") {
      return { valid: false, message: "Please enter your password." };
    }
    if (enforceStrength && password.length < MIN_PASSWORD_LENGTH) {
      return {
        valid: false,
        message: "Password must be at least " + MIN_PASSWORD_LENGTH + " characters long."
      };
    }

    return { valid: true, value: password, message: "" };
  }

  /**
   * Validates both email and password together for Sign In or Create Account.
   * mode: "signin" | "signup"
   */
  function validateAuthForm(rawEmail, rawPassword, mode) {
    const emailResult = validateEmail(rawEmail);
    const passwordResult = validatePassword(rawPassword, mode === "signup");

    return {
      valid: emailResult.valid && passwordResult.valid,
      email: emailResult.value || "",
      password: passwordResult.value || "",
      errors: {
        email: emailResult.message,
        password: passwordResult.message
      }
    };
  }

  /**
   * Displays an inline validation error message below a form field.
   */
  function setFieldError(input, errorElement, message) {
    if (!input || !errorElement) return;
    errorElement.textContent = message;
    input.classList.add("input-error");
    input.setAttribute("aria-invalid", "true");
  }

  /**
   * Clears the inline validation error message below a form field.
   */
  function clearFieldError(input, errorElement) {
    if (!input || !errorElement) return;
    errorElement.textContent = "";
    input.classList.remove("input-error");
    input.removeAttribute("aria-invalid");
  }

  /**
   * Shows a status banner message inside the existing #statusMessage element.
   * type: "success" | "error" | "info"
   */
  function showStatusMessage(element, message, type) {
    if (!element) return;
    element.textContent = message;
    element.className = "status-message " + (type || "info");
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
   * Attaches Show/Hide password behavior to an existing input and button pair.
   */
  function bindPasswordToggle(input, button) {
    if (!input || !button) return;
    button.addEventListener("click", function () {
      const isHidden = input.type === "password";
      input.type = isHidden ? "text" : "password";
      button.textContent = isHidden ? "Hide" : "Show";
      button.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
      button.setAttribute("aria-pressed", String(isHidden));
      input.focus();
    });
  }

  /**
   * Derives a clean display name from an email address prefix.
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

  global.AuthValidation = {
    EMAIL_REGEX: EMAIL_REGEX,
    MIN_PASSWORD_LENGTH: MIN_PASSWORD_LENGTH,
    validateEmail: validateEmail,
    validatePassword: validatePassword,
    validateAuthForm: validateAuthForm,
    setFieldError: setFieldError,
    clearFieldError: clearFieldError,
    showStatusMessage: showStatusMessage,
    hideStatusMessage: hideStatusMessage,
    bindPasswordToggle: bindPasswordToggle,
    formatDisplayName: formatDisplayName
  };
})(window);
