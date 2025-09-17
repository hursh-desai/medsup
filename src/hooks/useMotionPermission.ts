import { useState } from "react";

export type PermissionStatus = "unknown" | "granted" | "denied";

/**
 * Custom hook for managing device motion/orientation permissions
 */
export function useMotionPermission() {
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>("unknown");

  /**
   * Request motion permissions - must be called from a user gesture on iOS
   */
  const enableMotion = async (): Promise<boolean> => {
    try {
      // iOS specific permission flow
      if (typeof (DeviceMotionEvent as any)?.requestPermission === "function") {
        const response = await (DeviceMotionEvent as any).requestPermission();
        if (response === "granted") {
          setPermissionStatus("granted");
          return true;
        } else {
          setPermissionStatus("denied");
          return false;
        }
      }

      // iOS 13+ sometimes requires DeviceOrientationEvent permission instead
      if (typeof (DeviceOrientationEvent as any)?.requestPermission === "function") {
        const response = await (DeviceOrientationEvent as any).requestPermission();
        if (response === "granted") {
          setPermissionStatus("granted");
          return true;
        } else {
          setPermissionStatus("denied");
          return false;
        }
      }

      // Other browsers (Android/Chrome) do not need explicit permission
      setPermissionStatus("granted");
      return true;
    } catch (err) {
      setPermissionStatus("denied");
      return false;
    }
  };

  return {
    permissionStatus,
    enableMotion,
    isGranted: permissionStatus === "granted",
    isDenied: permissionStatus === "denied",
    isUnknown: permissionStatus === "unknown",
  };
}
