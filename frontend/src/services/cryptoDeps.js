/**
 * @file Shared cryptographic constant bridge for `cryptoService.js`.
 * @description Exports OTP bounds and SHA-256 constants safely for browser offline execution.
 * @module @necxchange/frontend/services/cryptoDeps
 */

import { formatOtpFromInt, OTP_MODULO } from '@necxchange/shared';
import { SHA256_INIT, SHA256_K, SHA256_SHIFTS } from '../lib/constants';

export { formatOtpFromInt, OTP_MODULO, SHA256_INIT, SHA256_K, SHA256_SHIFTS };
