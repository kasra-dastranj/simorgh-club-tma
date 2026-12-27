"use client";

import { useCallback, useEffect, useState } from "react";

interface TelegramWebApp {
  initData: string;
  initDataUnsafe?: {
    user?: {
      id: number;
      first_name: string;
      last_name?: string;
      username?: string;
    };
  };
  ready: () => void;
  expand: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  HapticFeedback?: {
    impactOccurred: (style: "light" | "medium" | "heavy" | "rigid" | "soft") => void;
    notificationOccurred: (type: "error" | "success" | "warning") => void;
    selectionChanged: () => void;
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function useTelegram() {
  const [initData, setInitData] = useState<string>("");
  const [isInsideTelegram, setIsInsideTelegram] = useState<boolean>(false);

  useEffect(() => {
    const wa = window.Telegram?.WebApp;
    if (wa) {
      wa.ready();
      wa.expand();
      wa.setHeaderColor?.("#0c0e11");
      wa.setBackgroundColor?.("#0c0e11");
      if (wa.initData) {
        setInitData(wa.initData);
        setIsInsideTelegram(true);
      }
    }
  }, []);

  const hapticImpact = useCallback(
    (style: "light" | "medium" | "heavy" = "light") => {
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred(style);
    },
    []
  );

  const hapticNotify = useCallback((type: "success" | "warning" | "error") => {
    window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred(type);
  }, []);

  return {
    initData,
    isInsideTelegram,
    hapticImpact,
    hapticNotify,
  };
}
