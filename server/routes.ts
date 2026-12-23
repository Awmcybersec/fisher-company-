import express, { type NextFunction, type Request, type Response } from 'express';
import type { UserAccount, UserRole } from '../src/types';
import {
  extractBearerToken,
  hasForbiddenPaymentFields,
  sanitizeUser,
  signToken,
  verifyPassword,
  verifyToken,
} from './auth';
import { StoreError } from './db';
import type { IFisheriesStore } from './storeInterface';

interface AuthenticatedRequest extends Request {
  authUser?: UserAccount;
}

function handleError(err: unknown, res: Response): void {
  if (err instanceof StoreError) {
    res.status(err.status).json({ ok: false, error: err.message });
    return;
  }
  console.error(
    JSON.stringify({
      level: 'error',
      event: 'api_error',
      message: err instanceof Error ? err.message : String(err),
      timestamp: new Date().toISOString(),
    })
  );
  res.status(500).json({ ok: false, error: 'Internal server error.' });
}

export function createApiRouter(store: IFisheriesStore): express.Router {
  const router = express.Router();

  const resolveAuthUser = async (req: AuthenticatedRequest): Promise<UserAccount | null> => {
    const token = extractBearerToken(req);
    if (!token) return null;
    const payload = verifyToken(token);
    if (!payload) return null;
    const user = await store.getUserById(payload.sub);
    if (!user || user.accountStatus === 'suspended') return null;
    return user;
  };

  const optionalAuth = async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    try {
      req.authUser = (await resolveAuthUser(req)) ?? undefined;
      next();
    } catch (err) {
      next(err);
    }
  };

  const requireAuth = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const user = await resolveAuthUser(req);
      if (!user) {
        res.status(401).json({ ok: false, error: 'Authentication required.' });
        return;
      }
      req.authUser = user;
      next();
    } catch (err) {
      handleError(err, res);
    }
  };

  const requireAdmin = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const user = await resolveAuthUser(req);
      if (!user) {
        res.status(401).json({ ok: false, error: 'Authentication required.' });
        return;
      }
      if (user.role !== 'admin') {
        res.status(403).json({ ok: false, error: 'Administrator access required.' });
        return;
      }
      req.authUser = user;
      next();
    } catch (err) {
      handleError(err, res);
    }
  };

  // --- Bootstrap & State ---
  router.get('/auth/bootstrap-status', async (_req, res) => {
    try {
      const status = await store.getBootstrapStatus();
      res.json({ ok: true, ...status });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.post('/auth/admin-claim', async (req, res) => {
    try {
      const user = await store.claimAdminPassword({
        fullName: req.body?.fullName,
        email: req.body?.email,
        phone: req.body?.phone,
        password: req.body?.password,
      });
      const token = signToken(user.id, user.role);
      const state = await store.getClientState(user);
      res.status(201).json({
        ok: true,
        token,
        user: sanitizeUser(user, user.id, true),
        state,
      });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.get('/state', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const user = req.authUser ?? null;
      const [bootstrap, state] = await Promise.all([
        store.getBootstrapStatus(),
        store.getClientState(user),
      ]);
      res.json({
        ok: true,
        user: user ? sanitizeUser(user, user.id, user.role === 'admin') : null,
        bootstrap,
        state,
      });
    } catch (err) {
      handleError(err, res);
    }
  });

  // --- Auth ---
  router.post('/auth/register', async (req, res) => {
    try {
      const { user, verificationCode } = await store.registerUser({
        fullName: req.body?.fullName,
        email: req.body?.email,
        phone: req.body?.phone,
        password: req.body?.password,
        role: req.body?.role,
        businessName: req.body?.businessName,
        location: req.body?.location,
        bio: req.body?.bio,
      });
      const token = signToken(user.id, user.role);
      const state = await store.getClientState(user);
      res.status(201).json({
        ok: true,
        token,
        user: sanitizeUser(user, user.id, false),
        ...(store.enableDemoSeed ? { code: verificationCode } : {}),
        state,
      });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.post('/auth/login', async (req, res) => {
    try {
      const identifier = String(req.body?.identifier ?? '');
      const password = String(req.body?.password ?? '');
      if (!identifier.trim() || !password) {
        res.status(400).json({ ok: false, error: 'Phone/email and password are required.' });
        return;
      }
      const user = await store.findUserByIdentifier(identifier);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ ok: false, error: 'Invalid credentials.' });
        return;
      }
      if (user.accountStatus === 'suspended') {
        res.status(403).json({ ok: false, error: 'This account is suspended by an administrator.' });
        return;
      }
      const token = signToken(user.id, user.role);
      const state = await store.getClientState(user);
      res.json({
        ok: true,
        token,
        user: sanitizeUser(user, user.id, user.role === 'admin'),
        state,
      });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.post('/auth/demo-login', async (req, res) => {
    try {
      const role = String(req.body?.role ?? '') as UserRole;
      const user = await store.getDemoUserByRole(role);
      const token = signToken(user.id, user.role);
      const state = await store.getClientState(user);
      res.json({
        ok: true,
        token,
        user: sanitizeUser(user, user.id, user.role === 'admin'),
        state,
      });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.post('/auth/logout', (_req, res) => {
    res.json({ ok: true });
  });

  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    res.json({ ok: true, user: sanitizeUser(user, user.id, user.role === 'admin') });
  });

  router.post('/auth/verify', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const targetId = String(req.body?.userId ?? req.authUser!.id);
      const code = String(req.body?.code ?? '');
      const updated = await store.verifyUserAccount(req.authUser!, targetId, code);
      const state = await store.getClientState(req.authUser!);
      res.json({
        ok: true,
        user: sanitizeUser(updated, req.authUser!.id, req.authUser!.role === 'admin'),
        state,
      });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.post('/auth/request-reset', async (req, res) => {
    try {
      const identifier = String(req.body?.identifier ?? '').trim();
      if (!identifier) {
        res.status(400).json({ ok: false, error: 'Enter your registered phone or email.' });
        return;
      }
      const result = await store.requestPasswordReset(identifier);
      res.json({ ok: true, ...result });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.post('/auth/reset-password', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      await store.resetPassword({
        actor: req.authUser ?? null,
        identifier: req.body?.identifier,
        resetCode: req.body?.resetCode,
        newPassword: req.body?.newPassword,
      });
      res.json({ ok: true });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.patch('/auth/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const updated = await store.updateProfile(req.authUser!.id, {
        fullName: req.body?.fullName,
        phone: req.body?.phone,
        businessName: req.body?.businessName,
        location: req.body?.location,
        bio: req.body?.bio,
      });
      const state = await store.getClientState(updated);
      res.json({
        ok: true,
        user: sanitizeUser(updated, updated.id, updated.role === 'admin'),
        state,
      });
    } catch (err) {
      handleError(err, res);
    }
  });

  // --- Uploads (safe directory-confined storage) ---
  router.post('/uploads', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const dataUrl = String(req.body?.dataUrl ?? '');
      const prefix = String(req.body?.prefix ?? 'img');
      const url = await store.saveUploadImage(dataUrl, prefix);
      res.status(201).json({ ok: true, url });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.get('/uploads/:filename', async (req, res) => {
    try {
      const filePath = await store.resolveUploadPath(req.params.filename);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.sendFile(filePath);
    } catch (err) {
      handleError(err, res);
    }
  });

  // --- Listings ---
  router.post('/listings', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const listing = await store.createListing(req.authUser!, req.body ?? {});
      const state = await store.getClientState(req.authUser!);
      res.status(201).json({ ok: true, listing, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.patch('/listings/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const listing = await store.updateListing(req.authUser!, req.params.id, req.body ?? {});
      const state = await store.getClientState(req.authUser!);
      res.json({ ok: true, listing, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.delete('/listings/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      await store.deleteListing(req.authUser!, req.params.id);
      const state = await store.getClientState(req.authUser!);
      res.json({ ok: true, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  // --- Cart & Checkout ---
  router.post('/cart', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      await store.addToCart(
        req.authUser!,
        String(req.body?.listingId ?? ''),
        Number(req.body?.quantityKg),
        req.body?.deliveryOption ?? 'local_delivery'
      );
      const state = await store.getClientState(req.authUser!);
      res.status(201).json({ ok: true, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.patch('/cart/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      await store.updateCartItem(
        req.authUser!,
        req.params.id,
        Number(req.body?.quantityKg),
        req.body?.deliveryOption
      );
      const state = await store.getClientState(req.authUser!);
      res.json({ ok: true, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.delete('/cart/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      await store.removeFromCart(req.authUser!, req.params.id);
      const state = await store.getClientState(req.authUser!);
      res.json({ ok: true, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.delete('/cart', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      await store.clearCart(req.authUser!);
      const state = await store.getClientState(req.authUser!);
      res.json({ ok: true, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.post('/checkout', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const orders = await store.checkoutCart(req.authUser!, String(req.body?.deliveryNote ?? ''));
      const state = await store.getClientState(req.authUser!);
      res.status(201).json({
        ok: true,
        orderIds: orders.map((o) => o.id),
        firstOrderId: orders[0]?.id,
        orders,
        state,
      });
    } catch (err) {
      handleError(err, res);
    }
  });

  // --- Orders ---
  router.post('/orders', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const order = await store.createOrderFromListing(req.authUser!, {
        listingId: String(req.body?.listingId ?? ''),
        quantityKg: Number(req.body?.quantityKg),
        deliveryOption: req.body?.deliveryOption,
        deliveryNote: req.body?.deliveryNote,
        requestId: req.body?.requestId,
      });
      const state = await store.getClientState(req.authUser!);
      res.status(201).json({ ok: true, order, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.post('/orders/:id/transition', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const order = await store.transitionOrderStatus(
        req.authUser!,
        req.params.id,
        req.body?.nextStatus,
        String(req.body?.note ?? '')
      );
      const state = await store.getClientState(req.authUser!);
      res.json({ ok: true, order, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  // --- EVC Plus Payments ---
  router.post('/payments/submit', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const forbiddenKey = hasForbiddenPaymentFields(req.body);
      if (forbiddenKey) {
        res.status(400).json({
          ok: false,
          error: `Rejected sensitive field "${forbiddenKey}". Never submit EVC PINs, OTPs, or passwords.`,
        });
        return;
      }
      const payment = await store.submitPayment(req.authUser!, {
        orderId: String(req.body?.orderId ?? ''),
        evcSenderPhone: String(req.body?.evcSenderPhone ?? ''),
        txRef: String(req.body?.txRef ?? ''),
        amountSent: Number(req.body?.amountSent),
        paidAt: req.body?.paidAt,
        receiptImageUrl: req.body?.receiptImageUrl,
      });
      const state = await store.getClientState(req.authUser!);
      res.status(201).json({ ok: true, payment, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.post('/admin/payments/:id/review', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const result = await store.adminReviewPayment(
        req.authUser!,
        req.params.id,
        req.body?.decision,
        String(req.body?.adminNote ?? '')
      );
      const state = await store.getClientState(req.authUser!);
      res.json({ ok: true, ...result, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.patch('/admin/payment-settings', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const settings = await store.updateBusinessPaymentSettings(req.authUser!, req.body ?? {});
      const state = await store.getClientState(req.authUser!);
      res.json({ ok: true, businessPaymentSettings: settings, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  // --- Purchase Requests ---
  router.post('/requests', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const request = await store.createRequest(req.authUser!, req.body ?? {});
      const state = await store.getClientState(req.authUser!);
      res.status(201).json({ ok: true, request, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.patch('/requests/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const request = await store.updateRequestStatus(req.authUser!, req.params.id, req.body?.status);
      const state = await store.getClientState(req.authUser!);
      res.json({ ok: true, request, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.delete('/requests/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      await store.deleteRequest(req.authUser!, req.params.id);
      const state = await store.getClientState(req.authUser!);
      res.json({ ok: true, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  // --- Messaging ---
  router.post('/conversations', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const conv = await store.openConversation(
        req.authUser!,
        String(req.body?.otherUserId ?? ''),
        String(req.body?.subject ?? ''),
        req.body?.listingId,
        req.body?.orderId
      );
      const state = await store.getClientState(req.authUser!);
      res.status(201).json({ ok: true, conversation: conv, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.post('/conversations/:id/messages', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const msg = await store.sendMessage(req.authUser!, req.params.id, String(req.body?.body ?? ''));
      const state = await store.getClientState(req.authUser!);
      res.status(201).json({ ok: true, message: msg, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.post('/conversations/:id/read', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      await store.markConversationRead(req.authUser!, req.params.id);
      const state = await store.getClientState(req.authUser!);
      res.json({ ok: true, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  // --- Notifications ---
  router.post('/notifications/read-all', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      await store.markAllNotificationsRead(req.authUser!);
      const state = await store.getClientState(req.authUser!);
      res.json({ ok: true, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.post('/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      await store.markNotificationRead(req.authUser!, req.params.id);
      const state = await store.getClientState(req.authUser!);
      res.json({ ok: true, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  // --- Reports & Admin Moderation ---
  router.post('/reports', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const report = await store.submitReport(
        req.authUser!,
        req.body?.targetType,
        String(req.body?.targetId ?? ''),
        String(req.body?.reason ?? '')
      );
      const state = await store.getClientState(req.authUser!);
      res.status(201).json({ ok: true, report, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.patch('/admin/reports/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const report = await store.updateReport(
        req.authUser!,
        req.params.id,
        req.body?.status,
        String(req.body?.adminNote ?? '')
      );
      const state = await store.getClientState(req.authUser!);
      res.json({ ok: true, report, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.post('/admin/users/:id/toggle-verified', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const user = await store.toggleUserVerified(req.authUser!, req.params.id);
      const state = await store.getClientState(req.authUser!);
      res.json({ ok: true, user: sanitizeUser(user, req.authUser!.id, true), state });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.patch('/admin/users/:id/status', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const user = await store.setUserAccountStatus(req.authUser!, req.params.id, req.body?.status);
      const state = await store.getClientState(req.authUser!);
      res.json({ ok: true, user: sanitizeUser(user, req.authUser!.id, true), state });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.patch('/admin/listings/:id/moderation', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const listing = await store.setListingModerationStatus(req.authUser!, req.params.id, req.body?.status);
      const state = await store.getClientState(req.authUser!);
      res.json({ ok: true, listing, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  // --- Analytics & Admin Backup/Reset ---
  router.get('/analytics', requireAuth, async (_req, res) => {
    try {
      const analytics = await store.getAnalytics();
      res.json({ ok: true, analytics });
    } catch (err) {
      handleError(err, res);
    }
  });

  router.get('/admin/backup', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const backup = await store.exportBackup(req.authUser!);
      res.setHeader('Content-Disposition', `attachment; filename="ai-fisheries-backup-${Date.now()}.json"`);
      res.json(backup);
    } catch (err) {
      handleError(err, res);
    }
  });

  router.post('/admin/reset-demo', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      await store.resetDemoData(req.authUser!);
      const state = await store.getClientState(req.authUser!);
      res.json({ ok: true, state });
    } catch (err) {
      handleError(err, res);
    }
  });

  return router;
}
