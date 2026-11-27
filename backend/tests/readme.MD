addressManagement.test.js — Checks address limits, defaults, ownership and concurrent edits.
adminCouponScenarios.test.js — Checks coupon editing, deletion, restoration and usage protection.
adminCustomerScenarios.test.js — Checks customer blocking and session invalidation.
adminExportScenarios.test.js — Checks CSV formatting, exports and formula protection.
adminOrderScenarios.test.js — Checks order status changes and COD payment recording.
adminRequestScenarios.test.js — Checks support-request searches, filters and pagination.
auditFixes.test.js — Checks stock-edit conflicts, variant deletion and related regressions.
auth.test.js — Checks registration, password confirmation, OTPs and account restrictions.
authSessions.test.js — Checks valid, outdated and blocked-account sessions.
basicPaymentVerification.test.js — Checks payment signatures, amounts and duplicate verification.
business.test.js — Checks campaign validation and sales-report date boundaries.
campaignScenarios.test.js — Checks campaign targets, discount calculations and coupon combinations.
campaignStorefront.test.js — Checks consistent offer prices across shopping pages.
cartMutationScenarios.test.js — Checks quantity changes, removal, stock limits and wishlist capacity.
catalog.test.js — Checks catalog validation and uploaded image contents.
catalogLifecycle.test.js — Checks product/category deletion, restoration and availability.
catalogRefresh.test.js — Checks category hierarchy and variant configuration.
catalogStoreRoutes.test.js — Checks public catalog endpoints and responses.
categoryCreate.test.js — Checks category creation, duplicates, hierarchy and image uploads.
checkoutCoupon.test.js — Checks 100% coupons and Razorpay minimum amounts.
checkoutPricing.test.js — Checks shipping charges and final totals.
checkoutRetryScenarios.test.js — Checks duplicate checkout requests and forged input.
couponValidation.test.js — Checks coupon fields, dates, limits and statuses.
customerCare.test.js — Checks postal verification and support-form validation.
customerOrderAccess.test.js — Checks order ownership, searches and pagination.
errorResponseScenarios.test.js — Checks error messages, status codes and retry headers.
loginScenarios.test.js — Checks password login and Google account handling.
orderController.test.js — Checks checkout responses and endpoint authentication.
orderInvoice.test.js — Checks generated invoice contents and PDF output.
orderTransactions.test.js — Checks real checkout transactions, rollback, concurrency and stock restoration.
passwordRecovery.test.js — Checks recovery OTPs, reset tokens and password changes.
paymentSafety.test.js — Checks payment-window failures, retries and cancellation races.
pendingFixes.test.js — Checks subcategory filters, status sorting and variant image rules.
photoResponseUrls.test.js — Checks customer and admin profile-photo URLs.
postalValidationScenarios.test.js — Checks PIN verification, caching and provider failures.
productDeleteValidation.test.js — Checks deletion/restoration of legacy products.
productDetails.test.js — Checks product presentation and variant validation.
productImageMinimum.test.js — Checks gallery limits and image ownership.
productListing.test.js — Checks admin product sorting, summaries and pagination.
profileCloudinary.test.js — Checks profile uploads and image cleanup.
profileSecurityScenarios.test.js — Checks email/password verification and session updates.
refundVerification.test.js — Checks refund amounts, payment references and duplicate processing.
returnPhotos.test.js — Checks return-photo uploads, access control and cleanup.
returnWorkflowScenarios.test.js — Checks return submission, cancellation, review and receipt.
rewriteCompatibility.test.js — Checks controller responses, cookies, photos and address behaviour.
routeCleanup.test.js — Checks retired endpoints and protected routes.
salesReport.test.js — Checks real sales totals, refunds, rankings and pagination.
serviceBoundary.test.js — Checks validation before database operations.
shopping.test.js — Checks cart prices, availability and quantity limits.
startup.test.js — Checks environment loading and server-port configuration.
stockAdjustment.test.js — Checks stock changes, history, retries and version conflicts.
supportRequest.test.js — Checks support-status updates and concurrent edits.
walletScenarios.test.js — Checks wallet debits, refunds, balances and transaction ownership.