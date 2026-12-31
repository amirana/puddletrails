import * as authService from "./auth.service.js";
import ApiResponse from "../../common/utils/api-response.js";

const refreshCookieOptions = () => {
    const secure = process.env.NODE_ENV === "production";
    return { httpOnly: true, secure, partitioned: secure, sameSite: secure ? "none" : "lax" };
};

// Remove the legacy unpartitioned cookie first so two tokens with the
// same name never compete when the browser allows third-party cookies.
const clearLegacyCookie = (res, options) => {
    if (options.partitioned) res.clearCookie("refreshToken", { ...options, partitioned: false });
};

const setRefreshCookie = (res, token) => {
    const options = refreshCookieOptions();
    clearLegacyCookie(res, options);
    res.cookie("refreshToken", token, {
        ...options,
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });
};

const register = async (req, res) => {
    const user = await authService.register(req.body);
    const verificationEmailSent = user.verificationEmailSent;
    ApiResponse.created(
        res,
        verificationEmailSent
            ? "Registration successful. Check your inbox for a verification link."
            : "Account created, but we couldn't send the verification email. Try requesting a new link.",
        user,
    );
};

const resendVerificationEmail = async (req, res) => {
    await authService.resendVerificationEmail(req.body.email, req.body.invitationId);
    ApiResponse.ok(
        res,
        "If an unverified account exists for that email, a verification link will be sent. Check your inbox shortly.",
    );
};

const login = async (req, res) => {
    const { user, accessToken, refreshToken } = await authService.login(
        req.body,
    );

    setRefreshCookie(res, refreshToken);

    ApiResponse.ok(res, "Login successfully", { user, accessToken });
};

const refreshToken = async (req, res) => {
    const token = req.cookies?.refreshToken;
    const { accessToken, refreshToken } = await authService.refresh(token, req.body?.userId);

    setRefreshCookie(res, refreshToken);

    ApiResponse.ok(res, "Token refreshed", { accessToken });
};

const logout = async (req, res) => {
    await authService.logout(req.user.id, req.cookies?.refreshToken);
    const options = refreshCookieOptions();
    clearLegacyCookie(res, options);
    res.clearCookie("refreshToken", options);
    ApiResponse.ok(res, "Logout successfully");
};

const verifyEmail = async (req, res) => {
    const result = await authService.verifyEmail(req.params.token);
    ApiResponse.ok(res, "Email verified successfully", result);
};

const forgotPassword = async (req, res) => {
    await authService.forgotPassword(req.body.email, req.body.invitationId);
    ApiResponse.ok(res, "Password reset email sent");
};

const resetPassword = async (req, res) => {
    await authService.resetPassword(req.params.token, req.body.password);
    ApiResponse.ok(res, "Password reset successful");
};

const profile = async (req, res) => {
    const user = await authService.profile(req.user.id);
    ApiResponse.ok(res, "User profile", user);
};

const updateProfile = async (req, res) => {
    const user = await authService.updateProfile(req.user.id, req.body);
    ApiResponse.ok(res, "Profile updated", user);
};

const updateAvatar = async (req, res) => {
    const user = await authService.updateAvatar(req.user.id, req.file);
    ApiResponse.ok(res, "Profile photo updated", user);
};

export {
    register,
    resendVerificationEmail,
    login,
    refreshToken,
    logout,
    profile,
    updateProfile,
    updateAvatar,
    verifyEmail,
    forgotPassword,
    resetPassword,
};
