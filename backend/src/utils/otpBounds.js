/**
 * @file Exact numeric bounds for CSPRNG OTP generation in backend services.
 * @description Avoids magic literals in cryptographic helpers.
 * @module @necxchange/backend/utils/otpBounds
 */

export const OTP_LENGTH = 4;
export const OTP_MIN_CODE = 1000;
export const OTP_MAX_CODE = 9999;
