export const queryKeys = {
  complaints: {
    all: ["complaints"] as const,
    list: (filters?: {
      ward?: string;
      status?: string;
      department?: string;
      urgency?: string;
    }) => ["complaints", "list", filters] as const,
    detail: (id: string) => ["complaints", "detail", id] as const,
  },
  escalations: {
    all: ["escalations"] as const,
    list: (filters?: { ward?: string }) => ["escalations", "list", filters] as const,
    detail: (id: string) => ["escalations", "detail", id] as const,
  },
  passport: {
    all: ["passport"] as const,
    detail: (assetId: string) => ["passport", "detail", assetId] as const,
    verify: (assetId: string) => ["passport", "verify", assetId] as const,
  },
  notifications: {
    all: ["notifications"] as const,
    list: (recipientId: string) => ["notifications", "list", recipientId] as const,
  },
  demo: {
    state: ["demo", "state"] as const,
  },
} as const;
