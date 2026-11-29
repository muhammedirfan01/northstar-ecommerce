import * as registrationService from "../services/registrationService.js";
import * as registrationOtpService from "../services/registrationOtpService.js";
import * as passwordResetService from "../services/passwordResetService.js";
import * as loginService from "../services/loginService.js";
import * as googleSignInService from "../services/googleSignInService.js";
import { inputFrom, inputWithUrl } from "./requestInput.js";
import { setLoginCookie, clearLoginCookie } from "../utils/jwt.js";
import { formatUser } from "../middlewares/auth.js";

// From registrationController.js
export async function register(req, res) {
  const result = await registrationService.register(inputFrom(req));
  return res.status(result.status).json(result.body);
}

// From registrationOtpController.js
export async function verifyRegistration(req, res) {
  const result = await registrationOtpService.verifyRegistration(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function resendRegistrationOtp(req, res) {
  const result = await registrationOtpService.resendRegistrationOtp(inputFrom(req));
  return res.status(result.status).json(result.body);
}

// From passwordResetController.js
export async function requestRecovery(req, res) {
  const result = await passwordResetService.requestPasswordReset(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function resendRecovery(req, res) {
  const result = await passwordResetService.resendPasswordResetOtp(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function verifyRecovery(req, res) {
  const result = await passwordResetService.verifyPasswordResetOtp(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function resetPassword(req, res) {
  const result = await passwordResetService.resetPassword(inputFrom(req));
  return res.status(result.status).json(result.body);
}

// From loginController.js
export function currentUser(req, res) {
  return res.json({
    success: true,
    data: {
      user: formatUser(
        req.user,
        req.headers?.host
          ? `${req.protocol || "http"}://${req.headers.host}/api`
          : "",
      ),
    },
  });
}
export function logout(req, res) {
  clearLoginCookie(res);
  return res.json({
    success: true,
    message: "Logged out successfully",
  });
}
export async function startLogin(req, res) {
  const result = await loginService.startLogin(inputWithUrl(req));
  if (result.authUser) {
    setLoginCookie(res, result.authUser);
  }
  return res.status(result.status).json(result.body);
}

// From googleAuthController.js
export async function googleSignIn(req, res) {
  const result = await googleSignInService.googleSignIn(inputWithUrl(req));
  if (result.authUser) {
    setLoginCookie(res, result.authUser);
  }
  return res.status(result.status).json(result.body);
}

// From healthController.js
export function checkHealth(req, res) {
  res.json({
    success: true,
    message: "Northstar API is running",
  });
}
