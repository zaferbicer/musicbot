declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready: () => void;
        expand: () => void;
        initData: string;
        colorScheme: 'light' | 'dark';
      };
    };
  }
}

export {};
