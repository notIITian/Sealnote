/**
 * SealNote Public Configuration
 *
 * Firebase web keys and Cloudinary unsigned upload preset names are public
 * client config (NOT admin secrets). Never paste Cloudinary API Secret or
 * Firebase Admin private keys into this file.
 *
 * Leave placeholders as-is to run in Local Preview Mode (browser-only test).
 */
export const APP_CONFIG = {
  appName: "SealNote",

// 1) Firebase Console -> Project Settings -> Your Apps -> Web App
  firebase: {
    apiKey: "AIzaSyBWhtaKsHLYGr6HvNMA0LpdEr47kL25xEY",
    authDomain: "sealnote-b4814.firebaseapp.com",
    projectId: "sealnote-b4814",
    storageBucket: "sealnote-b4814.firebasestorage.app",
    messagingSenderId: "403320651623",
    appId: "1:403320651623:web:f77f7761b869d23c2fb9c2"
  },,

  // 2) Cloudinary Dashboard -> Settings -> Upload -> Upload Presets (Signing Mode: Unsigned)
  cloudinary: {
    cloudName: "YOUR_CLOUDINARY_CLOUD_NAME",
    uploadPreset: "YOUR_UNSIGNED_PRESET_NAME",
    folder: "sealnote"
  },

  // Smart mobile-friendly limits (protects free quotas & mobile load speed)
  limits: {
    maxPhotos: 3,
    maxPhotoMB: 5,
    maxPhotoDimension: 1600,
    photoQuality: 0.82,
    maxVideoMB: 25,
    maxAudioMB: 8,
    maxViewsAllowed: 100,
    maxExpiryDays: 90,
    maxFailedAttempts: 5,
    lockoutMinutes: 5,
    maxHeadingLen: 80,
    maxNameLen: 50,
    maxMessageLen: 2500
  }
};

export function isFirebaseConfigured() {
  return (
    Boolean(APP_CONFIG.firebase.apiKey) &&
    !APP_CONFIG.firebase.apiKey.startsWith("YOUR_") &&
    !APP_CONFIG.firebase.projectId.startsWith("YOUR_")
  );
}

export function isCloudinaryConfigured() {
  return (
    Boolean(APP_CONFIG.cloudinary.cloudName) &&
    !APP_CONFIG.cloudinary.cloudName.startsWith("YOUR_") &&
    !APP_CONFIG.cloudinary.uploadPreset.startsWith("YOUR_")
  );
}
