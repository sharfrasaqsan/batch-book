/**
 * Google reCAPTCHA Verification Helper
 * Verifies client response tokens with Google's siteverify API.
 */

export interface CaptchaVerificationResult {
  success: boolean;
  score?: number;
  error?: string;
}

export async function verifyRecaptchaToken(
  token: string | undefined | null,
  remoteIp?: string
): Promise<CaptchaVerificationResult> {
  if (!token || typeof token !== "string" || !token.trim()) {
    return {
      success: false,
      error: "Please complete the CAPTCHA verification before submitting.",
    };
  }

  const secretKey = process.env.RECAPTCHA_SECRET_KEY?.trim();
  if (!secretKey) {
    console.error("[Captcha] RECAPTCHA_SECRET_KEY is not configured; failing closed.");
    return {
      success: false,
      error: "CAPTCHA verification is not configured on the server.",
    };
  }

  try {
    const formData = new URLSearchParams();
    formData.append("secret", secretKey);
    formData.append("response", token.trim());
    if (remoteIp) {
      formData.append("remoteip", remoteIp);
    }

    const response = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formData.toString(),
    });

    if (!response.ok) {
      console.warn(`[Captcha] Google API returned HTTP ${response.status}`);
      return {
        success: false,
        error: "Google verification service is currently unreachable. Please try again.",
      };
    }

    const data = await response.json();

    if (data.success === true) {
      return {
        success: true,
        score: typeof data.score === "number" ? data.score : undefined,
      };
    }

    const errorCodes = Array.isArray(data["error-codes"])
      ? data["error-codes"].join(", ")
      : "";
    console.warn("[Captcha] Google siteverify reported verification failure:", errorCodes);

    return {
      success: false,
      error: "CAPTCHA verification failed. Please verify the 'I'm not a robot' checkbox again.",
    };
  } catch (err: any) {
    console.error("[Captcha] Network error during token verification:", err);
    return {
      success: false,
      error: "Failed to connect to Google CAPTCHA verification service.",
    };
  }
}
