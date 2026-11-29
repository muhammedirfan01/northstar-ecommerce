import * as adminService from "../services/adminService.js";
import * as offers from "../services/campaignService.js";
import * as reports from "../services/salesReportService.js";
import * as service from "../services/adminCouponService.js";
import * as payments from "../services/adminPaymentService.js";
import * as adjustments from "../services/stockAdjustmentService.js";
import * as exports from "../services/adminExportService.js";
import * as adminOrderService from "../services/adminOrderService.js";
import * as adminRequestService from "../services/adminRequestService.js";
import * as categoryService from "../services/categoryService.js";
import * as inventoryService from "../services/inventoryService.js";
import * as variantService from "../services/variantService.js";
import * as productService from "../services/productService.js";
import { inputFrom, inputWithUrl } from "./requestInput.js";

// From adminController.js
export async function getCustomerPhoto(req, res) {
  const photo = await adminService.getCustomerPhoto(inputFrom(req));
  if (!photo)
    return res.status(404).json({
      success: false,
      message: "Photo not found.",
    });
  res.set({
    "Content-Type": "image/jpeg",
    "X-Content-Type-Options": "nosniff",
  });
  return res.send(photo);
}
export async function getCustomers(req, res) {
  const result = await adminService.getCustomers(inputWithUrl(req));
  return res.status(result.status).json(result.body);
}
export async function setCustomerStatus(req, res) {
  const result = await adminService.setCustomerStatus(inputWithUrl(req));
  return res.status(result.status).json(result.body);
}
export async function getCustomer(req, res) {
  const result = await adminService.getCustomer(inputWithUrl(req));
  return res.status(result.status).json(result.body);
}
export async function deleteCustomer(req, res) {
  const result = await adminService.deleteCustomer(inputWithUrl(req));
  return res.status(result.status).json(result.body);
}
export async function restoreCustomer(req, res) {
  const result = await adminService.restoreCustomer(inputWithUrl(req));
  return res.status(result.status).json(result.body);
}
export async function getDashboard(req, res) {
  const result = await adminService.getDashboard(inputFrom(req));
  return res.status(result.status).json(result.body);
}

// From adminBusinessController.js
export async function listOffers(req, res) {
  const result = await offers.listOffers(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function listTargets(req, res) {
  const result = await offers.listTargets(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function createOffer(req, res) {
  const result = await offers.createOffer(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function editOffer(req, res) {
  const result = await offers.editOffer(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function setOfferStatus(req, res) {
  const result = await offers.setOfferStatus(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function salesReport(req, res) {
  const result = await reports.salesReport(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function exportSales(req, res) {
  const result = await reports.exportSales(inputFrom(req));
  return res.attachment(result.filename).type("text/csv").send(result.bytes);
}

// From adminCouponController.js
export async function listCoupons(req, res) {
  const result = await service.listCoupons(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function createCoupon(req, res) {
  const result = await service.createCoupon(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function editCoupon(req, res) {
  const result = await service.editCoupon(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function setCouponStatus(req, res) {
  const result = await service.setCouponStatus(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function deleteCoupon(req, res) {
  const result = await service.deleteCoupon(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function restoreCoupon(req, res) {
  const result = await service.restoreCoupon(inputFrom(req));
  return res.status(result.status).json(result.body);
}

// From adminOperationsController.js
export async function listPayments(req, res) {
  const result = await payments.listPayments(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function adjustStock(req, res) {
  const result = await adjustments.adjustStock(inputFrom(req));
  return res.status(result.status).json(result.body);
}
async function sendExport(req, res, kind) {
  const result = await exports.exportAdminData(inputFrom(req), kind);
  res.set({
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${result.filename}"`,
  });
  return res.status(200).send(result.bytes);
}
export const exportOrders = (req, res) => sendExport(req, res, "orders");
export const exportPayments = (req, res) => sendExport(req, res, "payments");
export const exportInventory = (req, res) => sendExport(req, res, "inventory");

// From adminOrderController.js
export async function listOrders(req, res) {
  const result = await adminOrderService.listOrders(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function getOrder(req, res) {
  const result = await adminOrderService.getOrder(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function cancelOrder(req, res) {
  const result = await adminOrderService.cancelOrder(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function updateOrderStatus(req, res) {
  const result = await adminOrderService.updateOrderStatus(
    inputFrom(req),
  );
  return res.status(result.status).json(result.body);
}

export async function markOrderPaid(req, res) {
  const result = await adminOrderService.markOrderPaid(inputFrom(req));
  return res.status(result.status).json(result.body);
}

// From adminRequestController.js
export async function listRequests(req, res) {
  const result = await adminRequestService.listRequests(inputFrom(req));
  return res.status(result.status).json(result.body);
}
export async function updateRequest(req, res) {
  const result = await adminRequestService.updateRequest(inputFrom(req));
  return res.status(result.status).json(result.body);
}

// From categoryController.js
export async function addCategory(req, res) {
  const result = await categoryService.addCategory(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function listCategories(req, res) {
  const result = await categoryService.listCategories(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function saveCategory(req, res) {
  const result = await categoryService.saveCategory(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function setCategoryListed(req, res) {
  const result = await categoryService.setCategoryListed(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function deleteCategory(req, res) {
  const result = await categoryService.deleteCategory(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function restoreCategory(req, res) {
  const result = await categoryService.restoreCategory(inputFrom(req));
  return res.status(result.status).json(result.body);
}

// From inventoryController.js
export async function listInventory(req, res) {
  const result = await inventoryService.listInventory(inputFrom(req));
  return res.status(result.status).json(result.body);
}

// From productController.js
export async function listProducts(req, res) {
  const result = await productService.listProducts(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function getProduct(req, res) {
  const result = await productService.getProduct(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function saveProduct(req, res) {
  const result = await productService.saveProduct(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function setProductListed(req, res) {
  const result = await productService.setProductListed(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function deleteProduct(req, res) {
  const result = await productService.deleteProduct(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function saveVariant(req, res) {
  const result = await variantService.saveVariant(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function deleteVariant(req, res) {
  const result = await variantService.deleteVariant(inputFrom(req));
  return res.status(result.status).json(result.body);
}

export async function restoreProduct(req, res) {
  const result = await productService.restoreProduct(inputFrom(req));
  return res.status(result.status).json(result.body);
}
