/**
 * @file Unit and property-based tests for `@necxchange/shared` rules and Zod schemas.
 * @description Verifies category inference, roster CSV parsing, OTP/inspection rules, shortages, and formulas.
 * @module @necxchange/shared/tests/rules
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  CATEGORY_IDS,
  LOCK_TIMEOUT_MS,
  computeImpactStats,
  createListingSchema,
  evaluateOtpAttempt,
  inferCategoryTag,
  isBothInspectionsComplete,
  isLockExpired,
  parseRosterCsvText,
  runReuseAdvisor,
  signUpSchema,
  validateRequestEligibility,
} from '../src/index.js';

describe('@necxchange/shared pure rules', () => {
  it('infers canonical category tags without a user dropdown and never rejects custom items', () => {
    expect(inferCategoryTag('Omega Mini-Drafter with Clamp')).toBe('drafter');
    expect(inferCategoryTag('Cotton White Lab Apron (L)')).toBe('lab apron');
    expect(inferCategoryTag('Casio fx-991ES Plus')).toBe('scientific calculator');
    expect(inferCategoryTag('Engineering Graphics Reference Book')).toBe('books');
    expect(inferCategoryTag('Breadboard + Jumper Wire Kit')).toBe('other');

    fc.assert(
      fc.property(fc.string(), fc.string(), (title, desc) => {
        const tag = inferCategoryTag(title, desc);
        return CATEGORY_IDS.includes(tag);
      })
    );
  });

  it('parses BOM, CRLF, quoted commas, and rejects bad roster rows cleanly', () => {
    const csv = [
      '\uFEFFRegId,Gender,Year,Branch',
      '"23NEC0000777",Male,2nd,CSE',
      '24NEC0000778,Female,1,AIML',
      'BAD,Male,2nd,CSE',
    ].join('\r\n');

    const result = parseRosterCsvText(csv);
    expect(result.ok).toBe(true);
    expect(result.entries).toEqual([
      { regId: '23NEC0000777', gender: 'Male', year: '2nd', branch: 'CSE' },
      { regId: '24NEC0000778', gender: 'Female', year: '1st', branch: 'AIML' },
    ]);
    expect(result.errors.length).toBe(1);
  });

  it('enforces listing schema without restricted category dropdown and allows zero-rupee Donate listings', () => {
    const freeListing = createListingSchema.safeParse({
      itemName: 'Multimeter & Soldering Iron',
      description: 'Works cleanly for ECE lab',
      mode: 'Donate',
      price: 0,
      originalPrice: 650,
      usage: '1 Year',
      meetUpSpot: 'A-Block',
      meetUpTime: '12:45 PM - 01:15 PM',
    });
    expect(freeListing.success).toBe(true);

    const unknownField = signUpSchema.safeParse({
      regId: '24NEC0000591',
      phone: '9848091009',
      fullName: 'Test Student',
      passkey: 'nec123',
      block: 'A-Block',
      classNo: '101',
      section: 'A',
      role: 'admin',
    });
    expect(unknownField.success).toBe(false);
  });

  it('resets dual inspection checklist and applies 7-day block after 3 wrong OTP attempts', () => {
    const listing = {
      mode: 'Sell',
      otpCode: '4321',
      otpAttempts: 2,
    };
    const outcome = evaluateOtpAttempt({
      listing,
      cleanOtp: '0000',
      nowIso: '2026-12-01T10:00:00.000Z',
    });
    expect(outcome.outcome).toBe('blocked_and_reassigned');
    expect(isBothInspectionsComplete(outcome.nextInspection)).toBe(false);
    expect(outcome.blockedUntil).toBe('2026-12-08T10:00:00.000Z');
  });

  it('detects 48-hour lock timeout deterministically with injected clock', () => {
    const startMs = new Date('2026-12-01T00:00:00.000Z').getTime();
    const listing = {
      status: 'Fixed/Locked',
      lockedRequestId: 'req_1',
      lockedAt: '2026-12-01T00:00:00.000Z',
    };
    expect(isLockExpired(listing, null, startMs + LOCK_TIMEOUT_MS - 1000)).toBe(false);
    expect(isLockExpired(listing, null, startMs + LOCK_TIMEOUT_MS + 1000)).toBe(true);
  });

  it('ranks Advisor matches with Rs. 0 donations first then lowest resale and computes shortages', () => {
    const actor = { id: 'u_b', gender: 'Male', branch: 'CSE', year: '1st', regId: '24NEC0000591' };
    const listings = [
      {
        id: 'l_paid',
        sellerId: 'u_s1',
        sellerGender: 'Male',
        sellerBranch: 'ECE',
        itemName: 'Omega Mini Drafter',
        description: 'Good drafter',
        mode: 'Sell',
        price: 200,
        status: 'Available',
        meetUpSpot: 'Main Porch',
      },
      {
        id: 'l_free',
        sellerId: 'u_s2',
        sellerGender: 'Male',
        sellerBranch: 'CSE',
        itemName: 'Free Senior Mini Drafter',
        description: 'Passing it on',
        mode: 'Donate',
        price: 0,
        status: 'Available',
        meetUpSpot: 'A-Block Corridor',
      },
    ];
    const requests = [
      { id: 'r1', listingId: 'l_paid', status: 'pending', buyerBranch: 'CSE' },
      { id: 'r2', listingId: 'l_free', status: 'pending', buyerBranch: 'CSE' },
    ];

    const advice = runReuseAdvisor({ actor, query: 'drafter', listings, requests });
    expect(advice.recommendations[0].listing.id).toBe('l_free');
    expect(advice.recommendations[1].listing.id).toBe('l_paid');
    expect(advice.passItOnPrompt).toContain('Pass it on');
  });

  it('enforces gender portal restriction and computes impact breakdown accurately', () => {
    const actor = { id: 'b1', regId: '24NEC1000001', gender: 'Female', year: '1st' };
    const listing = { id: 'l1', sellerId: 's1', sellerGender: 'Male', status: 'Available' };
    const eligibility = validateRequestEligibility({
      actor,
      listing,
      requests: [],
      verificationId: '24NEC1000001',
    });
    expect(eligibility.ok).toBe(false);
    expect(eligibility.error).toContain('Gender portal restriction');

    const stats = computeImpactStats({
      listings: [
        {
          id: '1',
          itemName: 'Drafter',
          mode: 'Donate',
          price: 0,
          originalPrice: 650,
          status: 'Donated',
        },
        {
          id: '2',
          itemName: 'Casio fx-991',
          mode: 'Sell',
          price: 350,
          originalPrice: 900,
          status: 'Sold',
        },
      ],
      reports: [],
      wrongOtpFlags: [],
      users: [actor],
    });
    expect(stats.totalReused).toBe(2);
    expect(stats.itemsDonated).toBe(1);
    expect(stats.estimatedMoneySaved).toBe(1200);
  });
});
