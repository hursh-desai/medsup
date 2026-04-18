import { useState } from "react";

export type PermissionStatus = "unknown" | "granted" | "denied" | "insecure";

/**
 * Custom hook for managing device motion/orientation permissions
 */
export function useMotionPermission() {
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>("unknown");

  /**
   * Request motion permissions - must be called from a user gesture on iOS
   */
  const enableMotion = async (): Promise<boolean> => {
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setPermissionStatus("insecure");
      return false;
    }

    try {
      const orientReq = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<PermissionState> })
        .requestPermission;
      const motionReq = (DeviceMotionEvent as unknown as { requestPermission?: () => Promise<PermissionState> })
        .requestPermission;

      // We listen to `deviceorientation` — request that permission first on iOS
      if (typeof orientReq === "function") {
        const response = await orientReq.call(DeviceOrientationEvent);
        if (response === "granted") {
          setPermissionStatus("granted");
          return true;
        }
        setPermissionStatus("denied");
        return false;
      }

      if (typeof motionReq === "function") {
        const response = await motionReq.call(DeviceMotionEvent);
        if (response === "granted") {
          setPermissionStatus("granted");
          return true;
        }
        setPermissionStatus("denied");
        return false;
      }

      // Other browsers (Android/Chrome desktop) do not need explicit permission
      setPermissionStatus("granted");
      return true;
    } catch {
      setPermissionStatus("denied");
      return false;
    }
  };

  return {
    permissionStatus,
    enableMotion,
    isGranted: permissionStatus === "granted",
    isDenied: permissionStatus === "denied",
    isInsecure: permissionStatus === "insecure",
    isUnknown: permissionStatus === "unknown",
  };
}
