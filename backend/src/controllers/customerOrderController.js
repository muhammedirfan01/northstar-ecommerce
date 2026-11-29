import * as checkoutService from "../services/checkoutService.js";
import * as customerOrderService from "../services/customerOrderService.js";
import * as paymentService from "../services/paymentService.js";
import * as orderService from "../services/orderService.js";
import * as returnService from "../services/returnService.js";
import * as refundService from "../services/refundService.js";
import * as invoiceService from "../services/invoiceService.js";
import { inputFrom } from "./requestInput.js";
import { getReturnPhoto as readPhoto } from "../services/returnPhotoService.js";

// From orderController.js
export async function previewOrder(req, res) {
  const result = await checkoutService.previewOrder(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function placeOrder(req, res) {
  const result = await checkoutService.placeOrder(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function listOrders(req, res) {
  const result = await customerOrderService.listOrders(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function getOrder(req, res) {
  const result = await customerOrderService.getOrder(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function cancelOrder(req, res) {
  const result = await customerOrderService.cancelOrder(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function startPayment(req, res) {
  const result = await paymentService.startPayment(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function verifyPayment(req, res) {
  const result = await paymentService.verifyPayment(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function reconcilePayment(req, res) {
  const result = await paymentService.checkPaymentStatus(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function reconcileAdminPayment(req, res) {
  const result = await paymentService.checkPaymentStatus(
    inputFrom(req),
    true,
  );
  return res.status(result.status).json(result.body);
}


export async function changePaymentMethod(req, res) {
  const result = await paymentService.changePaymentMethod(inputFrom(req));
  return res.status(result.status).json(result.body);
}

// From orderValidationController.js
export async function checkout(req, res) {
  const result = await orderService.calculateOrder(inputFrom(req));
  return res.status(result.status).json(result.body);
}

// From returnController.js
async function sendPhoto(req, res, admin) {
  const photo = await readPhoto(inputFrom(req), admin);
  res.set({
    "Content-Type": "image/jpeg",
    "Content-Disposition": `inline; filename="${photo.filename}"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  return res.status(200).send(photo.bytes);
}
export const getReturnPhoto = (req, res) => sendPhoto(req, res, false);
export const getAdminReturnPhoto = (req, res) => sendPhoto(req, res, true);

export async function requestReturn(req, res) {
  const result = await returnService.requestReturn(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function cancelReturn(req, res) {
  const result = await returnService.cancelReturn(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function reviewReturn(req, res) {
  const result = await returnService.reviewReturn(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function completeReturn(req, res) {
  const result = await returnService.completeReturn(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function updateReplacement(req, res) {
  const result = await returnService.updateReplacement(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function processRefund(req, res) {
  const result = await refundService.processRefund(inputFrom(req));
  return res.status(result.status).json(result.body);
}

// From invoiceController.js
async function sendInvoice(req, res, admin) {
  const invoice = await invoiceService.getInvoice(inputFrom(req), admin);
  res.set({
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="${invoice.filename}"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  return res.status(200).send(invoice.bytes);
}
export const getInvoice = (req, res) => sendInvoice(req, res, false);
export const getAdminInvoice = (req, res) => sendInvoice(req, res, true);
