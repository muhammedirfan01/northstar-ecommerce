import * as wishlistService from "../services/wishlistService.js";
import * as cartService from "../services/cartService.js";
import * as supportService from "../services/supportService.js";
import * as walletService from "../services/walletService.js";
import * as postalService from "../services/postalService.js";
import { inputFrom } from "./requestInput.js";

// From shoppingController.js
export async function getCart(req, res) {
  const result = await cartService.getCart(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function addToCart(req, res) {
  const result = await cartService.addToCart(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function updateCartItem(req, res) {
  const result = await cartService.updateCartItem(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function removeCartItem(req, res) {
  const result = await cartService.removeCartItem(inputFrom(req));
  return res.status(result.status).json(result.body);
}


export async function getWishlist(req, res) {
  const result = await wishlistService.getWishlist(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function addToWishlist(req, res) {
  const result = await wishlistService.addToWishlist(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function removeFromWishlist(req, res) {
  const result = await wishlistService.removeFromWishlist(inputFrom(req));
  return res.status(result.status).json(result.body);
}

// From customerCareController.js
export async function getContact(req, res) {
  const result = await supportService.getContact(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function sendMessage(req, res) {
  const result = await supportService.sendMessage(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function getWallet(req, res) {
  const result = await walletService.getWallet(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function getPostalLocation(req, res) {
  const result = await postalService.getPostalLocation(inputFrom(req));
  return res.status(result.status).json(result.body);
}
