import * as addressService from "../services/addressService.js";
import * as profileService from "../services/profileService.js";
import * as profileSecurityService from "../services/profileSecurityService.js";
import { inputFrom, inputWithUrl } from "./requestInput.js";
import { setLoginCookie } from "../utils/jwt.js";

// From addressController.js
export async function getAddresses(req, res) {
  const result = await addressService.getAddresses(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function addAddress(req, res) {
  const result = await addressService.addAddress(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function editAddress(req, res) {
  const result = await addressService.editAddress(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function deleteAddress(req, res) {
  const result = await addressService.deleteAddress(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function setDefaultAddress(req, res) {
  const result = await addressService.setDefaultAddress(inputFrom(req));
  return res.status(result.status).json(result.body);
}

// From profileController.js
export async function getPhoto(req, res) {
  const photo = await profileService.getProfilePhoto(inputFrom(req));
  if (!photo)
    return res.status(404).json({
      success: false,
      message: "Photo not found.",
    });
  res.type("jpeg");
  res.set("Cache-Control", "private, no-store");
  res.set("X-Content-Type-Options", "nosniff");
  return res.send(photo);
}
export async function updateProfile(req, res) {
  const result = await profileService.updateProfile(inputWithUrl(req));
  return res.status(result.status).json(result.body);
}

// From profileSecurityController.js
export async function requestEmailChange(req, res) {
  const result = await profileSecurityService.requestEmailChange(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function verifyEmailChange(req, res) {
  const result = await profileSecurityService.verifyEmailChange(inputWithUrl(req));
  if (result.authUser) {
    setLoginCookie(res, result.authUser);
  }
  return res.status(result.status).json(result.body);
}
export async function requestPasswordChange(req, res) {
  const result = await profileSecurityService.requestPasswordChange(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function changePassword(req, res) {
  const result = await profileSecurityService.changePassword(inputWithUrl(req));
  if (result.authUser) {
    setLoginCookie(res, result.authUser);
  }
  return res.status(result.status).json(result.body);
}
export async function resendSecurityCode(req, res) {
  const result = await profileSecurityService.resendSecurityCode(inputFrom(req));
  return res.status(result.status).json(result.body);
}
