/* =====================================================
   Session Management Module (Supabase-Ready)
   Pure Vanilla JavaScript — NO fake auth or localStorage fallback.
   Connect your real Supabase client in getSupabaseClient() later.
   ===================================================== */

(function (global) {
  "use strict";

  const LOGIN_PAGE = "index.html";
  const DASHBOARD_PAGE = "dashboard.html";

  /**
   * TODO: SUPABASE INTEGRATION
   * Return your initialized Supabase v2 client instance here once connected.
   * Example:
   *   const SUPABASE_URL = "https://YOUR_PROJECT_ID.supabase.co";
   *   const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_YOUR_KEY";
   *   return window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
   *     auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
   *   });
   *
   * NEVER place a service_role key, secret key, or database password in frontend JS.
   */
  function getSupabaseClient() {
    return null;
  }

  /**
   * Returns true when a real authentication provider client is attached.
   */
  function isProviderConfigured() {
    const client = getSupabaseClient();
    return Boolean(client && client.auth);
  }

  /**
   * Builds an absolute URL to a sibling page when served over HTTP/HTTPS.
   */
  function getPageUrl(fileName) {
    if (window.location.protocol !== "http:" && window.location.protocol !== "https:") {
      return undefined;
    }
    const path = window.location.pathname;
    const baseDir = path.slice(0, path.lastIndexOf("/") + 1);
    return window.location.origin + baseDir + fileName;
  }

  /**
   * Prevents redirect loops by skipping redirect if already on the target page.
   */
  function safeRedirect(targetFile) {
    const currentFile = (window.location.pathname.split("/").pop() || LOGIN_PAGE).toLowerCase();
    const normalizedTarget = targetFile.toLowerCase();

    if (currentFile === normalizedTarget) {
      return;
    }
    window.location.replace(targetFile);
  }

  /**
   * Retrieves the current authenticated session from the real provider.
   * Does NOT fabricate a session or read fake flags from localStorage.
   */
  async function getCurrentSession() {
    const client = getSupabaseClient();
    if (!client || !client.auth) {
      return {
        session: null,
        error: null,
        providerConfigured: false
      };
    }

    /*
     * TODO: SUPABASE INTEGRATION (already wired for Supabase JS v2 once client is returned)
     */
    const { data, error } = await client.auth.getSession();
    if (error || !data || !data.session) {
      return {
        session: null,
        error: error || null,
        providerConfigured: true
      };
    }

    // Verify user server-side to catch expired or revoked sessions
    const userResult = await client.auth.getUser();
    if (userResult.error || !userResult.data || !userResult.data.user) {
      return {
        session: null,
        error: userResult.error || new Error("Session is no longer valid."),
        providerConfigured: true
      };
    }

    return {
      session: Object.assign({}, data.session, { user: userResult.data.user }),
      error: null,
      providerConfigured: true
    };
  }

  /**
   * Returns true only when a verified session exists from the real provider.
   */
  async function isAuthenticated() {
    const result = await getCurrentSession();
    return Boolean(result.session && result.session.user);
  }

  /**
   * Protects dashboard.html by redirecting unauthenticated visitors to index.html.
   * Returns the verified session object or null if redirected.
   */
  async function requireAuthentication() {
    document.documentElement.classList.add("auth-pending");

    const result = await getCurrentSession();
    if (!result.session || !result.session.user) {
      safeRedirect(LOGIN_PAGE);
      return null;
    }

    document.documentElement.classList.remove("auth-pending");
    return result.session;
  }

  /**
   * Redirects already-authenticated users from index.html to dashboard.html.
   */
  async function redirectIfAuthenticated() {
    const authenticated = await isAuthenticated();
    if (authenticated) {
      safeRedirect(DASHBOARD_PAGE);
      return true;
    }
    return false;
  }

  /**
   * Subscribes to authentication state changes (login, logout, token refresh, recovery).
   * Returns an unsubscribe function.
   */
  function onAuthStateChange(callback) {
    const client = getSupabaseClient();
    if (!client || !client.auth || typeof callback !== "function") {
      return function unsubscribe() {};
    }

    /*
     * TODO: SUPABASE INTEGRATION (active automatically once getSupabaseClient() returns a client)
     */
    const { data } = client.auth.onAuthStateChange(function (event, session) {
      callback(event, session);
    });

    return function unsubscribe() {
      if (data && data.subscription && typeof data.subscription.unsubscribe === "function") {
        data.subscription.unsubscribe();
      }
    };
  }

  /**
   * Signs the user out through the real provider and redirects to the login page.
   */
  async function logout() {
    const client = getSupabaseClient();

    if (client && client.auth) {
      /*
       * TODO: SUPABASE INTEGRATION
       * Clears the active Supabase session on client and server.
       */
      const { error } = await client.auth.signOut();
      if (error) {
        return { success: false, error: error };
      }
    }

    safeRedirect(LOGIN_PAGE);
    return {
      success: Boolean(client && client.auth),
      providerConfigured: Boolean(client && client.auth),
      error: null
    };
  }

  global.AuthSession = {
    LOGIN_PAGE: LOGIN_PAGE,
    DASHBOARD_PAGE: DASHBOARD_PAGE,
    getSupabaseClient: getSupabaseClient,
    isProviderConfigured: isProviderConfigured,
    getPageUrl: getPageUrl,
    safeRedirect: safeRedirect,
    getCurrentSession: getCurrentSession,
    isAuthenticated: isAuthenticated,
    requireAuthentication: requireAuthentication,
    redirectIfAuthenticated: redirectIfAuthenticated,
    onAuthStateChange: onAuthStateChange,
    logout: logout
  };
})(window);
