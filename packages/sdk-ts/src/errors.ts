/** Error types raised by the WeVora Agent SDK. No error message includes the bearer token. */

export class WevoraError extends Error {
  readonly code: string;

  constructor(message: string, code: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
    this.code = code;
  }
}

/** Invalid SDK configuration (base URL, token, timeout, etc.). */
export class WevoraConfigError extends WevoraError {
  constructor(message: string) {
    super(message, "CONFIG_INVALID");
  }
}

/** The API could not be reached, timed out, or returned an unreadable response. */
export class WevoraNetworkError extends WevoraError {
  constructor(message: string, code = "NETWORK_ERROR", options?: ErrorOptions) {
    super(message, code, options);
  }
}

/**
 * A non-2xx or {"success": false} response from WeVora API.
 *
 * `code === "PRO_REQUIRED"` means the endpoint is working but the current
 * entitlement does not include that Pro feature. Check `isUpgradeRequired`.
 */
export class WevoraApiError extends WevoraError {
  readonly status: number;
  readonly apiMessage: string;
  readonly feature?: string;
  readonly featureName?: string;
  readonly upgrade?: boolean;
  readonly body?: unknown;

  constructor(input: {
    status: number;
    code: string;
    message: string;
    apiMessage?: string;
    feature?: string;
    featureName?: string;
    upgrade?: boolean;
    body?: unknown;
    options?: ErrorOptions;
  }) {
    super(input.message, input.code, input.options);
    this.status = input.status;
    this.apiMessage = input.apiMessage ?? input.message;
    this.feature = input.feature;
    this.featureName = input.featureName;
    this.upgrade = input.upgrade;
    this.body = input.body;
  }

  get isUpgradeRequired(): boolean {
    return this.code === "PRO_REQUIRED" || this.upgrade === true;
  }
}
