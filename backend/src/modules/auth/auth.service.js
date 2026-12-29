import mongoose from "mongoose";
import Invitation from "../trip/tripinvitation.model.js";
import PendingTrip from "../trip/pending-trip.model.js";
import { saveDraft, validateDraft } from "../trip/import-trip.service.js";
import crypto from "crypto";
import User from "./auth.model.js";
import ApiError from "../../common/utils/api-error.js";
import {
    generateAccessToken,
    generateResetToken,
    verifyRefreshToken,
    generateRefreshToken,
} from "../../common/utils/jwt.utils.js";
import {
    sendVerificationEmail,
    sendResetPasswordEmail,
} from "../../common/config/email.js";
import { uploadOnCloudinary } from "../../common/utils/cloudinary.js";

// Hash refresh token before storing — same approach as reset tokens
const hashToken = (token) =>
    crypto.createHash("sha256").update(token).digest("hex");

async function matchingInvitation(email, id) {
    if (id && await Invitation.exists({ _id: id, email })) return id;
}

const deliverVerificationEmail = async (user, invitationId) => {
    const { rawToken, hashedToken } = generateResetToken();
    const reference = await matchingInvitation(user.email, invitationId) || user.verificationInvitation;
    user.verificationInvitation = reference;
    user.verificationToken = hashedToken;
    user.verificationEmailSentAt = new Date();
    await user.save({ validateBeforeSave: false });

    try {
        await sendVerificationEmail(user.email, rawToken, reference);
        return true;
    } catch {
        console.error("Failed to send verification email");
        user.verificationEmailSentAt = undefined;
        await user.save({ validateBeforeSave: false });
        return false;
    }
};

const register = async ({ firstName, lastName, email, password, guestTrip, invitationId }) => {
    // user registration
    const existing = await User.findOne({ email });

    if (existing) throw ApiError.conflict("Email already exists");

    if (guestTrip) validateDraft(guestTrip);
    const fields = { firstName, lastName, email, password };
    const user = guestTrip
        ? await mongoose.connection.transaction(async session => {
            const [account] = await User.create([fields], { session });
            await PendingTrip.create([{
                _id: account._id, draft: guestTrip,
                expiresAt: new Date(Date.now() + 7 * 86400000),
            }], { session });
            return account;
        })
        : await User.create(fields);

    user.$session(null);
    const verificationEmailSent = await deliverVerificationEmail(user, invitationId);

    const userObj = user.toObject();
    delete userObj.password;
    delete userObj.verificationToken;
    delete userObj.verificationInvitation;
    delete userObj._id;

    return { ...userObj, verificationEmailSent, guestTripSaved: Boolean(guestTrip) };
};

const resendVerificationEmail = async (email, invitationId) => {
    const user = await User.findOne({ email }).select(
        "+verificationToken +verificationEmailSentAt +verificationInvitation",
    );

    // Keep the response indistinguishable for missing and already verified
    // accounts, and throttle repeated requests per address.
    if (!user || user.isVerified) return;
    const sentAt = user.verificationEmailSentAt?.getTime();
    if (sentAt && Date.now() - sentAt < 60_000) return;

    await deliverVerificationEmail(user, invitationId);
};

const login = async ({ email, password }) => {
    // take email and check in db
    // check if password is correct
    // check if user is verified or not

    const user = await User.findOne({ email }).select("+password");

    if (!user) throw ApiError.unAuthorized("Invalid email or password");

    // compare password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) throw ApiError.unAuthorized("Invalid email or password");

    if (!user.isVerified) {
        throw ApiError.forbidden("Please verify your email before login");
    }

    const accessToken = generateAccessToken({ id: user._id });
    const refreshToken = generateRefreshToken({ id: user._id });

    // Store hashed refresh token in DB so it can be invalidated on logout
    user.refreshToken = hashToken(refreshToken);
    await user.save({ validateBeforeSave: false }); // stop validation before save

    const userObj = user.toObject();
    delete userObj.password;
    delete userObj.refreshToken;

    return { user: userObj, accessToken, refreshToken };
};

const refresh = async (token, expectedUserId) => {
    if (!token) throw ApiError.unAuthorized("Refresh token missing");

    const { id } = verifyRefreshToken(token);
    // The cookie may have changed if a different account logged in in another tab.
    if (expectedUserId !== undefined && expectedUserId !== id) {
        throw ApiError.unAuthorized("Account changed. Please log in again.");
    }

    const accessToken = generateAccessToken({ id });
    const refreshToken = generateRefreshToken({ id });

    // Rotate only if this cookie is still current, including during concurrent logout.
    const result = await User.updateOne(
        { _id: id, refreshToken: hashToken(token) },
        { $set: { refreshToken: hashToken(refreshToken) } },
    );
    if (!result.matchedCount) {
        throw ApiError.unAuthorized("Invalid refresh token — please log in again");
    }

    return { accessToken, refreshToken };
};

const logout = async (userId, token) => {
    if (!token) return;
    await User.updateOne(
        { _id: userId, refreshToken: hashToken(token) },
        { $unset: { refreshToken: 1 } },
    );
};

const forgotPassword = async (email, invitationId) => {
    const user = await User.findOne({ email });

    if (!user)
        throw ApiError.notFound("No account found associated with this email");

    const { rawToken, hashedToken } = generateResetToken();

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = Date.now() + 15 * 60 * 1000;

    await user.save();

    try {
        await sendResetPasswordEmail(email, rawToken, await matchingInvitation(email, invitationId));
    } catch {
        throw new ApiError(502, "Could not send the reset link. Please try again.");
    }
};

const resetPassword = async (token, newPassword) => {
    const hashedToken = hashToken(token);

    const user = await User.findOne({
        resetPasswordToken: hashedToken,
        resetPasswordExpires: { $gt: Date.now() },
    }).select("+resetPasswordToken +resetPasswordExpires");

    if (!user) throw ApiError.badRequest("Invalid or expired reset token");

    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();
};

const getMe = async (userId) => {
    const user = await User.findById(userId);
    if (!user) throw ApiError.notFound("User not found");
    return user;
};

const verifyEmail = async (token) => {
    const trimmed = String(token).trim();
    if (!trimmed) {
        throw ApiError.badRequest("Invalid or expired verification token");
    }

    const verificationToken = hashToken(trimmed);
    const user = await User.findOne({ verificationToken }).select("_id");
    const invalid = () => ApiError.badRequest("Invalid or expired verification token");
    if (!user) throw invalid();

    const pending = await PendingTrip.findById(user._id).lean();
    const draft = pending?.expiresAt > new Date() ? pending.draft : null;
    const verify = async session => {
        const result = await User.updateOne(
            { _id: user._id, verificationToken },
            {
                $set: { isVerified: true, ...(draft && { verifiedGuestId: draft.id }) },
                $unset: { verificationToken: 1, verificationInvitation: 1 },
            },
            { session },
        );
        if (!result.modifiedCount) throw invalid();
        if (draft) await saveDraft(draft, user._id, session);
        if (pending) await PendingTrip.deleteOne({ _id: user._id }, { session });
    };
    if (pending) await mongoose.connection.transaction(verify);
    else await verify();
    return { guestTripImported: Boolean(draft) };
};

const profile = async (userId) => {
    const user = await User.findById(userId);

    if (!user) throw ApiError.notFound("User not found");
    return user;
};

const updateProfile = async (userId, { city, country }) => {
    const profileData = {};
    if (city !== undefined) profileData.city = city;
    if (country !== undefined) profileData.country = country;

    const user = await User.findByIdAndUpdate(
        userId,
        { $set: profileData },
        { new: true, runValidators: true, select: "firstName lastName email avatar city country isVerified" },
    );
    if (!user) throw ApiError.notFound("User not found");
    return user;
};

const updateAvatar = async (userId, file) => {
    if (!file) throw ApiError.badRequest("Choose a profile photo to upload");

    const user = await User.findById(userId);
    if (!user) {
        const fs = await import("node:fs/promises");
        await fs.unlink(file.path).catch(() => {});
        throw ApiError.notFound("User not found");
    }

    let uploaded;
    try {
        uploaded = await uploadOnCloudinary(file.path, "traverse/avatars");
    } catch (error) {
        console.error("Failed to upload profile photo", { message: error.message });
        throw new ApiError(502, "Profile photo upload failed. Please try again.");
    }

    user.avatar = uploaded.secure_url;
    await user.save();
    return User.findById(userId).select("firstName lastName email avatar city country isVerified");
};

export {
    register,
    resendVerificationEmail,
    login,
    logout,
    forgotPassword,
    resetPassword,
    refresh,
    profile,
    updateProfile,
    updateAvatar,
    verifyEmail,
};
