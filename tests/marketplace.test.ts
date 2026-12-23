import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import { after, before, describe, it } from 'node:test';
import { FisheriesStore } from '../server/db';
import { createExpressApp } from '../server';
import { calculateOrderPricing } from '../src/utils/pricing';
import { generateMatchesForUser } from '../src/utils/matching';
import type { AppDatabase, FishListing, PurchaseRequest, UserAccount } from '../src/types';

let tmpDir = '';
let server: Server;
let baseUrl = '';

async function api<T = Record<string, unknown>>(
  endpoint: string,
  options: { method?: string; token?: string; body?: unknown } = {}
): Promise<{ status: number; json: T & { ok?: boolean; error?: string } }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const res = await fetch(`${baseUrl}${endpoint}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const json = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
  return { status: res.status, json };
}

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-fisheries-test-'));
  const store = new FisheriesStore({
    dataDir: tmpDir,
    enableDemoSeed: false,
    adminBootstrapPasscode: '',
  });
  const app = createExpressApp(store);
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('AI Fisheries Production Backend & Marketplace Flow', () => {
  let adminToken = '';
  let sellerToken = '';
  let buyerToken = '';
  let buyerId = '';
  let usdListingId = '';
  let sosListingId = '';
  let orderId = '';
  let paymentId = '';
  const txRef = 'EVC-TEST-987654';

  it('reports unclaimed admin & disables demo login in production mode', async () => {
    const status = await api<{ needsAdminClaim: boolean; demoEnabled: boolean }>('/api/auth/bootstrap-status');
    assert.equal(status.status, 200);
    assert.equal(status.json.needsAdminClaim, true);
    assert.equal(status.json.demoEnabled, false);

    const demoAttempt = await api('/api/auth/demo-login', {
      method: 'POST',
      body: { role: 'buyer' },
    });
    assert.equal(demoAttempt.status, 403);
  });

  it('allows one-time admin bootstrap claim and blocks second claim', async () => {
    const claim = await api<{ token: string; user: UserAccount }>('/api/auth/admin-claim', {
      method: 'POST',
      body: {
        fullName: 'Test Admin',
        email: 'admin@test.local',
        phone: '+252610000001',
        password: 'StrongAdminPassword!1',
      },
    });
    assert.equal(claim.status, 201);
    assert(claim.json.token);
    assert.equal(claim.json.user.role, 'admin');
    assert.equal(claim.json.user.passwordHash, '');
    adminToken = claim.json.token;

    const secondClaim = await api('/api/auth/admin-claim', {
      method: 'POST',
      body: { password: 'AnotherPassword!2' },
    });
    assert.equal(secondClaim.status, 409);
  });

  it('blocks self-registration of admin role and hashes user passwords with scrypt', async () => {
    const adminSelfReg = await api('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Attacker',
        email: 'bad@test.local',
        phone: '+252610000099',
        password: 'password123',
        role: 'admin',
        location: 'Mogadishu',
      },
    });
    assert.equal(adminSelfReg.status, 403);

    const sellerReg = await api<{ token: string; user: UserAccount }>('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Ali Fisherman',
        email: 'ali@fish.so',
        phone: '+252615551111',
        password: 'FishermanPassword1!',
        role: 'fisherman',
        businessName: 'Banadir Catch Boat',
        location: 'Mogadishu',
      },
    });
    assert.equal(sellerReg.status, 201);
    assert.equal(sellerReg.json.user.passwordHash, '');
    sellerToken = sellerReg.json.token;

    const buyerReg = await api<{ token: string; user: UserAccount }>('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Halima Hotel',
        email: 'halima@hotel.so',
        phone: '+252615552222',
        password: 'BuyerPassword1!',
        role: 'restaurant_hotel',
        businessName: 'Liido Kitchen',
        location: 'Mogadishu',
      },
    });
    assert.equal(buyerReg.status, 201);
    buyerToken = buyerReg.json.token;
    buyerId = buyerReg.json.user.id;

    // Wrong password rejected
    const badLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'halima@hotel.so', password: 'WrongPassword' },
    });
    assert.equal(badLogin.status, 401);

    // Valid password succeeds
    const goodLogin = await api<{ token: string }>('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'halima@hotel.so', password: 'BuyerPassword1!' },
    });
    assert.equal(goodLogin.status, 200);
    assert(goodLogin.json.token);

    // Stored JSON on disk never contains plaintext password
    const diskText = fs.readFileSync(path.join(tmpDir, 'store.json'), 'utf8');
    assert(!diskText.includes('BuyerPassword1!'));
    assert(diskText.includes('scrypt$'));
  });

  it('rejects unauthenticated password reset without valid reset code', async () => {
    const attempt = await api('/api/auth/reset-password', {
      method: 'POST',
      body: { identifier: 'halima@hotel.so', newPassword: 'HackedPassword1!', resetCode: '000000' },
    });
    assert.equal(attempt.status, 400);
  });

  it('enforces RBAC on listing creation, payment settings, and backups', async () => {
    const buyerCreateListing = await api('/api/listings', {
      method: 'POST',
      token: buyerToken,
      body: {
        title: 'Unauthorized Tuna',
        species: 'Yellowfin Tuna',
        category: 'pelagic',
        quantityKg: 50,
        minOrderQtyKg: 10,
        pricePerKg: 4,
        currency: 'USD',
        deliveryFee: 10,
        location: 'Mogadishu',
      },
    });
    assert.equal(buyerCreateListing.status, 403);

    const buyerBackup = await api('/api/admin/backup', { token: buyerToken });
    assert.equal(buyerBackup.status, 403);

    const buyerSettings = await api('/api/admin/payment-settings', {
      method: 'PATCH',
      token: buyerToken,
      body: { businessName: 'Bad', evcReceivingNumber: '+252619999999', sosPerUsdRate: 26000 },
    });
    assert.equal(buyerSettings.status, 403);

    // Admin updates EVC business settings
    const adminSettings = await api('/api/admin/payment-settings', {
      method: 'PATCH',
      token: adminToken,
      body: {
        businessName: 'AI Fisheries Desk',
        evcReceivingNumber: '+252 61 234 5678',
        instructionsEn: 'Send exact total and enter Transaction ID.',
        instructionsSo: 'Dir wadarta saxda ah oo geli Transaction ID.',
        supportedCurrencies: ['USD', 'SOS'],
        sosPerUsdRate: 26000,
        verificationMethod: 'manual_admin',
      },
    });
    assert.equal(adminSettings.status, 200);
  });

  it('allows sellers to create USD and SOS listings and stores uploads safely', async () => {
    // 1x1 valid PNG pixel
    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const uploadRes = await api<{ url: string }>('/api/uploads', {
      method: 'POST',
      token: sellerToken,
      body: { dataUrl: tinyPng, prefix: 'fish' },
    });
    assert.equal(uploadRes.status, 201);
    assert(uploadRes.json.url.startsWith('/api/uploads/fish_'));

    // Path traversal blocked
    const traversal = await api('/api/uploads/..%2Fstore.json');
    assert.equal(traversal.status, 400);

    const usdListing = await api<{ listing: FishListing }>('/api/listings', {
      method: 'POST',
      token: sellerToken,
      body: {
        title: 'Fresh Tuna Lot',
        species: 'Yellowfin Tuna',
        category: 'pelagic',
        description: 'Morning catch iced.',
        quantityKg: 100,
        minOrderQtyKg: 10,
        pricePerKg: 4,
        currency: 'USD',
        deliveryFee: 10,
        location: 'Mogadishu',
        qualityGrade: 'export_grade',
        deliveryOption: 'local_delivery',
        catchDate: '2026-12-23',
        status: 'available',
        imageUrl: uploadRes.json.url,
      },
    });
    assert.equal(usdListing.status, 201);
    usdListingId = usdListing.json.listing.id;

    const sosListing = await api<{ listing: FishListing }>('/api/listings', {
      method: 'POST',
      token: sellerToken,
      body: {
        title: 'Red Snapper SOS Lot',
        species: 'Red Snapper',
        category: 'reef',
        quantityKg: 80,
        minOrderQtyKg: 5,
        pricePerKg: 150000,
        currency: 'SOS',
        deliveryFee: 100000,
        location: 'Hobyo',
        qualityGrade: 'fresh_daily',
        deliveryOption: 'local_delivery',
        catchDate: '2026-12-23',
        status: 'available',
      },
    });
    assert.equal(sosListing.status, 201);
    sosListingId = sosListing.json.listing.id;
    assert(sosListingId);
  });

  it('computes dynamic USD/SOS pricing accurately and creates orders via cart checkout', async () => {
    const calcDelivery = calculateOrderPricing({ pricePerKg: 4, currency: 'USD', deliveryFee: 10 }, 50, 'local_delivery');
    assert.equal(calcDelivery.subtotal, 200);
    assert.equal(calcDelivery.deliveryFee, 10);
    assert.equal(calcDelivery.totalPayable, 210);

    const calcPickup = calculateOrderPricing({ pricePerKg: 150000, currency: 'SOS', deliveryFee: 100000 }, 10, 'pickup');
    assert.equal(calcPickup.subtotal, 1500000);
    assert.equal(calcPickup.deliveryFee, 0);
    assert.equal(calcPickup.totalPayable, 1500000);

    const addCart = await api('/api/cart', {
      method: 'POST',
      token: buyerToken,
      body: { listingId: usdListingId, quantityKg: 50, deliveryOption: 'local_delivery' },
    });
    assert.equal(addCart.status, 201);

    const checkout = await api<{ firstOrderId: string; orders: Array<{ subtotal: number; deliveryFee: number; totalPayable: number }> }>('/api/checkout', {
      method: 'POST',
      token: buyerToken,
      body: { deliveryNote: 'Deliver to kitchen dock' },
    });
    assert.equal(checkout.status, 201);
    orderId = checkout.json.firstOrderId;
    assert.equal(checkout.json.orders[0].subtotal, 200);
    assert.equal(checkout.json.orders[0].deliveryFee, 10);
    assert.equal(checkout.json.orders[0].totalPayable, 210);
  });

  it('blocks premature fulfillment until EVC Plus payment is verified by Admin', async () => {
    const blocked = await api(`/api/orders/${orderId}/transition`, {
      method: 'POST',
      token: sellerToken,
      body: { nextStatus: 'processing', note: 'Trying to skip payment gate' },
    });
    assert.equal(blocked.status, 409);

    const fakeVerify = await api(`/api/orders/${orderId}/transition`, {
      method: 'POST',
      token: sellerToken,
      body: { nextStatus: 'payment_verified' },
    });
    assert.equal(fakeVerify.status, 403);
  });

  it('rejects PIN/OTP payment fields and blocks case-insensitive duplicate txRef', async () => {
    const withPin = await api('/api/payments/submit', {
      method: 'POST',
      token: buyerToken,
      body: {
        orderId,
        evcSenderPhone: '+252615552222',
        txRef,
        amountSent: 210,
        evcPin: '1234',
      },
    });
    assert.equal(withPin.status, 400);

    const validSubmit = await api<{ payment: { id: string } }>('/api/payments/submit', {
      method: 'POST',
      token: buyerToken,
      body: {
        orderId,
        evcSenderPhone: '+252615552222',
        txRef: txRef.toLowerCase(),
        amountSent: 210,
      },
    });
    assert.equal(validSubmit.status, 201);
    paymentId = validSubmit.json.payment.id;

    // Duplicate txRef (different case) must fail with 409
    const duplicate = await api('/api/payments/submit', {
      method: 'POST',
      token: buyerToken,
      body: {
        orderId,
        evcSenderPhone: '+252615552222',
        txRef: `  ${txRef.toUpperCase()}  `,
        amountSent: 210,
      },
    });
    assert.equal(duplicate.status, 409);
  });

  it('requires admin role + note for payment review, logs immutable audit entry, deducts stock, and unlocks fulfillment', async () => {
    const sellerReview = await api(`/api/admin/payments/${paymentId}/review`, {
      method: 'POST',
      token: sellerToken,
      body: { decision: 'verified', adminNote: 'Not allowed' },
    });
    assert.equal(sellerReview.status, 403);

    const emptyNote = await api(`/api/admin/payments/${paymentId}/review`, {
      method: 'POST',
      token: adminToken,
      body: { decision: 'verified', adminNote: '   ' },
    });
    assert.equal(emptyNote.status, 400);

    const verified = await api<{ state: AppDatabase }>(`/api/admin/payments/${paymentId}/review`, {
      method: 'POST',
      token: adminToken,
      body: { decision: 'verified', adminNote: 'Matched $210 transfer on EVC statement.' },
    });
    assert.equal(verified.status, 200);
    assert.equal(verified.json.state.paymentAuditLogs.length, 1);
    assert.equal(verified.json.state.paymentAuditLogs[0].txRef, txRef);

    const listingAfter = verified.json.state.listings.find((l) => l.id === usdListingId);
    assert.equal(listingAfter?.quantityKg, 50); // 100 - 50 deducted once

    // Fulfillment now succeeds
    for (const nextStatus of ['processing', 'ready_for_delivery', 'completed'] as const) {
      const tr = await api(`/api/orders/${orderId}/transition`, {
        method: 'POST',
        token: nextStatus === 'completed' ? buyerToken : sellerToken,
        body: { nextStatus },
      });
      assert.equal(tr.status, 200);
    }
  });

  it('matches buyer requests against USD/SOS listings accurately', async () => {
    const reqRes = await api<{ request: PurchaseRequest; state: AppDatabase }>('/api/requests', {
      method: 'POST',
      token: buyerToken,
      body: {
        species: 'Yellowfin Tuna',
        category: 'pelagic',
        quantityKg: 40,
        minPrice: 3,
        maxPrice: 5,
        currency: 'USD',
        preferredLocation: 'Mogadishu',
        deliveryOption: 'local_delivery',
        notes: 'Weekly buffet order',
      },
    });
    assert.equal(reqRes.status, 201);
    const buyer = reqRes.json.state.users.find((u) => u.id === buyerId)!;
    const matches = generateMatchesForUser(
      buyer,
      reqRes.json.state.listings,
      reqRes.json.state.requests,
      reqRes.json.state.users,
      26000
    );
    assert(matches.length > 0);
    assert.equal(matches[0].listing.id, usdListingId);
    assert(matches[0].score >= 80);
  });

  it('persists data across server restarts and provides real analytics + admin backup', async () => {
    const analytics = await api<{ analytics: { totalOrders: number; verifiedPaymentsCount: number; totalVerifiedSalesUsd: number } }>(
      '/api/analytics',
      { token: adminToken }
    );
    assert.equal(analytics.status, 200);
    assert.equal(analytics.json.analytics.totalOrders, 1);
    assert.equal(analytics.json.analytics.verifiedPaymentsCount, 1);
    assert.equal(analytics.json.analytics.totalVerifiedSalesUsd, 210);

    const backup = await api<{ orders: unknown[]; paymentAuditLogs: unknown[] }>('/api/admin/backup', {
      token: adminToken,
    });
    assert.equal(backup.status, 200);
    assert.equal(backup.json.orders.length, 1);
    assert.equal(backup.json.paymentAuditLogs.length, 1);

    // Reload a brand-new store instance from disk to verify persistence
    const reloaded = new FisheriesStore({ dataDir: tmpDir, enableDemoSeed: false });
    const reloadedAnalytics = reloaded.getAnalytics();
    assert.equal(reloadedAnalytics.totalOrders, 1);
    assert.equal(reloadedAnalytics.verifiedPaymentsCount, 1);
    assert.equal(reloadedAnalytics.auditLogCount, 1);
  });
});
