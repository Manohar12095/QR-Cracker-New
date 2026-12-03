/* Camera helper: one place for getUserMedia errors, so every scanner explains them. */

export function cameraSupported() {
  return typeof navigator !== 'undefined' && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
}

export function describeCameraError(err) {
  if (!cameraSupported()) {
    return 'This browser will not open a camera here. A camera needs a secure page (HTTPS or localhost) and browser support. Use an image instead.';
  }
  switch ((err && err.name) || '') {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Camera permission was refused. Allow camera access in your browser’s site settings, then press Start again, or use an image.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No camera was found on this device. Use an image instead.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'The camera is busy in another app or tab. Close it, then press Start again, or use an image.';
    case 'OverconstrainedError':
    case 'ConstraintNotSatisfiedError':
      return 'The requested camera is not available. Pick another camera, or use an image.';
    case 'SecurityError':
      return 'The browser blocked the camera for this page. Open the site over HTTPS or localhost, or use an image.';
    case 'AbortError':
      return 'The camera stopped before it could start. Press Start again, or use an image.';
    case 'NotSupportedError':
      return 'This browser does not support camera access. Use an image instead.';
    default:
      return 'The camera could not start. Check that no other app is using it, then press Start again, or use an image.';
  }
}

/** Request a camera stream, retrying with any camera when a facing mode cannot be satisfied. */
export async function openCamera(facingMode) {
  if (!cameraSupported()) {
    const err = new Error('Camera API unavailable');
    err.name = 'NotSupportedError';
    throw err;
  }
  const base = { audio: false };
  const preferred = facingMode
    ? { ...base, video: { facingMode: { ideal: facingMode } } }
    : { ...base, video: true };
  try {
    return await navigator.mediaDevices.getUserMedia(preferred);
  } catch (e) {
    const retryable = e && ['OverconstrainedError', 'ConstraintNotSatisfiedError', 'TypeError'].includes(e.name);
    if (retryable) return navigator.mediaDevices.getUserMedia({ audio: false, video: true });
    throw e;
  }
}
